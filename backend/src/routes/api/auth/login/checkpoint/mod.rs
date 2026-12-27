use super::State;
use serde::{Deserialize, Serialize};
use shared::jwt::BasePayload;
use utoipa_axum::{router::OpenApiRouter, routes};

mod email;

#[derive(Deserialize, Serialize)]
pub struct TwoFactorRequiredJwt {
    #[serde(flatten)]
    pub base: BasePayload,

    pub user_uuid: uuid::Uuid,
    #[serde(default)]
    pub password_verified: bool,
}

mod post {
    use crate::routes::api::auth::login::checkpoint::TwoFactorRequiredJwt;
    use axum::http::StatusCode;
    use garde::Validate;
    use serde::{Deserialize, Serialize};
    use shared::{
        ApiError, GetState,
        models::{
            ByUuid, CreatableModel,
            user::User,
            user_activity::UserActivity,
            user_recovery_code::UserRecoveryCode,
            user_session::{ReauthenticationFactors, ReauthenticationProof, UserSession},
            user_two_factor_code::UserTwoFactorCode,
        },
        response::{ApiResponse, ApiResponseResult},
        settings::app::TwoFactorMethod,
    };
    use utoipa::ToSchema;

    #[derive(ToSchema, Validate, Deserialize)]
    pub struct Payload {
        #[garde(length(chars, min = 6, max = 10))]
        #[schema(min_length = 6, max_length = 10)]
        code: String,

        #[garde(skip)]
        method: Option<TwoFactorMethod>,

        #[garde(skip)]
        confirmation_token: String,
    }

    #[derive(ToSchema, Serialize)]
    struct Response {
        user: shared::models::user::ApiFullUser,
    }

