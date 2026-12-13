use super::State;
use utoipa_axum::{router::OpenApiRouter, routes};

mod email;
mod oauth;
mod security_key;

mod get {
    use axum::http::StatusCode;
    use serde::Serialize;
    use shared::{
        ApiError, GetState,
        models::{
            IntoApiObject,
            oauth_provider::{ApiOAuthProvider, OAuthProvider},
            user::{AuthMethod, GetAuthMethod, GetPermissionManager, GetUser},
            user_session::{
                ReauthenticationFactors, UserSession, UserSessionReauthenticationLevel,
            },
        },
        prelude::AsyncIteratorExt,
        response::{ApiResponse, ApiResponseResult},
        settings::app::TwoFactorMethod,
    };
    use utoipa::ToSchema;

    #[derive(ToSchema, Serialize)]
    struct ResponseMethods {
        password: bool,
        two_factor: Vec<TwoFactorMethod>,
        security_key: bool,
        oauth_providers: Vec<ApiOAuthProvider>,
    }

    #[derive(ToSchema, Serialize)]
    struct Response {
        level: Option<UserSessionReauthenticationLevel>,
        expires: Option<chrono::DateTime<chrono::Utc>>,
        #[schema(inline)]
        methods: ResponseMethods,
    }

    #[utoipa::path(get, path = "/", responses(
        (status = OK, body = inline(Response)),
        (status = BAD_REQUEST, body = ApiError),
    ))]
    pub async fn route(
        state: GetState,
        permissions: GetPermissionManager,
        user: GetUser,
        auth: GetAuthMethod,
    ) -> ApiResponseResult {
        let AuthMethod::Session(session) = &**auth else {
            return ApiResponse::error("only sessions can reauthenticate")
                .with_status(StatusCode::BAD_REQUEST)
                .ok();
        };

        let settings = state.settings.get().await?;
        let factors = ReauthenticationFactors::new(&user, &settings);
        let window_seconds = settings.app.reauthentication_window_seconds;
        drop(settings);

        let reauthentication = if permissions.deny_while_impersonating().is_ok() {
            UserSession::reauthentication(&state.database, session.uuid, window_seconds).await?
        } else {
            None
        };

        let oauth_providers = if factors.oauth() {
            OAuthProvider::all_by_usable_user_uuid(&state.database, user.uuid)
                .await?
                .into_iter()
                .map(|oauth_provider| oauth_provider.into_api_object(&state, ()))
                .try_collect_async_vec()
                .await?
        } else {
            Vec::new()
        };

        ApiResponse::new_serialized(Response {
            level: reauthentication.map(|(level, _)| level),
            expires: reauthentication.map(|(_, expires)| expires.and_utc()),
            methods: ResponseMethods {
                password: factors.password,
                two_factor: factors.two_factor,
                security_key: factors.security_key,
                oauth_providers,
            },
        })
        .ok()
    }
}

mod post {
    use axum::http::StatusCode;
    use garde::Validate;
    use serde::{Deserialize, Serialize};
    use shared::{
        ApiError, GetState,
        models::{
            user::{AuthMethod, GetAuthMethod, GetPermissionManager, GetUser, User},
            user_activity::GetUserActivityLogger,
            user_recovery_code::UserRecoveryCode,
            user_session::{
                ReauthenticationFactors, ReauthenticationProof, UserSession,
                UserSessionReauthenticationLevel,
            },
            user_two_factor_code::UserTwoFactorCode,
        },
        response::{ApiResponse, ApiResponseResult},
        settings::app::TwoFactorMethod,
    };
    use utoipa::ToSchema;
    use webauthn_rs::prelude::PublicKeyCredential;

    #[derive(ToSchema, Validate, Deserialize)]
    pub struct Payload {
        #[garde(length(max = 512))]
        #[schema(max_length = 512)]
        password: Option<compact_str::CompactString>,
        #[garde(length(chars, min = 6, max = 10))]
        #[schema(min_length = 6, max_length = 10)]
        code: Option<String>,
        #[garde(skip)]
        method: Option<TwoFactorMethod>,
        #[garde(skip)]
        #[schema(value_type = Option<serde_json::Value>)]
        public_key_credential: Option<PublicKeyCredential>,
    }

    #[derive(ToSchema, Serialize)]
    struct Response {
        level: UserSessionReauthenticationLevel,
    }

