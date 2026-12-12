use super::State;
use utoipa_axum::{router::OpenApiRouter, routes};

mod post {
    use crate::routes::api::admin::admin_api_keys::_admin_api_key_::GetAdminApiKey;
    use serde::Serialize;
    use shared::{
        ApiError, GetState,
        models::{admin_activity::GetAdminActivityLogger, user::GetPermissionManager},
        response::{ApiResponse, ApiResponseResult},
    };
    use utoipa::ToSchema;

    #[derive(ToSchema, Serialize)]
    struct Response {
        key: String,
    }

    #[utoipa::path(post, path = "/", responses(
        (status = OK, body = inline(Response)),
        (status = FORBIDDEN, body = ApiError),
        (status = NOT_FOUND, body = ApiError),
    ), params(
        (
            "admin_api_key" = uuid::Uuid,
            description = "The admin API key ID",
            example = "123e4567-e89b-12d3-a456-426614174000",
        ),
    ))]
    pub async fn route(
        state: GetState,
        permissions: GetPermissionManager,
        mut admin_api_key: GetAdminApiKey,
        activity_logger: GetAdminActivityLogger,
    ) -> ApiResponseResult {
        permissions.has_admin_permission("admin-api-keys.recreate")?;
        admin_api_key.can_manage(&permissions)?;

        let key = admin_api_key.recreate(&state.database).await?;

        activity_logger
            .log(
                "admin-api-key:recreate",
                serde_json::json!({
                    "uuid": admin_api_key.uuid,
                    "identifier": admin_api_key.key_start,
                    "name": admin_api_key.name,
                }),
            )
            .await;

        ApiResponse::new_serialized(Response { key }).ok()
    }
}

pub fn router(state: &State) -> OpenApiRouter<State> {
    OpenApiRouter::new()
        .routes(routes!(post::route))
        .with_state(state.clone())
}
