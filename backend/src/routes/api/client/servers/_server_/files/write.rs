use super::State;
use utoipa_axum::{router::OpenApiRouter, routes};

mod post {
    use axum::{extract::Query, http::StatusCode};
    use futures_util::TryStreamExt;
    use serde::{Deserialize, Serialize};
    use shared::{
        ApiError, GetState,
        models::{
            server::{GetServer, GetServerActivityLogger},
            user::{GetPermissionManager, GetUser},
        },
        response::{ApiResponse, ApiResponseResult},
    };
    use utoipa::ToSchema;

    #[derive(ToSchema, Deserialize)]
    pub struct Params {
        file: compact_str::CompactString,
    }

    #[derive(ToSchema, Serialize)]
    struct Response {}

    #[utoipa::path(post, path = "/", responses(
        (status = OK, body = inline(Response)),
        (status = UNAUTHORIZED, body = ApiError),
        (status = NOT_FOUND, body = ApiError),
        (status = EXPECTATION_FAILED, body = ApiError),
    ), params(
        (
            "server" = uuid::Uuid,
            description = "The server ID",
            example = "123e4567-e89b-12d3-a456-426614174000",
        ),
        (
            "file" = String, Query,
            description = "The file to write contents to",
            example = "/path/to/file.txt",
        ),
    ), request_body = String)]
    pub async fn route(
        state: GetState,
        permissions: GetPermissionManager,
        user: GetUser,
        mut server: GetServer,
        activity_logger: GetServerActivityLogger,
        Query(params): Query<Params>,
        body: axum::body::Body,
    ) -> ApiResponseResult {
        permissions.has_server_permission("files.create")?;

        if server.is_ignored(&params.file, false) {
            return ApiResponse::new_serialized(ApiError::new_value(&["file not found"]))
                .with_status(StatusCode::NOT_FOUND)
                .ok();
        }

        let body_reader = tokio_util::io::StreamReader::new(
            http_body_util::BodyDataStream::new(http_body_util::Limited::new(
                body,
                state
                    .settings
                    .get_as(|s| s.server.max_file_manager_view_size as usize)
                    .await?,
            ))
            .map_err(std::io::Error::other),
        );

        tokio::spawn(async move {
            let revision_id = match server
                .node
                .api_client(&state.database)
                .await?
                .post_servers_server_files_write(
                    server.uuid,
                    wings_api::client::AsyncRequestReader::new(body_reader),
                    &wings_api::servers_server_files_write::post::Query {
                        file: Some(params.file.clone()),
                        user: Some(user.uuid),
                        ignored: server.0.subuser_ignored_files,
                        ..Default::default()
                    },
                )
                .await
            {
                Ok(data) => data.revision_id,
                Err(wings_api::client::ApiHttpError::Http(StatusCode::NOT_FOUND, err)) => {
                    return ApiResponse::new_serialized(ApiError::new_wings_value(err))
                        .with_status(StatusCode::NOT_FOUND)
                        .ok();
                }
                Err(wings_api::client::ApiHttpError::Http(StatusCode::EXPECTATION_FAILED, err)) => {
                    return ApiResponse::new_serialized(ApiError::new_wings_value(err))
                        .with_status(StatusCode::EXPECTATION_FAILED)
                        .ok();
                }
                Err(err) => return Err(err.into()),
            };

            activity_logger
                .log(
                    "server:file.write",
                    serde_json::json!({
                        "file": params.file,
                        "revision_id": revision_id,
                    }),
                )
                .await;

            ApiResponse::new_serialized(Response {}).ok()
        })
        .await?
    }
}

pub fn router(state: &State) -> OpenApiRouter<State> {
    OpenApiRouter::new()
        .routes(routes!(post::route))
        .with_state(state.clone())
}