    #[utoipa::path(post, path = "/", responses(
        (status = OK, body = inline(Response)),
        (status = BAD_REQUEST, body = ApiError),
        (status = FORBIDDEN, body = ApiError),
        (status = CONFLICT, body = ApiError),
        (status = UNPROCESSABLE_ENTITY, body = ApiError),
    ), request_body = inline(Payload))]
    pub async fn route(
        state: GetState,
        ip: shared::GetIp,
        permissions: GetPermissionManager,
        user: GetUser,
        auth: GetAuthMethod,
        activity_logger: GetUserActivityLogger,
        shared::Payload(data): shared::Payload<Payload>,
    ) -> ApiResponseResult {
        if let Err(errors) = shared::utils::validate_data(&data) {
            return ApiResponse::new_serialized(ApiError::new_strings_value(errors))
                .with_status(StatusCode::BAD_REQUEST)
                .ok();
        }

        permissions.deny_while_impersonating()?;

        let AuthMethod::Session(session) = &**auth else {
            return ApiResponse::error("only sessions can reauthenticate")
                .with_status(StatusCode::BAD_REQUEST)
                .ok();
        };

        let ratelimit = state
            .settings
            .get_as(|s| s.ratelimits.client_account_reauthentication)
            .await?;
        state
            .cache
            .ratelimit(
                "client/account/reauthentication",
                ratelimit.hits,
                ratelimit.window_seconds,
                *ip,
            )
            .await?;
        state
            .cache
            .ratelimit(
                "client/account/reauthentication:user",
                ratelimit.hits,
                ratelimit.window_seconds,
                user.uuid.to_string(),
            )
            .await?;

        let settings = state.settings.get().await?;
        let factors = ReauthenticationFactors::new(&user, &settings);
        let window_seconds = settings.app.reauthentication_window_seconds;
        drop(settings);

        let mut proof = ReauthenticationProof::default();
        let mut using = Vec::new();

        if let Some(public_key_credential) = &data.public_key_credential {
            if !factors.security_key {
                return ApiResponse::error("security keys are not available")
                    .with_status(StatusCode::BAD_REQUEST)
                    .ok();
            }

            let cache_key = format!("security_key_reauthentication::{}", session.uuid);
            let challenge: webauthn_rs::prelude::PasskeyAuthentication =
                match state.cache.get(&cache_key).await {
                    Ok(Some(challenge)) => {
                        state.cache.invalidate(&cache_key).await?;

                        challenge
                    }
                    _ => {
                        return ApiResponse::error("invalid or expired challenge")
                            .with_status(StatusCode::BAD_REQUEST)
                            .ok();
                    }
                };

            let webauthn = state.settings.get_webauthn().await?;
            let passkey = match webauthn
                .finish_passkey_authentication(public_key_credential, &challenge)
            {
                Ok(passkey) => passkey,
                Err(err) => {
                    tracing::error!("failed to finish security key reauthentication: {:?}", err);

                    return ApiResponse::error("failed to verify security key")
                        .with_status(StatusCode::FORBIDDEN)
                        .ok();
                }
            };

            let Some((owner, security_key)) =
                User::by_credential_id(&state.database, passkey.cred_id()).await?
            else {
                return ApiResponse::error("failed to verify security key")
                    .with_status(StatusCode::FORBIDDEN)
                    .ok();
            };

            if owner.uuid != user.uuid {
                return ApiResponse::error("failed to verify security key")
                    .with_status(StatusCode::FORBIDDEN)
                    .ok();
            }

            if let Some(mut db_passkey) = security_key.passkey {
                db_passkey.update_credential(&passkey);

                sqlx::query!(
                    "UPDATE user_security_keys
                    SET passkey = $2, last_used = NOW()
                    WHERE user_security_keys.uuid = $1",
                    security_key.uuid,
                    serde_json::to_value(db_passkey)?
                )
                .execute(state.database.write())
                .await?;
            }

            proof.security_key = true;
            using.push("security-key");
        }

        if let Some(password) = &data.password {
            if !factors.password {
                return ApiResponse::error("password reauthentication is not available")
                    .with_status(StatusCode::BAD_REQUEST)
                    .ok();
            }

            if !user.validate_password(&state.database, password).await? {
                return ApiResponse::error("invalid password")
                    .with_status(StatusCode::UNPROCESSABLE_ENTITY)
                    .ok();
            }

            proof.password = true;
            using.push("password");
        }

        if let Some(code) = &data.code {
            if code.len() == 10 {
                if !proof.password {
                    return ApiResponse::error(
                        "recovery codes can only be used together with your password",
                    )
                    .with_status(StatusCode::BAD_REQUEST)
                    .ok();
                }

                if UserRecoveryCode::delete_by_user_uuid_code(&state.database, user.uuid, code)
                    .await?
                    .is_none()
                {
                    return ApiResponse::error("invalid recovery code")
                        .with_status(StatusCode::FORBIDDEN)
                        .ok();
                }

                proof.recovery_code = true;
                using.push("recovery-code");
            } else {
                let method = data.method.unwrap_or(TwoFactorMethod::Totp);

                if code.len() != 6 || !factors.two_factor.contains(&method) {
                    return ApiResponse::error("invalid confirmation code")
                        .with_status(StatusCode::FORBIDDEN)
                        .ok();
                }

                match method {
                    TwoFactorMethod::Totp => {
                        let Some(totp) = user.totp(&state.database).await? else {
                            return ApiResponse::error("invalid confirmation code")
                                .with_status(StatusCode::FORBIDDEN)
                                .ok();
                        };

                        let Some(matched_step) = totp.check_current(code) else {
                            return ApiResponse::error("invalid confirmation code")
                                .with_status(StatusCode::FORBIDDEN)
                                .ok();
                        };

                        if !user
                            .consume_totp_step(&state.database, matched_step)
                            .await?
                        {
                            return ApiResponse::error("this code has already been used")
                                .with_status(StatusCode::FORBIDDEN)
                                .ok();
                        }

                        user.reencrypt_totp_secret(&state.database).await?;

                        using.push("two-factor");
                    }
                    TwoFactorMethod::Email => {
                        if !UserTwoFactorCode::consume(&state.database, user.uuid, code).await? {
                            return ApiResponse::error("invalid confirmation code")
                                .with_status(StatusCode::FORBIDDEN)
                                .ok();
                        }

                        using.push("email");
                    }
                    TwoFactorMethod::SecurityKey => {
                        return ApiResponse::error("invalid confirmation code")
                            .with_status(StatusCode::FORBIDDEN)
                            .ok();
                    }
                }

                proof.two_factor = true;
            }
        }

        let Some(level) = factors.level(&proof) else {
            return ApiResponse::error("no reauthentication method provided")
                .with_status(StatusCode::BAD_REQUEST)
                .ok();
        };

        UserSession::reauthenticate(&state.database, session.uuid, level, window_seconds).await?;

        activity_logger
            .log(
                "account:reauthentication.start",
                serde_json::json!({
                    "using": using,
                    "level": level,
                }),
            )
            .await;

        ApiResponse::new_serialized(Response { level }).ok()
    }
}

