use super::State;
use utoipa_axum::{router::OpenApiRouter, routes};

mod get {
    use axum::http::StatusCode;
    use shared::{
        ApiError, GetState,
        models::{node::GetNode, user::GetPermissionManager},
        response::{ApiResponse, ApiResponseResult},
    };

    #[utoipa::path(get, path = "/", responses(
        (status = OK, body = inline(wings_api::system_overview::get::Response200)),
        (status = BAD_GATEWAY, body = ApiError),
        (status = GATEWAY_TIMEOUT, body = ApiError),
    ))]
    pub async fn route(
        state: GetState,
        permissions: GetPermissionManager,
        node: GetNode,
    ) -> ApiResponseResult {
        permissions.has_admin_permission("nodes.read")?;

        let overview = match node
            .api_client(&state.database)
            .await?
            .get_system_overview()
            .await
        {
            Ok(overview) => overview,
            Err(wings_api::client::ApiHttpError::Reqwest(err)) => {
                let status = if err.is_connect() || err.is_timeout() {
                    StatusCode::GATEWAY_TIMEOUT
                } else {
                    StatusCode::BAD_GATEWAY
                };

                tracing::warn!(
                    node = %node.uuid,
                    "failed to fetch system overview: {:#?}",
                    err.without_url()
                );

                return ApiResponse::error("failed to connect to upstream")
                    .with_status(status)
                    .ok();
            }
            Err(wings_api::client::ApiHttpError::Http(
                status @ (StatusCode::BAD_GATEWAY
                | StatusCode::SERVICE_UNAVAILABLE
                | StatusCode::GATEWAY_TIMEOUT),
                _,
            )) => {
                tracing::warn!(
                    node = %node.uuid,
                    "failed to fetch system overview: upstream responded with {status}"
                );

                return ApiResponse::error("failed to connect to upstream")
                    .with_status(StatusCode::BAD_GATEWAY)
                    .ok();
            }
            Err(err) => return Err(err.into()),
        };

        ApiResponse::new_serialized(overview).ok()
    }
}

pub fn router(state: &State) -> OpenApiRouter<State> {
    OpenApiRouter::new()
        .routes(routes!(get::route))
        .with_state(state.clone())
}
