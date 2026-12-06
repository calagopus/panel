use super::State;
use utoipa_axum::{router::OpenApiRouter, routes};

mod post {
    use axum::http::StatusCode;
    use axum_extra::extract::cookie::{Cookie, SameSite};
    use serde::Serialize;
    use shared::{
        ApiError, GetState,
        models::{
            DeletableModel,
            user::{AuthMethod, GetAuthMethod},
        },
        response::{ApiResponse, ApiResponseResult},
    };
    use utoipa::ToSchema;

    #[derive(ToSchema, Serialize)]
    struct Response {}

    #[utoipa::path(post, path = "/", responses(
        (status = OK, body = inline(Response)),
        (status = BAD_REQUEST, body = ApiError),
    ))]
    pub async fn route(
        state: GetState,
        request_host: shared::GetRequestHost,
        auth: GetAuthMethod,
    ) -> ApiResponseResult {
        let session = match &**auth {
            AuthMethod::Session(session) => session,
            _ => {
                return ApiResponse::error(
                    "unable to log out when not using session authentication",
                )
                .with_status(StatusCode::BAD_REQUEST)
                .ok();
            }
        };

        session.delete(&state, ()).await?;

        let settings = state.settings.get().await?;

        ApiResponse::new_serialized(Response {})
            .with_cookie(
                Cookie::build((settings.app.session_cookie.clone(), ""))
                    .http_only(true)
                    .same_site(SameSite::Lax)
                    .secure(
                        settings
                            .app
                            .url_for_host(request_host.as_deref())
                            .starts_with("https://"),
                    )
                    .path("/")
                    .expires(time::OffsetDateTime::now_utc() + time::Duration::seconds(2))
                    .build(),
            )
            .ok()
    }
}

pub fn router(state: &State) -> OpenApiRouter<State> {
    OpenApiRouter::new()
        .routes(routes!(post::route))
        .with_state(state.clone())
}
