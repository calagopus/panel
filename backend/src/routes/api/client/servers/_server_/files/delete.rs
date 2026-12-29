use super::State;
use utoipa_axum::{router::OpenApiRouter, routes};

mod post {
    use axum::http::StatusCode;
    use serde::{Deserialize, Serialize};
    use shared::{
        ApiError, GetState,
        models::{
            server::{GetServer, GetServerActivityLogger},
            user::GetPermissionManager,
        },
        response::{ApiResponse, ApiResponseResult},
    };
    use utoipa::ToSchema;

    #[derive(ToSchema, Deserialize)]
    pub struct Payload {
        #[serde(default)]
        #[schema(default = "/")]
        root: compact_str::CompactString,

        files: Vec<compact_str::CompactString>,

        #[serde(default)]
        permanent: bool,
        #[serde(default)]
        wildcards: bool,
    }

    #[derive(ToSchema, Serialize)]
    struct Response {
        deleted: u64,
        entries: Vec<wings_api::TrashEntry>,
    }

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
    ), request_body = inline(Payload))]
    pub async fn route(
        state: GetState,
        permissions: GetPermissionManager,
        mut server: GetServer,
        activity_logger: GetServerActivityLogger,
        shared::Payload(data): shared::Payload<Payload>,
    ) -> ApiResponseResult {
        permissions.has_server_permission("files.delete")?;

        let trash = !data.permanent
            && server
                .effective_trash(&*state.settings.get().await?)
                .retention
                .is_some();

        let files: Vec<_> = data
            .files
            .into_iter()
            .filter(|f| !server.is_ignored_either(std::path::Path::new(&data.root).join(f)))
            .collect();
        let wildcards = data.wildcards;
        let patterns = wildcards.then(|| files.clone());

        tokio::spawn(async move {
            let client = server
                .0
                .node
                .api_client(&state.database)
                .await?
                .ignoring(server.0.subuser_ignored_files.unwrap_or_default());

            let (mut deleted, entries, files) = if trash {
                let request_body = wings_api::servers_server_files_trash::post::RequestBody {
                    root: data.root.clone(),
                    files,
                };
                let extra = wings_api::servers_server_files_trash::post::Extra {
                    wildcards,
                    ..Default::default()
                };

                let data = match client
                    .post_servers_server_files_trash_with(server.0.uuid, &request_body, &extra)
                    .await
                {
                    Ok(data) => data,
                    Err(wings_api::client::ApiHttpError::Http(StatusCode::NOT_FOUND, err)) => {
                        return ApiResponse::new_serialized(ApiError::new_wings_value(err))
                            .with_status(StatusCode::NOT_FOUND)
                            .ok();
                    }
                    Err(wings_api::client::ApiHttpError::Http(
                        StatusCode::EXPECTATION_FAILED,
                        err,
                    )) => {
                        return ApiResponse::new_serialized(ApiError::new_wings_value(err))
                            .with_status(StatusCode::EXPECTATION_FAILED)
                            .ok();
                    }
                    Err(err) => return Err(err.into()),
                };

                if !data.entries.is_empty() {
                    let files = match &patterns {
                        Some(patterns) => patterns.iter().collect::<Vec<_>>(),
                        None => data.entries.iter().map(|e| &e.name).collect(),
                    };

                    activity_logger
                        .log(
                            "server:file.trash",
                            serde_json::json!({
                                "directory": request_body.root,
                                "files": files,
                                "wildcards": wildcards,
                            }),
                        )
                        .await;
                }

                (data.entries.len() as u64, data.entries, data.skipped)
            } else {
                (0, Vec::new(), files)
            };

            if !files.is_empty() {
                let request_body = wings_api::servers_server_files_delete::post::RequestBody {
                    root: data.root,
                    files,
                };
                let extra = wings_api::servers_server_files_delete::post::Extra {
                    wildcards: wildcards && !trash,
                    ..Default::default()
                };

                let data = match client
                    .post_servers_server_files_delete_with(server.0.uuid, &request_body, &extra)
                    .await
                {
                    Ok(data) => data,
                    Err(wings_api::client::ApiHttpError::Http(StatusCode::NOT_FOUND, err)) => {
                        return ApiResponse::new_serialized(ApiError::new_wings_value(err))
                            .with_status(StatusCode::NOT_FOUND)
                            .ok();
                    }
                    Err(wings_api::client::ApiHttpError::Http(
                        StatusCode::EXPECTATION_FAILED,
                        err,
                    )) => {
                        return ApiResponse::new_serialized(ApiError::new_wings_value(err))
                            .with_status(StatusCode::EXPECTATION_FAILED)
                            .ok();
                    }
                    Err(err) => return Err(err.into()),
                };

                deleted += data.deleted;

                activity_logger
                    .log(
                        "server:file.delete",
                        serde_json::json!({
                            "directory": request_body.root,
                            "files": patterns.as_ref().unwrap_or(&request_body.files),
                            "wildcards": wildcards,
                        }),
                    )
                    .await;
            }

            ApiResponse::new_serialized(Response { deleted, entries }).ok()
        })
        .await?
    }
}

pub fn router(state: &State) -> OpenApiRouter<State> {
    OpenApiRouter::new()
        .routes(routes!(post::route))
        .with_state(state.clone())
}