mod delete {
    use axum::http::StatusCode;
    use serde::Serialize;
    use shared::{
        ApiError, GetState,
        models::{
            user::{AuthMethod, GetAuthMethod, GetPermissionManager},
            user_activity::GetUserActivityLogger,
            user_session::UserSession,
        },
        response::{ApiResponse, ApiResponseResult},
    };
    use utoipa::ToSchema;

    #[derive(ToSchema, Serialize)]
    struct Response {}

    #[utoipa::path(delete, path = "/", responses(
        (status = OK, body = inline(Response)),
        (status = BAD_REQUEST, body = ApiError),
        (status = CONFLICT, body = ApiError),
    ))]
    pub async fn route(
        state: GetState,
        permissions: GetPermissionManager,
        auth: GetAuthMethod,
        activity_logger: GetUserActivityLogger,
    ) -> ApiResponseResult {
        permissions.deny_while_impersonating()?;

        let AuthMethod::Session(session) = &**auth else {
            return ApiResponse::error("only sessions can reauthenticate")
                .with_status(StatusCode::BAD_REQUEST)
                .ok();
        };

        if UserSession::end_reauthentication(&state.database, session.uuid).await? {
            activity_logger
                .log("account:reauthentication.end", serde_json::json!({}))
                .await;
        }

        ApiResponse::new_serialized(Response {}).ok()
    }
}

pub fn router(state: &State) -> OpenApiRouter<State> {
    OpenApiRouter::new()
        .routes(routes!(get::route))
        .routes(routes!(post::route))
        .routes(routes!(delete::route))
        .nest("/email", email::router(state))
        .nest("/security-key", security_key::router(state))
        .nest("/oauth", oauth::router(state))
        .with_state(state.clone())
}
