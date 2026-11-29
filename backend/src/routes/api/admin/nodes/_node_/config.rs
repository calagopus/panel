use super::State;
use utoipa_axum::{router::OpenApiRouter, routes};

mod get {
    use serde::Serialize;
    use shared::{
        ApiError, GetState,
        models::{node::GetNode, user::GetPermissionManager},
        response::{ApiResponse, ApiResponseResult},
    };
    use utoipa::ToSchema;

    #[derive(ToSchema, Serialize)]
    struct Response {
        config: wings_api::Config,
        locked_paths: &'static [&'static str],
        secret_paths: Vec<String>,
    }

    #[utoipa::path(get, path = "/", responses(
        (status = OK, body = inline(Response)),
        (status = BAD_REQUEST, body = ApiError),
    ))]
    pub async fn route(
        state: GetState,
        permissions: GetPermissionManager,
        node: GetNode,
    ) -> ApiResponseResult {
        permissions.has_admin_permission("nodes.read")?;

        let mut config = node.fetch_configuration(&state.database).await?;

        let secret_paths = if permissions
            .has_admin_permission("nodes.read-token")
            .is_err()
        {
            shared::censor::remove_paths(&mut config.0, wings_api::SECRET_CONFIG_PATHS)
        } else {
            Vec::new()
        };

        ApiResponse::new_serialized(Response {
            config,
            locked_paths: wings_api::FORBIDDEN_CONFIG_PATHS,
            secret_paths,
        })
        .ok()
    }
}

mod patch {
    use serde::Serialize;
    use shared::{
        ApiError, GetState,
        models::{
            admin_activity::GetAdminActivityLogger, node::GetNode, user::GetPermissionManager,
        },
        response::{ApiResponse, ApiResponseResult},
    };
    use utoipa::ToSchema;

    #[derive(ToSchema, Serialize)]
    struct Response {
        applied: bool,
    }

    #[utoipa::path(patch, path = "/", responses(
        (status = OK, body = inline(Response)),
        (status = BAD_REQUEST, body = ApiError),
    ), request_body = serde_json::Value)]
    pub async fn route(
        state: GetState,
        permissions: GetPermissionManager,
        node: GetNode,
        activity_logger: GetAdminActivityLogger,
        shared::Payload(mut data): shared::Payload<serde_json::Value>,
    ) -> ApiResponseResult {
        permissions.has_admin_permission("nodes.update")?;

        wings_api::strip_config_paths(&mut data);

        let applied = node.update_configuration(&state.database, &data).await?;

        shared::censor::redact_paths(&mut data, wings_api::SECRET_CONFIG_PATHS);

        activity_logger
            .log(
                "node:update-config",
                serde_json::json!({
                    "uuid": node.uuid,
                    "config": data,
                }),
            )
            .await;

        ApiResponse::new_serialized(Response { applied }).ok()
    }
}

pub fn router(state: &State) -> OpenApiRouter<State> {
    OpenApiRouter::new()
        .routes(routes!(get::route))
        .routes(routes!(patch::route))
        .with_state(state.clone())
}
