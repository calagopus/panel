use super::State;
use utoipa_axum::{router::OpenApiRouter, routes};

mod delete_failed;
mod retry_failed_deletions;

mod get {
    use crate::routes::api::admin::system_backup_policies::_system_backup_policy_::GetSystemBackupPolicy;
    use axum::{extract::Query, http::StatusCode};
    use serde::Serialize;
    use shared::{
        ApiError, GetState,
        models::{
            Pagination, PaginationParamsWithSearch,
            server_backup::{FailedServerBackupScope, ServerBackup},
            user::GetPermissionManager,
        },
        response::{ApiResponse, ApiResponseResult},
    };
    use utoipa::ToSchema;

    #[derive(ToSchema, Serialize)]
    struct Response {
        #[schema(inline)]
        backups: Pagination<shared::models::server_backup::AdminApiNodeServerBackup>,
        failed: i64,
        failed_deletions: i64,
    }

    #[utoipa::path(get, path = "/", responses(
        (status = OK, body = inline(Response)),
        (status = NOT_FOUND, body = ApiError),
    ), params(
        (
            "system_backup_policy" = uuid::Uuid,
            description = "The system backup policy ID",
            example = "123e4567-e89b-12d3-a456-426614174000",
        ),
        (
            "page" = i64, Query,
            description = "The page number",
            example = "1",
        ),
        (
            "per_page" = i64, Query,
            description = "The number of items per page",
            example = "10",
        ),
        (
            "search" = Option<String>, Query,
            description = "Search term for items",
        ),
    ))]
    pub async fn route(
        state: GetState,
        permissions: GetPermissionManager,
        system_backup_policy: GetSystemBackupPolicy,
        Query(params): Query<PaginationParamsWithSearch>,
    ) -> ApiResponseResult {
        if let Err(errors) = shared::utils::validate_data(&params) {
            return ApiResponse::new_serialized(ApiError::new_strings_value(errors))
                .with_status(StatusCode::BAD_REQUEST)
                .ok();
        }

        permissions.has_admin_permission("system-backup-policies.backups")?;

        let backups = ServerBackup::by_system_backup_policy_uuid_with_pagination(
            &state.database,
            system_backup_policy.uuid,
            params.page,
            params.per_page,
            params.search.as_deref(),
        )
        .await?;
        let retention_statuses =
            ServerBackup::retention_statuses(&state.database, &backups.data).await?;

        ApiResponse::new_serialized(Response {
            backups: backups
                .try_async_map(|backup| {
                    let retention_status = retention_statuses.get(&backup.uuid).cloned();
                    backup.into_admin_node_api_object(&state, retention_status)
                })
                .await?,
            failed: ServerBackup::count_failed(
                &state.database,
                FailedServerBackupScope::SystemBackupPolicy(system_backup_policy.uuid),
            )
            .await?,
            failed_deletions: ServerBackup::count_failed_deletions(
                &state.database,
                FailedServerBackupScope::SystemBackupPolicy(system_backup_policy.uuid),
            )
            .await?,
        })
        .ok()
    }
}

pub fn router(state: &State) -> OpenApiRouter<State> {
    OpenApiRouter::new()
        .routes(routes!(get::route))
        .nest("/delete-failed", delete_failed::router(state))
        .nest(
            "/retry-failed-deletions",
            retry_failed_deletions::router(state),
        )
        .with_state(state.clone())
}
