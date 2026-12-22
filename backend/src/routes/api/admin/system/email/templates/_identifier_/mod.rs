use super::State;
use utoipa_axum::{router::OpenApiRouter, routes};

mod preview;
mod variables;

mod get {
    use axum::{extract::Path, http::StatusCode};
    use serde::Serialize;
    use shared::{
        ApiError, GetState,
        models::user::GetPermissionManager,
        response::{ApiResponse, ApiResponseResult},
    };
    use std::borrow::Cow;
    use utoipa::ToSchema;

    #[derive(ToSchema, Serialize)]
    struct ResponseTemplate<'a> {
        available_variables: &'a [&'static str],
        carries_credentials: bool,
        default_enabled: bool,
        enabled: bool,
        default_subject: &'static str,
        subject: Option<String>,
        default_content: &'static str,
        content: Option<String>,
        previewable: bool,
    }

    #[derive(ToSchema, Serialize)]
    struct Response<'a> {
        #[schema(inline)]
        email_template: ResponseTemplate<'a>,
    }

    #[utoipa::path(get, path = "/", responses(
        (status = OK, body = inline(Response)),
        (status = NOT_FOUND, body = ApiError),
    ), params(
        (
            "identifier" = String,
            description = "The email template identifier",
            example = "password_reset",
        ),
    ))]
    pub async fn route(
        state: GetState,
        permissions: GetPermissionManager,
        Path(identifier): Path<String>,
    ) -> ApiResponseResult {
        permissions.has_admin_permission("email-templates.read")?;

        let Ok(template) = state.mail.templates.get_template(&identifier) else {
            return ApiResponse::error("email template not found")
                .with_status(StatusCode::NOT_FOUND)
                .ok();
        };
        let fetched_template = template.get(&state).await?;

        ApiResponse::new_serialized(Response {
            email_template: ResponseTemplate {
                available_variables: &template.available_variables,
                carries_credentials: template.carries_credentials(),
                default_enabled: template.default_enabled,
                enabled: fetched_template.enabled,
                default_subject: template.default_subject,
                subject: match fetched_template.subject {
                    Cow::Owned(subject) => Some(subject),
                    Cow::Borrowed(_) => None,
                },
                default_content: template.default_content,
                content: match fetched_template.content {
                    Cow::Owned(content) => Some(content),
                    Cow::Borrowed(_) => None,
                },
                previewable: state
                    .mail
                    .templates
                    .get_preview_context(&identifier)
                    .is_some(),
            },
        })
        .ok()
    }
}

mod put {
    use axum::{extract::Path, http::StatusCode};
    use serde::Serialize;
    use shared::{
        ApiError, GetState,
        extensions::email_templates::UpdateEmailTemplate,
        models::{admin_activity::GetAdminActivityLogger, user::GetPermissionManager},
        response::{ApiResponse, ApiResponseResult},
    };
    use utoipa::ToSchema;

    #[derive(ToSchema, Serialize)]
    struct Response {}

    #[utoipa::path(put, path = "/", responses(
        (status = OK, body = inline(Response)),
        (status = BAD_REQUEST, body = ApiError),
        (status = NOT_FOUND, body = ApiError),
    ), params(
        (
            "identifier" = String,
            description = "The email template identifier",
            example = "password_reset",
        ),
    ), request_body = inline(UpdateEmailTemplate))]
    pub async fn route(
        state: GetState,
        permissions: GetPermissionManager,
        activity_logger: GetAdminActivityLogger,
        Path(identifier): Path<String>,
        shared::Payload(data): shared::Payload<UpdateEmailTemplate>,
    ) -> ApiResponseResult {
        if let Err(errors) = shared::utils::validate_data(&data) {
            return ApiResponse::new_serialized(ApiError::new_strings_value(errors))
                .with_status(StatusCode::BAD_REQUEST)
                .ok();
        }

        permissions.has_admin_permission("settings.read")?;
        permissions.has_admin_permission("email-templates.update")?;

        let Ok(template) = state.mail.templates.get_template(&identifier) else {
            return ApiResponse::error("email template not found")
                .with_status(StatusCode::NOT_FOUND)
                .ok();
        };

        if template.carries_credentials() && !permissions.is_unrestricted_admin() {
            return ApiResponse::error(
                "only administrators can change email templates that contain sign-in links or codes",
            )
            .with_status(StatusCode::FORBIDDEN)
            .ok();
        }

        template.update(&state, data).await?;

        activity_logger
            .log(
                "email:templates.update",
                serde_json::json!({
                    "identifier": identifier,
                }),
            )
            .await;

        ApiResponse::new_serialized(Response {}).ok()
    }
}

pub fn router(state: &State) -> OpenApiRouter<State> {
    OpenApiRouter::new()
        .routes(routes!(get::route))
        .routes(routes!(put::route))
        .nest("/preview", preview::router(state))
        .nest("/variables", variables::router(state))
        .with_state(state.clone())
}
