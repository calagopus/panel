use super::State;
use utoipa_axum::{router::OpenApiRouter, routes};

mod email;
mod verify_email;

mod post {
    use axum::http::StatusCode;
    use garde::Validate;
    use serde::{Deserialize, Serialize};
    use shared::{
        ApiError, GetState,
        models::{
            ByUuid, CreatableModel,
            registration_email_verification::RegistrationEmailVerification,
            user::User,
            user_email_verification::UserEmailVerification,
            user_session::{UserSession, UserSessionReauthenticationLevel},
        },
        response::{ApiResponse, ApiResponseResult},
    };
    use utoipa::ToSchema;

    #[derive(ToSchema, Validate, Deserialize)]
    pub struct Payload {
        #[garde(
            length(chars, min = 3, max = 48),
            pattern("^[a-zA-Z0-9_]([a-zA-Z0-9_.-]*[a-zA-Z0-9_])?$")
        )]
        #[schema(min_length = 3, max_length = 48)]
        #[schema(pattern = "^[a-zA-Z0-9_]([a-zA-Z0-9_.-]*[a-zA-Z0-9_])?$")]
        username: compact_str::CompactString,
        #[garde(
            email,
            length(max = 255),
            custom(shared::utils::validate_not_internal_email)
        )]
        #[schema(format = "email", max_length = 255)]
        email: compact_str::CompactString,
        #[garde(length(chars, min = 1, max = 255))]
        #[schema(min_length = 1, max_length = 255)]
        name_first: Option<compact_str::CompactString>,
        #[garde(length(chars, min = 1, max = 255))]
        #[schema(min_length = 1, max_length = 255)]
        name_last: Option<compact_str::CompactString>,
        #[garde(length(chars, min = 8, max = 512))]
        #[schema(min_length = 8, max_length = 512)]
        password: String,
        #[garde(
            length(chars, min = 2, max = 15),
            inner(custom(shared::utils::validate_language))
        )]
        #[schema(min_length = 2, max_length = 15)]
        language: Option<compact_str::CompactString>,

        #[garde(length(chars, min = 96, max = 96))]
        #[schema(min_length = 96, max_length = 96)]
        registration_token: Option<String>,

        #[garde(skip)]
        captcha: Option<String>,
    }

    #[derive(ToSchema, Serialize)]
    struct Response {
        user: shared::models::user::ApiFullUser,
    }

    #[utoipa::path(post, path = "/", responses(
        (status = OK, body = inline(Response)),
        (status = BAD_REQUEST, body = ApiError),
    ), request_body = inline(Payload))]
    pub async fn route(
        state: GetState,
        ip: shared::GetIp,
        request_host: shared::GetRequestHost,
        headers: axum::http::HeaderMap,
        shared::Payload(data): shared::Payload<Payload>,
    ) -> ApiResponseResult {
        if let Err(errors) = shared::utils::validate_data(&data) {
            return ApiResponse::new_serialized(ApiError::new_strings_value(errors))
                .with_status(StatusCode::BAD_REQUEST)
                .ok();
        }

        let email_verification_available = state
            .mail
            .template_deliverable(&state, "registration_code")
            .await?;
        let settings = state.settings.get().await?;
        if !settings.app.registration_enabled {
            return ApiResponse::error("registration is disabled")
                .with_status(StatusCode::BAD_REQUEST)
                .ok();
        }
        if !settings.app.password_login_enabled {
            return ApiResponse::error("password login is disabled")
                .with_status(StatusCode::BAD_REQUEST)
                .ok();
        }
        let ratelimit = settings.ratelimits.auth_register;
        let language = match data.language {
            Some(language) if settings.user.allow_changing_language => language,
            _ => settings.app.language.clone(),
        };
        drop(settings);

        state
            .cache
            .ratelimit(
                "auth/register",
                ratelimit.hits,
                ratelimit.window_seconds,
                *ip,
            )
            .await?;

        if let Err(error) = state.captcha.verify(ip, data.captcha).await {
            return ApiResponse::error(&error)
                .with_status(StatusCode::BAD_REQUEST)
                .ok();
        }

        let initial_registration = User::count(&state.database).await == 0;
        if email_verification_available
            && !initial_registration
            && data.registration_token.is_none()
        {
            return ApiResponse::error("email verification is required")
                .with_status(StatusCode::BAD_REQUEST)
                .ok();
        }

        let registration_verification = match data.registration_token.as_deref() {
            Some(token) => {
                let uuid = RegistrationEmailVerification::registration_uuid(
                    &state.database,
                    &data.email,
                    token,
                )
                .await?;
                if uuid.is_none() {
                    return ApiResponse::error("invalid or expired registration token")
                        .with_status(StatusCode::BAD_REQUEST)
                        .ok();
                }
                uuid
            }
            None => None,
        };

        let mut user = match User::create_automatic_admin(
            &state.database,
            &data.username,
            &data.email,
            data.name_first.as_deref(),
            data.name_last.as_deref(),
            &data.password,
            &language,
        )
        .await
        {
            Ok(user_uuid) => User::by_uuid(&state.database, user_uuid).await?,
            Err(err) if err.is_unique_violation() => {
                return ApiResponse::error("user with username or email already exists")
                    .with_status(StatusCode::BAD_REQUEST)
                    .ok();
            }
            Err(err) => {
                tracing::error!("failed to create user: {:?}", err);

                return ApiResponse::error("failed to create user")
                    .with_status(StatusCode::INTERNAL_SERVER_ERROR)
                    .ok();
            }
        };

        if let Some(verification_uuid) = registration_verification {
            sqlx::query("UPDATE users SET email_verified = true WHERE users.uuid = $1")
                .bind(user.uuid)
                .execute(state.database.write())
                .await?;

            RegistrationEmailVerification::delete_by_uuid(&state.database, verification_uuid)
                .await?;
            User::invalidate_cached(&state.database, user.uuid).await;
            user.email_verified = true;
        } else if user.admin {
            sqlx::query!(
                "UPDATE users
                SET email_verified = true
                WHERE users.uuid = $1",
                user.uuid
            )
            .execute(state.database.write())
            .await?;

            User::invalidate_cached(&state.database, user.uuid).await;

            user.email_verified = true;
        } else if state
            .settings
            .get_as(|s| s.app.email_verification_required)
            .await?
        {
            match UserEmailVerification::create(&state.database, user.uuid, &user.email).await {
                Ok(token) => {
                    if let Err(err) = UserEmailVerification::send(
                        &state,
                        request_host.as_deref(),
                        &user,
                        &user.email,
                        &token,
                    )
                    .await
                    {
                        tracing::error!(
                            user = %user.uuid,
                            "failed to send email verification: {:#?}",
                            err
                        );
                    }
                }
                Err(err) => {
                    tracing::error!(
                        user = %user.uuid,
                        "failed to create email verification: {:#?}",
                        err
                    );
                }
            }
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
                reauthentication_level: Some(UserSessionReauthenticationLevel::Full),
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
        .nest("/verify-email", verify_email::router(state))
        .with_state(state.clone())
}
