use super::State;
use utoipa_axum::{router::OpenApiRouter, routes};

mod _admin_api_key_;

mod get {
    use axum::{extract::Query, http::StatusCode};
    use serde::Serialize;
    use shared::{
        ApiError, GetState,
        models::{
            IntoAdminApiObject, Pagination, PaginationParamsWithSearch, admin_api_key::AdminApiKey,
            user::GetPermissionManager,
        },
        response::{ApiResponse, ApiResponseResult},
    };
    use utoipa::ToSchema;

    #[derive(ToSchema, Serialize)]
    struct Response {
        #[schema(inline)]
        admin_api_keys: Pagination<shared::models::admin_api_key::AdminApiAdminApiKey>,
    }

    #[utoipa::path(get, path = "/", responses(
        (status = OK, body = inline(Response)),
    ), params(
        (
            "page" = i64, Query,
            description = "The page number",
            example = "1",
        ),
        (
            "per_page" = i64, Query,
            description = "The number of items per page",
            example = "10",
        ),
        (
            "search" = Option<String>, Query,
            description = "Search term for items",
        ),
    ))]
    pub async fn route(
        state: GetState,
        permissions: GetPermissionManager,
        Query(params): Query<PaginationParamsWithSearch>,
    ) -> ApiResponseResult {
        if let Err(errors) = shared::utils::validate_data(&params) {
            return ApiResponse::new_serialized(ApiError::new_strings_value(errors))
                .with_status(StatusCode::BAD_REQUEST)
                .ok();
        }

        permissions.has_admin_permission("admin-api-keys.read")?;

        let admin_api_keys = AdminApiKey::all_with_pagination(
            &state.database,
            params.page,
            params.per_page,
            params.search.as_deref(),
        )
        .await?;

        let storage_url_retriever = state.storage.retrieve_urls().await?;

        ApiResponse::new_serialized(Response {
            admin_api_keys: admin_api_keys
                .try_async_map(|admin_api_key| {
                    admin_api_key.into_admin_api_object(&state, &storage_url_retriever)
                })
                .await?,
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
            CreatableModel, IntoAdminApiObject,
            admin_activity::GetAdminActivityLogger,
            admin_api_key::{AdminApiKey, CreateAdminApiKeyOptions},
            user::{GetPermissionManager, GetUser},
        },
        response::{ApiResponse, ApiResponseResult},
    };
    use utoipa::ToSchema;

    #[inline]
    fn default_true() -> bool {
        true
    }

    #[derive(ToSchema, Validate, Deserialize)]
    pub struct Payload {
        #[garde(length(chars, min = 3, max = 31))]
        #[schema(min_length = 3, max_length = 31)]
        name: compact_str::CompactString,
        #[garde(skip)]
        #[schema(value_type = Vec<String>)]
        allowed_ips: Vec<sqlx::types::ipnetwork::IpNetwork>,

        #[garde(skip)]
        #[serde(default = "default_true")]
        enabled: bool,

        #[garde(
            length(min = 1),
            custom(shared::permissions::validate_admin_permissions)
        )]
        #[schema(min_items = 1)]
        admin_permissions: Vec<compact_str::CompactString>,
        #[garde(custom(shared::permissions::validate_server_permissions))]
        server_permissions: Vec<compact_str::CompactString>,

        #[garde(skip)]
        #[serde(default)]
        unrestricted_admin: bool,

        #[garde(inner(custom(shared::utils::validate_time_in_future)))]
        expires: Option<chrono::DateTime<chrono::Utc>>,
    }

    #[derive(ToSchema, Serialize)]
    struct Response {
        admin_api_key: shared::models::admin_api_key::AdminApiAdminApiKey,
        key: String,
    }

    #[utoipa::path(post, path = "/", responses(
        (status = OK, body = inline(Response)),
        (status = BAD_REQUEST, body = ApiError),
        (status = FORBIDDEN, body = ApiError),
        (status = CONFLICT, body = ApiError),
    ), request_body = inline(Payload))]
    pub async fn route(
        state: GetState,
        permissions: GetPermissionManager,
        user: Option<GetUser>,
        activity_logger: GetAdminActivityLogger,
        shared::Payload(data): shared::Payload<Payload>,
    ) -> ApiResponseResult {
        permissions.has_admin_permission("admin-api-keys.create")?;
        permissions.can_manage_admin_api_keys()?;

        if !permissions.can_grant(&data.admin_permissions, &data.server_permissions) {
            return ApiResponse::error("permissions: more permissions than self")
                .with_status(StatusCode::FORBIDDEN)
                .ok();
        }

        if data.unrestricted_admin && !permissions.is_unrestricted_admin() {
            return ApiResponse::error(
                "only administrators can create an api key with unrestricted admin access",
            )
            .with_status(StatusCode::FORBIDDEN)
            .ok();
        }

        let options = CreateAdminApiKeyOptions {
            creator_uuid: user.map(|user| user.uuid),
            name: data.name,
            allowed_ips: data.allowed_ips,
            enabled: data.enabled,
            admin_permissions: data.admin_permissions,
            server_permissions: data.server_permissions,
            unrestricted_admin: data.unrestricted_admin,
            expires: data.expires,
        };
        let (key, admin_api_key) = match AdminApiKey::create(&state, options).await {
            Ok(result) => result,
            Err(err) if err.is_unique_violation() => {
                return ApiResponse::error("admin api key with name already exists")
                    .with_status(StatusCode::CONFLICT)
                    .ok();
            }
            Err(err) => return ApiResponse::from(err).ok(),
        };

        activity_logger
            .log(
                "admin-api-key:create",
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

        ApiResponse::new_serialized(Response {
            admin_api_key: admin_api_key
                .into_admin_api_object(&state, &state.storage.retrieve_urls().await?)
                .await?,
            key,
        })
        .ok()
    }
}

pub fn router(state: &State) -> OpenApiRouter<State> {
    OpenApiRouter::new()
        .routes(routes!(get::route))
        .routes(routes!(post::route))
        .nest("/{admin_api_key}", _admin_api_key_::router(state))
        .with_state(state.clone())
}
