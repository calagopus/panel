use super::State;
use utoipa_axum::{router::OpenApiRouter, routes};

mod _subuser_;
mod team;

mod get {
    use axum::{extract::Query, http::StatusCode};
    use serde::Serialize;
    use shared::{
        ApiError, GetState,
        models::{
            IntoApiObject, Pagination, PaginationParamsWithSearch, server::GetServer,
            server_subuser::ServerSubuser, user::GetPermissionManager,
        },
        response::{ApiResponse, ApiResponseResult},
    };
    use utoipa::ToSchema;

    #[derive(ToSchema, Serialize)]
    struct Response {
        #[schema(inline)]
        subusers: Pagination<shared::models::server_subuser::ApiServerSubuser>,
    }

    #[utoipa::path(get, path = "/", responses(
        (status = OK, body = inline(Response)),
        (status = UNAUTHORIZED, body = ApiError),
    ), params(
        (
            "server" = uuid::Uuid,
            description = "The server ID",
            example = "123e4567-e89b-12d3-a456-426614174000",
        ),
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
        server: GetServer,
        Query(params): Query<PaginationParamsWithSearch>,
    ) -> ApiResponseResult {
        if let Err(errors) = shared::utils::validate_data(&params) {
            return ApiResponse::new_serialized(ApiError::new_strings_value(errors))
                .with_status(StatusCode::BAD_REQUEST)
                .ok();
        }

        permissions.has_server_permission("subusers.read")?;

        let subusers = ServerSubuser::by_server_uuid_with_pagination(
            &state.database,
            server.uuid,
            params.page,
            params.per_page,
            params.search.as_deref(),
        )
        .await?;

        let storage_url_retriever = state.storage.retrieve_urls().await?;

        ApiResponse::new_serialized(Response {
            subusers: subusers
                .try_async_map(|subuser| subuser.into_api_object(&state, &storage_url_retriever))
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
            CreatableModel, IntoApiObject,
            server::{GetServer, GetServerActivityLogger},
            server_subuser::ServerSubuser,
            user::{GetPermissionManager, GetUser},
        },
        response::{ApiResponse, ApiResponseResult},
    };
    use utoipa::ToSchema;

    #[derive(ToSchema, Validate, Deserialize)]
    pub struct Payload {
        #[garde(email, custom(shared::utils::validate_not_internal_email))]
        #[schema(format = "email")]
        email: compact_str::CompactString,
        #[garde(custom(shared::permissions::validate_server_permissions))]
        permissions: Vec<compact_str::CompactString>,
        #[garde(
            length(max = 1024),
            inner(length(chars, min = 1, max = 255)),
            custom(shared::utils::validate_ignored_files)
        )]
        #[schema(max_items = 1024, min_length = 1, max_length = 255)]
        ignored_files: Vec<compact_str::CompactString>,

        #[garde(skip)]
        captcha: Option<String>,
    }

    #[derive(ToSchema, Serialize)]
    struct Response {
        subuser: shared::models::server_subuser::ApiServerSubuser,
    }

    #[utoipa::path(post, path = "/", responses(
        (status = OK, body = inline(Response)),
        (status = BAD_REQUEST, body = ApiError),
        (status = UNAUTHORIZED, body = ApiError),
        (status = NOT_FOUND, body = ApiError),
        (status = CONFLICT, body = ApiError),
        (status = EXPECTATION_FAILED, body = ApiError),
    ), params(
        (
            "server" = uuid::Uuid,
            description = "The server ID",
            example = "123e4567-e89b-12d3-a456-426614174000",
        ),
    ), request_body = inline(Payload))]
    pub async fn route(
        state: GetState,
        permissions: GetPermissionManager,
        user: GetUser,
        ip: shared::GetIp,
        server: GetServer,
        activity_logger: GetServerActivityLogger,
        shared::Payload(data): shared::Payload<Payload>,
    ) -> ApiResponseResult {
        if let Err(errors) = shared::utils::validate_data(&data) {
            return ApiResponse::new_serialized(ApiError::new_strings_value(errors))
                .with_status(StatusCode::BAD_REQUEST)
                .ok();
        }

        if permissions
            .missing_server_permission(&data.permissions)
            .is_some()
        {
            return ApiResponse::error("permissions: more permissions than self")
                .with_status(StatusCode::BAD_REQUEST)
                .ok();
        }

        if let Some(subuser_ignored_files) = &server.subuser_ignored_files
            && !data.ignored_files.ends_with(subuser_ignored_files)
        {
            return ApiResponse::error("ignored_files: less restrictive than self")
                .with_status(StatusCode::BAD_REQUEST)
                .ok();
        }

        permissions.has_server_permission("subusers.create")?;

        let ratelimit = state
            .settings
            .get_as(|s| s.ratelimits.client_servers_subusers_create)
            .await?;
        state
            .cache
            .ratelimit(
                "client/servers/subusers/create",
                ratelimit.hits,
                ratelimit.window_seconds,
                ip.to_string(),
            )
            .await?;
        state
            .cache
            .ratelimit(
                "client/servers/subusers/create:user",
                ratelimit.hits,
                ratelimit.window_seconds,
                user.uuid.to_string(),
            )
            .await?;

        if let Err(error) = state.captcha.verify(ip, data.captcha).await {
            return ApiResponse::error(&error)
                .with_status(StatusCode::BAD_REQUEST)
                .ok();
        }

        let subusers_lock = state
            .cache
            .lock(
                format!("servers::{}::subusers", server.uuid),
                Some(30),
                Some(5000),
            )
            .await?;

        let subusers = ServerSubuser::count_by_server_uuid(&state.database, server.uuid).await?;
        if subusers >= state.settings.get().await?.server.max_subuser_count as i64 {
            return ApiResponse::error("maximum number of subusers reached")
                .with_status(StatusCode::EXPECTATION_FAILED)
                .ok();
        }

        let options = shared::models::server_subuser::CreateServerSubuserOptions {
            server: &server,
            email: data.email,
            permissions: data.permissions,
            ignored_files: data.ignored_files,
        };
        let subuser = match ServerSubuser::create(&state, options).await {
            Ok(subuser) => subuser,
            Err(shared::database::DatabaseError::Sqlx(sqlx::Error::InvalidArgument(err))) => {
                return ApiResponse::error(&err)
                    .with_status(StatusCode::BAD_REQUEST)
                    .ok();
            }
            Err(err) if err.is_unique_violation() => {
                return ApiResponse::error("subuser with email already exists")
                    .with_status(StatusCode::CONFLICT)
                    .ok();
            }
            Err(err) => return ApiResponse::from(err).ok(),
        };

        drop(subusers_lock);

        activity_logger
            .log(
                "server:subuser.create",
                serde_json::json!({
                    "username": subuser.user.username,
                    "email": subuser.user.email,
                    "permissions": subuser.permissions,
                }),
            )
            .await;

        ApiResponse::new_serialized(Response {
            subuser: subuser
                .into_api_object(&state, &state.storage.retrieve_urls().await?)
                .await?,
        })
        .ok()
    }
}

pub fn router(state: &State) -> OpenApiRouter<State> {
    OpenApiRouter::new()
        .routes(routes!(get::route))
        .routes(routes!(post::route))
        .nest("/team", team::router(state))
        .nest("/{subuser}", _subuser_::router(state))
        .with_state(state.clone())
}
