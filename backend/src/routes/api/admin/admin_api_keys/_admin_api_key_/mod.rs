use super::State;
use axum::{
    extract::{Path, Request},
    http::StatusCode,
    middleware::Next,
    response::{IntoResponse, Response},
};
use shared::{
    GetState,
    models::{ByUuid, admin_api_key::AdminApiKey, user::GetPermissionManager},
    response::ApiResponse,
};
use utoipa_axum::{router::OpenApiRouter, routes};

mod recreate;

pub type GetAdminApiKey = shared::extract::ConsumingExtension<AdminApiKey>;

pub async fn auth(
    state: GetState,
    permissions: GetPermissionManager,
    Path(admin_api_key): Path<Vec<String>>,
    mut req: Request,
    next: Next,
) -> Result<Response, StatusCode> {
    let admin_api_key = match admin_api_key.first().map(|s| s.parse::<uuid::Uuid>()) {
        Some(Ok(id)) => id,
        _ => {
            return Ok(ApiResponse::error("invalid admin api key uuid")
                .with_status(StatusCode::BAD_REQUEST)
                .into_response());
        }
    };

    if let Err(err) = permissions.has_admin_permission("admin-api-keys.read") {
        return Ok(err.into_response());
    }

    let admin_api_key = AdminApiKey::by_uuid_optional(&state.database, admin_api_key).await;
    let admin_api_key = match admin_api_key {
        Ok(Some(admin_api_key)) => admin_api_key,
        Ok(None) => {
            return Ok(ApiResponse::error("admin api key not found")
                .with_status(StatusCode::NOT_FOUND)
                .into_response());
        }
        Err(err) => return Ok(ApiResponse::from(err).into_response()),
    };

    req.extensions_mut().insert(admin_api_key);

    Ok(next.run(req).await)
}

mod get {
    use crate::routes::api::admin::admin_api_keys::_admin_api_key_::GetAdminApiKey;
    use serde::Serialize;
    use shared::{
        ApiError, GetState,
        models::{IntoAdminApiObject, user::GetPermissionManager},
        response::{ApiResponse, ApiResponseResult},
    };
    use utoipa::ToSchema;

    #[derive(ToSchema, Serialize)]
    struct Response {
        admin_api_key: shared::models::admin_api_key::AdminApiAdminApiKey,
    }

    #[utoipa::path(get, path = "/", responses(
        (status = OK, body = inline(Response)),
        (status = NOT_FOUND, body = ApiError),
    ), params(
        (
            "admin_api_key" = uuid::Uuid,
            description = "The admin API key ID",
            example = "123e4567-e89b-12d3-a456-426614174000",
        ),
    ))]
    pub async fn route(
        state: GetState,
        permissions: GetPermissionManager,
        admin_api_key: GetAdminApiKey,
    ) -> ApiResponseResult {
        permissions.has_admin_permission("admin-api-keys.read")?;

        ApiResponse::new_serialized(Response {
            admin_api_key: admin_api_key
                .0
                .into_admin_api_object(&state, &state.storage.retrieve_urls().await?)
                .await?,
        })
        .ok()
    }
}

mod delete {
    use crate::routes::api::admin::admin_api_keys::_admin_api_key_::GetAdminApiKey;
    use serde::Serialize;
    use shared::{
        ApiError, GetState,
        models::{
            DeletableModel, admin_activity::GetAdminActivityLogger, user::GetPermissionManager,
        },
        response::{ApiResponse, ApiResponseResult},
    };
    use utoipa::ToSchema;

    #[derive(ToSchema, Serialize)]
    struct Response {}

