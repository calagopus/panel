use super::State;
use utoipa_axum::{router::OpenApiRouter, routes};

mod post {
    use axum::http::StatusCode;
    use serde::Serialize;
    use shared::{
        ApiError, GetState,
        models::{
            user::{GetPermissionManager, GetUser},
            user_activity::GetUserActivityLogger,
            user_session::ReauthenticationFactors,
            user_two_factor_code::UserTwoFactorCode,
        },
        response::{ApiResponse, ApiResponseResult},
        settings::app::TwoFactorMethod,
    };
    use utoipa::ToSchema;

    #[derive(ToSchema, Serialize)]
    struct Response {}

    #[utoipa::path(post, path = "/", responses(
        (status = OK, body = inline(Response)),
        (status = BAD_REQUEST, body = ApiError),
        (status = CONFLICT, body = ApiError),
    ))]
    pub async fn route(
        state: GetState,
        ip: shared::GetIp,
        permissions: GetPermissionManager,
        user: GetUser,
        activity_logger: GetUserActivityLogger,
    ) -> ApiResponseResult {
        permissions.deny_while_impersonating()?;

        if !permissions.scope().is_session() {
            return ApiResponse::error("only sessions can reauthenticate")
                .with_status(StatusCode::BAD_REQUEST)
                .ok();
        }

        let ratelimit = state
            .settings
            .get_as(|s| s.ratelimits.client_account_reauthentication_email)
            .await?;
        state
            .cache
            .ratelimit(
                "client/account/reauthentication/email",
                ratelimit.hits,
                ratelimit.window_seconds,
                *ip,
            )
            .await?;
        state
            .cache
            .ratelimit(
                "client/account/reauthentication/email:user",
                ratelimit.hits,
                ratelimit.window_seconds,
                user.uuid.to_string(),
            )
            .await?;

        let settings = state.settings.get().await?;
        let email_available = ReauthenticationFactors::new(&user, &settings)
            .two_factor
            .contains(&TwoFactorMethod::Email);
        drop(settings);

        if !email_available {
            return ApiResponse::error("email two-factor authentication is not enabled")
                .with_status(StatusCode::BAD_REQUEST)
                .ok();
        }

        if !state
            .mail
            .template_deliverable(&state, "two_factor_code")
            .await?
        {
            return ApiResponse::error("email two-factor authentication is not available")
                .with_status(StatusCode::BAD_REQUEST)
                .ok();
        }

        let code = match UserTwoFactorCode::create(&state.database, user.uuid).await {
            Ok(code) => code,
            Err(err) => {
                tracing::warn!(
                    user = %user.uuid,
                    "failed to create two factor code: {:#?}",
                    err
                );

                return ApiResponse::error("a code was already sent recently")
                    .with_status(StatusCode::TOO_MANY_REQUESTS)
                    .ok();
            }
        };

        if let Err(err) = state
            .mail
            .send_template_foreground(
                &state,
                "two_factor_code",
                &*user,
                minijinja::context! {
                    user => minijinja::value::Serde(&*user),
                    code => minijinja::value::Serde(&code),
                },
            )
            .await
        {
            tracing::error!(
                user = %user.uuid,
                "failed to send two factor code email: {:#?}",
                err
            );

            return ApiResponse::error("failed to send the confirmation code")
                .with_status(StatusCode::INTERNAL_SERVER_ERROR)
                .ok();
        }

        activity_logger
            .log("email:two-factor-code", serde_json::json!({}))
            .await;

        ApiResponse::new_serialized(Response {}).ok()
    }
}

pub fn router(state: &State) -> OpenApiRouter<State> {
    OpenApiRouter::new()
        .routes(routes!(post::route))
        .with_state(state.clone())
}
