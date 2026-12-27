use super::State;
use axum::http::StatusCode;
use garde::Validate;
use serde::{Deserialize, Serialize};
use shared::{
    ApiError, GetState,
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

    #[garde(length(chars, min = 6, max = 6), pattern("^[0-9]{6}$"))]
    #[schema(min_length = 6, max_length = 6, pattern = "^[0-9]{6}$")]
    code: String,
}

#[derive(ToSchema, Serialize)]
struct Response {
    registration_token: String,
}

#[utoipa::path(post, path = "/", responses(
    (status = OK, body = inline(Response)),
    (status = BAD_REQUEST, body = ApiError),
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

    if !state
        .settings
        .get_as(|settings| settings.app.registration_enabled)
        .await?
    {
        return ApiResponse::error("registration is disabled")
            .with_status(StatusCode::BAD_REQUEST)
            .ok();
    }

    let ratelimit = state
        .settings
        .get_as(|settings| settings.ratelimits.auth_email_verification)
        .await?;
    state
        .cache
        .ratelimit(
            "auth/register/verify-email",
            ratelimit.hits,
            ratelimit.window_seconds,
            *ip,
        )
        .await?;
    state
        .cache
        .ratelimit(
            "auth/register/verify-email:address",
            ratelimit.hits,
            ratelimit.window_seconds,
            &data.email.to_lowercase(),
        )
        .await?;

    let registration_token =
        match RegistrationEmailVerification::verify_code(&state.database, &data.email, &data.code)
            .await?
        {
            Some(token) => token,
            None => {
                return ApiResponse::error("invalid or expired code")
                    .with_status(StatusCode::BAD_REQUEST)
                    .ok();
            }
        };

    ApiResponse::new_serialized(Response { registration_token }).ok()
}

pub fn router(state: &State) -> OpenApiRouter<State> {
    OpenApiRouter::new()
        .routes(routes!(route))
        .with_state(state.clone())
}