    #[utoipa::path(delete, path = "/", responses(
        (status = OK, body = inline(Response)),
        (status = FORBIDDEN, body = ApiError),
        (status = NOT_FOUND, body = ApiError),
    ), params(
        (
            "admin_api_key" = uuid::Uuid,
            description = "The admin API key ID",
            example = "123e4567-e89b-12d3-a456-426614174000",
        ),
    ))]
    pub async fn route(
        state: GetState,
        permissions: GetPermissionManager,
        admin_api_key: GetAdminApiKey,
        activity_logger: GetAdminActivityLogger,
    ) -> ApiResponseResult {
        permissions.has_admin_permission("admin-api-keys.delete")?;
        admin_api_key.can_manage(&permissions)?;

        admin_api_key.delete(&state, ()).await?;

        activity_logger
            .log(
                "admin-api-key:delete",
                serde_json::json!({
                    "uuid": admin_api_key.uuid,
                    "identifier": admin_api_key.key_start,
                    "name": admin_api_key.name,
                }),
            )
            .await;

        ApiResponse::new_serialized(Response {}).ok()
    }
}

mod patch {
    use crate::routes::api::admin::admin_api_keys::_admin_api_key_::GetAdminApiKey;
    use axum::http::StatusCode;
    use serde::Serialize;
    use shared::{
        ApiError, GetState,
        models::{
            UpdatableModel, admin_activity::GetAdminActivityLogger,
            admin_api_key::UpdateAdminApiKeyOptions, user::GetPermissionManager,
        },
        response::{ApiResponse, ApiResponseResult},
    };
    use utoipa::ToSchema;

    #[derive(ToSchema, Serialize)]
    struct Response {}

    #[utoipa::path(patch, path = "/", responses(
        (status = OK, body = inline(Response)),
        (status = BAD_REQUEST, body = ApiError),
        (status = FORBIDDEN, body = ApiError),
        (status = NOT_FOUND, body = ApiError),
        (status = CONFLICT, body = ApiError),
    ), params(
        (
            "admin_api_key" = uuid::Uuid,
            description = "The admin API key ID",
            example = "123e4567-e89b-12d3-a456-426614174000",
        ),
    ), request_body = inline(UpdateAdminApiKeyOptions))]
    pub async fn route(
        state: GetState,
        permissions: GetPermissionManager,
        mut admin_api_key: GetAdminApiKey,
        activity_logger: GetAdminActivityLogger,
        shared::Payload(data): shared::Payload<UpdateAdminApiKeyOptions>,
    ) -> ApiResponseResult {
        permissions.has_admin_permission("admin-api-keys.update")?;
        admin_api_key.can_manage(&permissions)?;

        if !permissions.can_grant(
            data.admin_permissions.as_deref().unwrap_or_default(),
            data.server_permissions.as_deref().unwrap_or_default(),
        ) {
            return ApiResponse::error("permissions: more permissions than self")
                .with_status(StatusCode::FORBIDDEN)
                .ok();
        }

        if data.unrestricted_admin == Some(true) && !permissions.is_unrestricted_admin() {
            return ApiResponse::error(
                "only administrators can grant an api key unrestricted admin access",
            )
            .with_status(StatusCode::FORBIDDEN)
            .ok();
        }

        match admin_api_key.update(&state, data).await {
            Ok(_) => {}
            Err(err) if err.is_unique_violation() => {
                return ApiResponse::error("admin api key with name already exists")
                    .with_status(StatusCode::CONFLICT)
                    .ok();
            }
            Err(err) => return ApiResponse::from(err).ok(),
        }

        activity_logger
            .log(
                "admin-api-key:update",
                serde_json::json!({
                    "uuid": admin_api_key.uuid,
                    "identifier": admin_api_key.key_start,
                    "name": admin_api_key.name,
                    "allowed_ips": admin_api_key.allowed_ips,
                    "enabled": admin_api_key.enabled,
                    "admin_permissions": admin_api_key.admin_permissions,
                    "server_permissions": admin_api_key.server_permissions,
                    "unrestricted_admin": admin_api_key.unrestricted_admin,
                    "expires": admin_api_key.expires,
                }),
            )
            .await;

        ApiResponse::new_serialized(Response {}).ok()
    }
}

pub fn router(state: &State) -> OpenApiRouter<State> {
    OpenApiRouter::new()
        .routes(routes!(get::route))
        .routes(routes!(delete::route))
        .routes(routes!(patch::route))
        .nest("/recreate", recreate::router(state))
        .route_layer(axum::middleware::from_fn_with_state(state.clone(), auth))
        .with_state(state.clone())
}
