use super::State;
use utoipa_axum::{router::OpenApiRouter, routes};

mod activity;
mod api_keys;
mod avatar;
mod command_snippets;
mod email;
mod logout;
mod oauth_links;
mod password;
mod password_login;
mod security_keys;
mod sessions;
mod settings;
mod ssh_keys;
mod two_factor;

mod get {
    use serde::Serialize;
    use shared::{
        GetState,
        models::user::GetUser,
        response::{ApiResponse, ApiResponseResult},
    };
    use utoipa::ToSchema;

    #[derive(ToSchema, Serialize)]
    struct Response {
        user: shared::models::user::ApiFullUser,
    }

    #[utoipa::path(get, path = "/", responses(
        (status = OK, body = inline(Response)),
    ))]
    pub async fn route(state: GetState, user: GetUser) -> ApiResponseResult {
        ApiResponse::new_serialized(Response {
            user: user
                .0
                .into_api_full_object(&state, &state.storage.retrieve_urls().await?)
                .await?,
        })
        .ok()
    }
}

mod patch {
    use axum::http::StatusCode;
    use garde::Validate;
    use serde::{Deserialize, Serialize};
    use shared::{
        ApiError, GetState,
        models::{
            UpdatableModel,
            user::{GetPermissionManager, GetUser, UpdateUserOptions},
            user_activity::GetUserActivityLogger,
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
        username: Option<compact_str::CompactString>,
        #[garde(length(chars, min = 1, max = 255))]
        #[schema(min_length = 1, max_length = 255)]
        #[serde(
            default,
            skip_serializing_if = "Option::is_none",
            with = "::serde_with::rust::double_option"
        )]
        name_first: Option<Option<compact_str::CompactString>>,
        #[garde(length(chars, min = 1, max = 255))]
        #[schema(min_length = 1, max_length = 255)]
        #[serde(
            default,
            skip_serializing_if = "Option::is_none",
            with = "::serde_with::rust::double_option"
        )]
        name_last: Option<Option<compact_str::CompactString>>,

        #[garde(
            length(chars, min = 2, max = 15),
            inner(custom(shared::utils::validate_language))
        )]
        #[schema(min_length = 2, max_length = 15)]
        language: Option<compact_str::CompactString>,
    }

    #[derive(ToSchema, Serialize)]
    struct Response {}

    #[utoipa::path(patch, path = "/", responses(
        (status = OK, body = inline(Response)),
    ), request_body = inline(Payload))]
    pub async fn route(
        state: GetState,
        permissions: GetPermissionManager,
        mut user: GetUser,
        activity_logger: GetUserActivityLogger,
        shared::Payload(mut data): shared::Payload<Payload>,
    ) -> ApiResponseResult {
        if let Err(errors) = shared::utils::validate_data(&data) {
            return ApiResponse::new_serialized(ApiError::new_strings_value(errors))
                .with_status(StatusCode::BAD_REQUEST)
                .ok();
        }

        permissions.has_user_permission("account.infos")?;

        if user.frozen {
            return ApiResponse::error("account is frozen")
                .with_status(StatusCode::CONFLICT)
                .ok();
        }
        if user.suspended {
            return ApiResponse::error("account is suspended")
                .with_status(StatusCode::CONFLICT)
                .ok();
        }

        if !state.settings.get().await?.user.allow_changing_language {
            data.language = None;
        }

        user.update(
            &state,
            UpdateUserOptions {
                username: data.username,
                name_first: data.name_first,
                name_last: data.name_last,
                language: data.language,
                ..Default::default()
            },
        )
        .await?;

        activity_logger
            .log(
                "account:update",
                serde_json::json!({
                    "username": user.username,
                    "name_first": user.name_first,
                    "name_last": user.name_last,
                    "language": user.language,
                }),
            )
            .await;

        ApiResponse::new_serialized(Response {}).ok()
    }
}

mod delete {
    use axum::http::StatusCode;
    use axum_extra::extract::cookie::{Cookie, SameSite};
    use garde::Validate;
    use serde::{Deserialize, Serialize};
    use shared::{
        ApiError, GetState,
        models::{
            CreatableModel, DeletableModel,
            admin_activity::{AdminActivity, CreateAdminActivityOptions},
            server::Server,
            user::{GetPermissionManager, GetUser},
        },
        response::{ApiResponse, ApiResponseResult},
    };
    use utoipa::ToSchema;