    #[utoipa::path(post, path = "/", responses(
        (status = OK, body = inline(Response)),
        (status = BAD_REQUEST, body = ApiError),
        (status = NOT_FOUND, body = ApiError),
    ), request_body = inline(Payload))]
    pub async fn route(
        state: GetState,
        ip: shared::GetIp,
        request_host: shared::GetRequestHost,
        headers: axum::http::HeaderMap,
        shared::Payload(data): shared::Payload<Payload>,
    ) -> ApiResponseResult {
        let payload: TwoFactorRequiredJwt = match state.jwt.verify(&data.confirmation_token) {
            Ok(payload) => payload,
            Err(_) => {
                return ApiResponse::error("invalid confirmation token")
                    .with_status(StatusCode::BAD_REQUEST)
                    .ok();
            }
        };

        if !payload.base.validate(Some("two-factor-checkpoint")) {
            return ApiResponse::error("invalid confirmation token")
                .with_status(StatusCode::BAD_REQUEST)
                .ok();
        }

        let ratelimit = state
            .settings
            .get_as(|s| s.ratelimits.auth_login_checkpoint)
            .await?;
        state
            .cache
            .ratelimit(
                "auth/login/checkpoint",
                ratelimit.hits,
                ratelimit.window_seconds,
                *ip,
            )
            .await?;
        state
            .cache
            .ratelimit(
                "auth/login/checkpoint:user",
                ratelimit.hits,
                ratelimit.window_seconds,
                payload.user_uuid.to_string(),
            )
            .await?;

        let user = User::by_uuid(&state.database, payload.user_uuid).await?;

        let settings = state.settings.get().await?;
        let methods = user.checkpoint_two_factor_methods(&settings);
        let any_two_factor = !user.two_factor_methods(&settings).is_empty();
        let factors = ReauthenticationFactors::new(&user, &settings);
        drop(settings);

        if !any_two_factor {
            return ApiResponse::error("invalid confirmation code")
                .with_status(StatusCode::BAD_REQUEST)
                .ok();
        }

        let method = if data.code.len() == 10 {
            None
        } else {
            Some(data.method.unwrap_or(TwoFactorMethod::Totp))
        };

        if let Some(method) = method
            && !methods.contains(&method)
        {
            return ApiResponse::error("invalid confirmation code")
                .with_status(StatusCode::BAD_REQUEST)
                .ok();
        }

        let using = match method {
            Some(TwoFactorMethod::Totp) => {
                if data.code.len() != 6 {
                    return ApiResponse::error("invalid confirmation code")
                        .with_status(StatusCode::BAD_REQUEST)
                        .ok();
                }

                let Some(totp) = user.totp(&state.database).await? else {
                    return ApiResponse::error("invalid confirmation code")
                        .with_status(StatusCode::BAD_REQUEST)
                        .ok();
                };

                let Some(matched_step) = totp.check_current(&data.code) else {
                    return ApiResponse::error("invalid confirmation code")
                        .with_status(StatusCode::BAD_REQUEST)
                        .ok();
                };

                if !user
                    .consume_totp_step(&state.database, matched_step)
                    .await?
                {
                    return ApiResponse::error("this code has already been used")
                        .with_status(StatusCode::BAD_REQUEST)
                        .ok();
                }

                user.reencrypt_totp_secret(&state.database).await?;

                "two-factor"
            }
            Some(TwoFactorMethod::Email) => {
                if data.code.len() != 6 {
                    return ApiResponse::error("invalid confirmation code")
                        .with_status(StatusCode::BAD_REQUEST)
                        .ok();
                }

                if !UserTwoFactorCode::consume(&state.database, user.uuid, &data.code).await? {
                    return ApiResponse::error("invalid confirmation code")
                        .with_status(StatusCode::BAD_REQUEST)
                        .ok();
                }

                "email"
            }
            Some(TwoFactorMethod::SecurityKey) => {
                return ApiResponse::error("invalid confirmation code")
                    .with_status(StatusCode::BAD_REQUEST)
                    .ok();
            }
            None => {
                if UserRecoveryCode::delete_by_user_uuid_code(
                    &state.database,
                    payload.user_uuid,
                    &data.code,
                )
                .await?
                .is_none()
                {
                    return ApiResponse::error("invalid recovery code")
                        .with_status(StatusCode::BAD_REQUEST)
                        .ok();
                }

                "recovery-code"
            }
        };

        if let Err(err) = UserActivity::create(
            &state,
            shared::models::user_activity::CreateUserActivityOptions {
                user_uuid: user.uuid,
                impersonator_uuid: None,
                api_key_uuid: None,
                event: "auth:success".into(),
                ip: Some(ip.0.into()),
                data: serde_json::json!({
                    "using": using,

                    "user_agent": headers
                        .get("User-Agent")
                        .map(|ua| shared::utils::slice_up_to(ua.to_str().unwrap_or("unknown"), 255))
                        .unwrap_or("unknown"),
                }),
                created: None,
            },
        )
        .await
        {
            tracing::warn!(
                user = %user.uuid,
                "failed to log user activity: {:#?}",
                err
            );
        }

        let key = UserSession::create(
            &state,
            shared::models::user_session::CreateUserSessionOptions {
                user_uuid: user.uuid,
                ip: ip.0.into(),
                user_agent: headers
                    .get("User-Agent")
                    .map(|ua| shared::utils::slice_up_to(ua.to_str().unwrap_or("unknown"), 255))
                    .unwrap_or("unknown")
                    .into(),
                send_email: true,
                reauthentication_level: factors.level(&ReauthenticationProof {
                    password: payload.password_verified,
                    two_factor: method.is_some(),
                    recovery_code: method.is_none(),
                    ..Default::default()
                }),
            },
        )
        .await?;

        let cookie = UserSession::get_cookie(&state, request_host.as_deref(), key).await?;

        ApiResponse::new_serialized(Response {
            user: user
                .into_api_full_object(&state, &state.storage.retrieve_urls().await?)
                .await?,
        })
        .with_cookie(cookie)
        .ok()
    }
}

pub fn router(state: &State) -> OpenApiRouter<State> {
    OpenApiRouter::new()
        .routes(routes!(post::route))
        .nest("/email", email::router(state))
        .with_state(state.clone())
}
