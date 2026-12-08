use super::State;
use utoipa_axum::{router::OpenApiRouter, routes};

mod get {
    use crate::routes::api::admin::database_agent_hosts::_database_agent_host_::GetDatabaseAgentHost;
    use axum::http::StatusCode;
    use shared::{
        ApiError, GetState,
        models::user::GetPermissionManager,
        response::{ApiResponse, ApiResponseResult},
    };

    #[utoipa::path(get, path = "/", responses(
        (status = OK, body = inline(db_agent_api::system_overview::get::Response200)),
        (status = BAD_GATEWAY, body = ApiError),
        (status = GATEWAY_TIMEOUT, body = ApiError),
    ), params(
        (
            "database_agent_host" = uuid::Uuid,
            description = "The database agent host ID",
            example = "123e4567-e89b-12d3-a456-426614174000",
        ),
    ))]
    pub async fn route(
        state: GetState,
        permissions: GetPermissionManager,
        database_agent_host: GetDatabaseAgentHost,
    ) -> ApiResponseResult {
        permissions.has_admin_permission("database-agent-hosts.read")?;

        let overview = match database_agent_host
            .api_client(&state.database)
            .await?
            .get_system_overview()
            .await
        {
            Ok(overview) => overview,
            Err(db_agent_api::client::ApiHttpError::Reqwest(err)) => {
                let status = if err.is_connect() || err.is_timeout() {
                    StatusCode::GATEWAY_TIMEOUT
                } else {
                    StatusCode::BAD_GATEWAY
                };

                tracing::warn!(
                    database_agent_host = %database_agent_host.uuid,
                    "failed to fetch system overview: {:#?}",
                    err.without_url()
                );

                return ApiResponse::error("failed to connect to upstream")
                    .with_status(status)
                    .ok();
            }
            Err(db_agent_api::client::ApiHttpError::Http(
                status @ (StatusCode::BAD_GATEWAY
                | StatusCode::SERVICE_UNAVAILABLE
                | StatusCode::GATEWAY_TIMEOUT),
                _,
            )) => {
                tracing::warn!(
                    database_agent_host = %database_agent_host.uuid,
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
