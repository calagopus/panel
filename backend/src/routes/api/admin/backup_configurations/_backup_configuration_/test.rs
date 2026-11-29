use super::State;
use utoipa_axum::{router::OpenApiRouter, routes};

mod post {
    use crate::routes::api::admin::backup_configurations::_backup_configuration_::GetBackupConfiguration;
    use axum::http::StatusCode;
    use garde::Validate;
    use serde::{Deserialize, Serialize};
    use shared::{
        ApiError, GetState,
        database::DatabaseError,
        models::{
            ByUuid, backup_configuration::BackupConfigsInput, node::Node,
            server_backup::BackupDisk, user::GetPermissionManager,
        },
        response::{ApiResponse, ApiResponseResult},
        secret::{ResolveSecrets, StoredSecrets},
    };
    use utoipa::ToSchema;

    #[derive(ToSchema, Validate, Deserialize)]
    pub struct Payload {
        #[garde(skip)]
        node_uuid: uuid::Uuid,
        #[garde(skip)]
        backup_disk: BackupDisk,
        #[garde(dive)]
        backup_configs: BackupConfigsInput,
    }

    #[derive(ToSchema, Serialize)]
    struct Response {
        successful: bool,
        duration_ms: u64,
        error: Option<compact_str::CompactString>,
    }

    #[utoipa::path(post, path = "/", responses(
        (status = OK, body = inline(Response)),
        (status = BAD_REQUEST, body = ApiError),
        (status = NOT_FOUND, body = ApiError),
        (status = EXPECTATION_FAILED, body = ApiError),
        (status = NOT_IMPLEMENTED, body = ApiError),
    ), params(
        (
            "backup_configuration" = uuid::Uuid,
            description = "The backup configuration ID",
            example = "123e4567-e89b-12d3-a456-426614174000",
        ),
    ), request_body = inline(Payload))]
    pub async fn route(
        state: GetState,
        permissions: GetPermissionManager,
        backup_configuration: GetBackupConfiguration,
        shared::Payload(data): shared::Payload<Payload>,
    ) -> ApiResponseResult {
        if let Err(errors) = shared::utils::validate_data(&data) {
            return ApiResponse::new_serialized(ApiError::new_strings_value(errors))
                .with_status(StatusCode::BAD_REQUEST)
                .ok();
        }

        permissions.has_admin_permission("backup-configurations.update")?;

        let node = match Node::by_uuid_optional_cached(&state.database, data.node_uuid).await? {
            Some(node) => node,
            None => {
                return ApiResponse::error("node not found")
                    .with_status(StatusCode::NOT_FOUND)
                    .ok();
            }
        };

        let stored = backup_configuration
            .0
            .backup_configs
            .decrypt(&state.database)
            .await?;
        let backup_configs = data
            .backup_configs
            .resolve(Some(stored))
            .map_err(|err| DatabaseError::from(err.at("backup_configs")))?;

        let result = backup_configs
            .test_on_node(&state.database, &node, data.backup_disk)
            .await?;

        ApiResponse::new_serialized(Response {
            successful: result.successful,
            duration_ms: result.duration_ms,
            error: result.error,
        })
        .ok()
    }
}

pub fn router(state: &State) -> OpenApiRouter<State> {
    OpenApiRouter::new()
        .routes(routes!(post::route))
        .with_state(state.clone())
}
