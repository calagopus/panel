use super::State;
use utoipa_axum::{router::OpenApiRouter, routes};

mod _backup_;
mod delete_failed;
mod retry_failed_deletions;

mod get {
    use axum::{extract::Query, http::StatusCode};
    use serde::{Deserialize, Serialize};
    use shared::{
        ApiError, GetState,
        models::{
            IntoAdminApiObject, Pagination, PaginationParamsWithSearch,
            node::GetNode,
            server_backup::{FailedServerBackupScope, ServerBackup},
            user::GetPermissionManager,
        },
        response::{ApiResponse, ApiResponseResult},
    };
    use utoipa::ToSchema;

    #[derive(ToSchema, Deserialize)]
    pub struct Params {
        #[serde(default)]
        detached: bool,
    }

    #[derive(ToSchema, Serialize)]
    struct Response {
        #[schema(inline)]
        backups: Pagination<shared::models::server_backup::AdminApiServerBackup>,
        failed: i64,
        failed_deletions: i64,
    }

    #[utoipa::path(get, path = "/", responses(
        (status = OK, body = inline(Response)),
        (status = UNAUTHORIZED, body = ApiError),
    ), params(
        (
            "node" = uuid::Uuid,
            description = "The node ID",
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
        (
            "detached" = bool, Query,
            description = "Only show backups that are detached",
            example = "false",
        ),
    ))]
    pub async fn route(
        state: GetState,
        permissions: GetPermissionManager,
        node: GetNode,
        Query(pagination): Query<PaginationParamsWithSearch>,
        Query(params): Query<Params>,
    ) -> ApiResponseResult {
        if let Err(errors) = shared::utils::validate_data(&pagination) {
            return ApiResponse::new_serialized(ApiError::new_strings_value(errors))
                .with_status(StatusCode::BAD_REQUEST)
                .ok();
        }

        permissions.has_admin_permission("nodes.backups")?;

        let scope = if params.detached {
            FailedServerBackupScope::DetachedNode(node.uuid)
        } else {
            FailedServerBackupScope::Node(node.uuid)
        };

        let backups = if params.detached {
            ServerBackup::by_detached_node_uuid_with_pagination(
                &state.database,
                node.uuid,
                pagination.page,
                pagination.per_page,
                pagination.search.as_deref(),
            )
            .await
        } else {
            ServerBackup::by_node_uuid_with_pagination(
                &state.database,
                node.uuid,
                pagination.page,
                pagination.per_page,
                pagination.search.as_deref(),
            )
            .await
        }?;
        let retention_statuses =
            ServerBackup::retention_statuses(&state.database, &backups.data).await?;

        ApiResponse::new_serialized(Response {
            backups: backups
                .try_async_map(|backup| {
                    let retention_status = retention_statuses.get(&backup.uuid).cloned();
                    backup.into_admin_api_object(&state, retention_status)
                })
                .await?,
            failed: ServerBackup::count_failed(&state.database, scope).await?,
            failed_deletions: ServerBackup::count_failed_deletions(&state.database, scope).await?,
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
        .nest("/{backup}", _backup_::router(state))
        .with_state(state.clone())
}
