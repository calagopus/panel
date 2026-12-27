use super::State;
use axum::http::StatusCode;
use garde::Validate;
use serde::{Deserialize, Serialize};
use shared::{
    ApiError, GetState,
    mail::MailRecipient,
    models::registration_email_verification::RegistrationEmailVerification,
    response::{ApiResponse, ApiResponseResult},
};
use utoipa::ToSchema;
use utoipa_axum::{router::OpenApiRouter, routes};

#[derive(ToSchema, Validate, Deserialize)]
pub struct Payload {
    #[garde(
        email,
        length(max = 255),
        custom(shared::utils::validate_not_internal_email)
    )]
    #[schema(format = "email", max_length = 255)]
    email: String,

    #[garde(
        length(chars, min = 2, max = 15),
        inner(custom(shared::utils::validate_language))
    )]
    #[schema(min_length = 2, max_length = 15)]
    language: Option<compact_str::CompactString>,

    #[garde(skip)]
    captcha: Option<String>,
}

#[derive(ToSchema, Serialize)]
struct Response {}

#[utoipa::path(post, path = "/", responses(
    (status = OK, body = inline(Response)),
    (status = BAD_REQUEST, body = ApiError),
    (status = TOO_MANY_REQUESTS, body = ApiError),
), request_body = inline(Payload))]
pub async fn route(
    state: GetState,
    ip: shared::GetIp,
    shared::Payload(data): shared::Payload<Payload>,
) -> ApiResponseResult {
    if let Err(errors) = shared::utils::validate_data(&data) {
        return ApiResponse::new_serialized(ApiError::new_strings_value(errors))
            .with_status(StatusCode::BAD_REQUEST)
            .ok();
    }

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
            "auth/register/email",
            ratelimit.hits,
            ratelimit.window_seconds,
            *ip,
        )
        .await?;
    state
        .cache
        .ratelimit(
            "auth/register/email:address",
            ratelimit.hits,
            ratelimit.window_seconds,
            &data.email.to_lowercase(),
        )
        .await?;

    if !state
        .mail
        .template_deliverable(&state, "registration_code")
        .await?
    {
        return ApiResponse::error("registration email verification is not available")
            .with_status(StatusCode::BAD_REQUEST)
            .ok();
    }

    if let Err(error) = state.captcha.verify(ip, data.captcha).await {
        return ApiResponse::error(&error)
            .with_status(StatusCode::BAD_REQUEST)
            .ok();
    }

    // Use the same code-request lifecycle for existing and new addresses. In particular, do not
    // return early here: that would reveal account existence through the resend cooldown and mail
    // delivery timing. Final registration still rejects a duplicate user email.

    let (verification_uuid, code) =
        match RegistrationEmailVerification::create(&state.database, &data.email).await? {
            Some(verification) => verification,
            None => {
                return ApiResponse::error("a code was already sent recently")
                    .with_status(StatusCode::TOO_MANY_REQUESTS)
                    .ok();
            }
        };

    if let Err(err) = state
        .mail
        .send_template_foreground(
            &state,
            "registration_code",
            MailRecipient::new(data.email.as_str(), language),
            minijinja::context! {
                email => minijinja::value::Serde(&data.email),
                code => minijinja::value::Serde(&code),
            },
        )
        .await
    {
        if let Err(cleanup_error) =
            RegistrationEmailVerification::delete_by_uuid(&state.database, verification_uuid).await
        {
            tracing::error!(
                "failed to clean up registration email verification: {:#?}",
                cleanup_error
            );
        }
        tracing::error!("failed to send registration code email: {:#?}", err);

        return ApiResponse::error("failed to send the registration code")
            .with_status(StatusCode::INTERNAL_SERVER_ERROR)
            .ok();
    }

    ApiResponse::new_serialized(Response {}).ok()
}

pub fn router(state: &State) -> OpenApiRouter<State> {
    OpenApiRouter::new()
        .routes(routes!(route))
        .with_state(state.clone())
}