    #[derive(ToSchema, Validate, Deserialize)]
    pub struct Payload {
        #[garde(length(max = 512))]
        #[schema(max_length = 512)]
        password: compact_str::CompactString,
    }

    #[derive(ToSchema, Serialize)]
    struct Response {}

    #[utoipa::path(delete, path = "/", responses(
        (status = OK, body = inline(Response)),
        (status = BAD_REQUEST, body = ApiError),
        (status = FORBIDDEN, body = ApiError),
        (status = CONFLICT, body = ApiError),
    ), request_body = inline(Payload))]
    pub async fn route(
        state: GetState,
        permissions: GetPermissionManager,
        user: GetUser,
        ip: shared::GetIp,
        request_host: shared::GetRequestHost,
        shared::Payload(data): shared::Payload<Payload>,
    ) -> ApiResponseResult {
        if let Err(errors) = shared::utils::validate_data(&data) {
            return ApiResponse::new_serialized(ApiError::new_strings_value(errors))
                .with_status(StatusCode::BAD_REQUEST)
                .ok();
        }

        if !permissions.scope().is_session() {
            return ApiResponse::error("accounts can only be deleted from a session")
                .with_status(StatusCode::FORBIDDEN)
                .ok();
        }
        permissions.deny_while_impersonating()?;

        if !state
            .settings
            .get_as(|s| s.user.allow_deleting_account)
            .await?
        {
            return ApiResponse::error("deleting accounts is not allowed")
                .with_status(StatusCode::FORBIDDEN)
                .ok();
        }

        if user.suspended {
            return ApiResponse::error("account is suspended")
                .with_status(StatusCode::FORBIDDEN)
                .ok();
        }
        if user.frozen {
            return ApiResponse::error("account is frozen")
                .with_status(StatusCode::CONFLICT)
                .ok();
        }
        if user.admin {
            return ApiResponse::error("admin accounts cannot be deleted")
                .with_status(StatusCode::CONFLICT)
                .ok();
        }

        if Server::count_by_user_uuid(&state.database, user.uuid).await? > 0 {
            return ApiResponse::error("account still owns servers")
                .with_status(StatusCode::CONFLICT)
                .ok();
        }

        if !user
            .validate_password(&state.database, &data.password)
            .await?
        {
            return ApiResponse::error("invalid password")
                .with_status(StatusCode::FORBIDDEN)
                .ok();
        }

        user.delete(&state, ()).await?;

        if let Err(err) = AdminActivity::create(
            &state,
            CreateAdminActivityOptions {
                user_uuid: None,
                impersonator_uuid: None,
                api_key_uuid: None,
                admin_api_key_uuid: None,
                event: "account:delete".into(),
                ip: Some(ip.0.into()),
                data: serde_json::json!({
                    "uuid": user.uuid,
                    "username": user.username,
                    "email": user.email,
                    "name_first": user.name_first,
                    "name_last": user.name_last,
                }),
                created: None,
            },
        )
        .await
        {
            tracing::warn!(
                user = %user.uuid,
                "failed to log account deletion: {:#?}",
                err
            );
        }

        state
            .mail
            .send_template(
                &state,
                "account_deleted",
                &*user,
                minijinja::context! {
                    user => minijinja::value::Serde(&*user),
                },
            )
            .await;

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
        .routes(routes!(get::route))
        .routes(routes!(patch::route))
        .routes(routes!(delete::route))
        .nest("/logout", logout::router(state))
        .nest("/avatar", avatar::router(state))
        .nest("/email", email::router(state))
        .nest("/password", password::router(state))
        .nest("/password-login", password_login::router(state))
        .nest("/two-factor", two_factor::router(state))
        .nest("/security-keys", security_keys::router(state))
        .nest("/oauth-links", oauth_links::router(state))
        .nest("/command-snippets", command_snippets::router(state))
        .nest("/api-keys", api_keys::router(state))
        .nest("/ssh-keys", ssh_keys::router(state))
        .nest("/sessions", sessions::router(state))
        .nest("/settings", settings::router(state))
        .nest("/activity", activity::router(state))
        .with_state(state.clone())
}
