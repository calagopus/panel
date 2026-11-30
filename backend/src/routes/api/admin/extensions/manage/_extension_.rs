use super::State;
use utoipa_axum::{router::OpenApiRouter, routes};

mod delete {
    use axum::{extract::Path, http::StatusCode};
    use serde::{Deserialize, Serialize};
    use shared::{
        GetState,
        extensions::distr::MetadataToml,
        models::{admin_activity::GetAdminActivityLogger, user::GetPermissionManager},
        response::{ApiResponse, ApiResponseResult},
    };
    use utoipa::ToSchema;

    #[derive(ToSchema, Deserialize)]
    pub struct Payload {
        remove_migrations: bool,
    }

    #[derive(ToSchema, Serialize)]
    struct Response {}

    #[utoipa::path(delete, path = "/", responses(
        (status = OK, body = inline(Response)),
    ), request_body = inline(Payload))]
    pub async fn route(
        state: GetState,
        permissions: GetPermissionManager,
        activity_logger: GetAdminActivityLogger,
        Path(package_name): Path<String>,
        shared::Payload(data): shared::Payload<Payload>,
    ) -> ApiResponseResult {
        state.ensure_extension_management()?;

        permissions.has_admin_permission("extensions.manage")?;

        if !permissions.is_unrestricted_admin() {
            return ApiResponse::error(
                "only administrators can install, remove or rebuild extensions",
            )
            .with_status(axum::http::StatusCode::FORBIDDEN)
            .ok();
        }

        let extension_identifier = MetadataToml::convert_package_name_to_identifier(&package_name);
        if !MetadataToml::is_valid_package_identifier(&extension_identifier) {
            return ApiResponse::error("invalid package name")
                .with_status(StatusCode::BAD_REQUEST)
                .ok();
        }

        if data.remove_migrations
            && let Ok(migrations) = tokio::task::spawn_blocking(move || {
                database_migrator::collect_embedded_extension_migrations(&extension_identifier)
            })
            .await?
        {
            for migration in migrations.iter().rev() {
                tracing::info!(package_name, "running down migration: {}", migration.name);
                if let Err(err) = database_migrator::rollback_extension_migration(
                    state.database.write(),
                    migration,
                )
                .await
                {
                    tracing::error!(package_name, "failed to run down migration: {:?}", err);
                    return ApiResponse::error("failed to run down migrations for this extension")
                        .with_status(StatusCode::INTERNAL_SERVER_ERROR)
                        .ok();
                }
            }
        }

        if let Err(err) = shared::heavy::remove_extension(&package_name).await {
            tracing::error!(package_name, "failed to remove extension: {:?}", err);

            return ApiResponse::error("failed to remove extension")
                .with_status(StatusCode::INTERNAL_SERVER_ERROR)
                .ok();
        }

        activity_logger
            .log(
                "extension:delete",
                serde_json::json!({
                    "package_name": package_name,
                    "remove_migrations": data.remove_migrations,
                }),
            )
            .await;

        ApiResponse::new_serialized(Response {}).ok()
    }
}

pub fn router(state: &State) -> OpenApiRouter<State> {
    OpenApiRouter::new()
        .routes(routes!(delete::route))
        .with_state(state.clone())
}
