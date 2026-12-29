use super::State;
use utoipa_axum::{router::OpenApiRouter, routes};

mod columns;
mod delete;
mod rename;
mod types;

mod post {
    use crate::routes::api::client::servers::_server_::databases::instances::_instance_::GetServerDatabaseInstance;
    use axum::{extract::Path, http::StatusCode};
    use garde::Validate;
    use serde::{Deserialize, Serialize};
    use shared::{
        ApiError, GetState,
        models::{
            server::GetServerActivityLogger,
            server_database::{CREATE_TABLE_MAX_COLUMNS, ColumnDefinition},
            user::GetPermissionManager,
        },
        response::{ApiResponse, ApiResponseResult},
    };
    use utoipa::ToSchema;

    #[derive(ToSchema, Validate, Deserialize)]
    pub struct Payload {
        #[garde(skip)]
        user_uuid: uuid::Uuid,

        #[garde(inner(length(chars, min = 1, max = 255)))]
        #[schema(min_length = 1, max_length = 255)]
        schema: Option<compact_str::CompactString>,

        #[garde(length(chars, min = 1, max = 255))]
        #[schema(min_length = 1, max_length = 255)]
        table: compact_str::CompactString,

        #[garde(length(min = 1, max = CREATE_TABLE_MAX_COLUMNS), dive)]
        #[schema(min_items = 1, max_items = 100)]
        columns: Vec<ColumnDefinition>,
    }

    #[derive(ToSchema, Serialize)]
    struct Response {}

    #[utoipa::path(post, path = "/", responses(
        (status = OK, body = inline(Response)),
        (status = BAD_REQUEST, body = ApiError),
        (status = UNAUTHORIZED, body = ApiError),
        (status = NOT_FOUND, body = ApiError),
        (status = REQUEST_TIMEOUT, body = ApiError),
        (status = CONFLICT, body = ApiError),
        (status = EXPECTATION_FAILED, body = ApiError),
    ), params(
        (
            "server" = uuid::Uuid,
            description = "The server ID",
            example = "123e4567-e89b-12d3-a456-426614174000",
        ),
        (
            "database_instance" = uuid::Uuid,
            description = "The database instance ID",
            example = "123e4567-e89b-12d3-a456-426614174000",
        ),
        (
            "database" = uuid::Uuid,
            description = "The database ID",
            example = "123e4567-e89b-12d3-a456-426614174000",
        ),
    ), request_body = inline(Payload))]
    pub async fn route(
        state: GetState,
        permissions: GetPermissionManager,
        database_instance: GetServerDatabaseInstance,
        activity_logger: GetServerActivityLogger,
        Path((_server, _database_instance, database)): Path<(String, uuid::Uuid, uuid::Uuid)>,
        shared::Payload(data): shared::Payload<Payload>,
    ) -> ApiResponseResult {
        if let Err(errors) = shared::utils::validate_data(&data) {
            return ApiResponse::new_serialized(ApiError::new_strings_value(errors))
                .with_status(StatusCode::BAD_REQUEST)
                .ok();
        }

        permissions.has_server_permission("database-instances.edit-structure")?;

        let client = database_instance
            .database_agent_host
            .api_client(&state.database)
            .await?;

        let columns = data.columns.len();
        tokio::spawn(async move {
            match client
                .post_instances_instance_databases_database_explorer_tables(
                    database_instance.uuid,
                    database,
                    &db_agent_api::instances_instance_databases_database_explorer_tables::post::RequestBody {
                        user: Some(data.user_uuid),
                        schema: data.schema,
                        table: data.table.clone(),
                        columns: data.columns.into_iter().map(Into::into).collect(),
                    },
                )
                .await
            {
                Ok(_) => {}
                Err(db_agent_api::client::ApiHttpError::Http(StatusCode::BAD_REQUEST, err)) => {
                    return ApiResponse::new_serialized(ApiError::new_database_agent_value(err))
                        .with_status(StatusCode::BAD_REQUEST)
                        .ok();
                }
                Err(db_agent_api::client::ApiHttpError::Http(StatusCode::NOT_FOUND, err)) => {
                    return ApiResponse::new_serialized(ApiError::new_database_agent_value(err))
                        .with_status(StatusCode::NOT_FOUND)
                        .ok();
                }
                Err(db_agent_api::client::ApiHttpError::Http(StatusCode::REQUEST_TIMEOUT, err)) => {
                    return ApiResponse::new_serialized(ApiError::new_database_agent_value(err))
                        .with_status(StatusCode::REQUEST_TIMEOUT)
                        .ok();
                }
                Err(db_agent_api::client::ApiHttpError::Http(StatusCode::CONFLICT, err)) => {
                    return ApiResponse::new_serialized(ApiError::new_database_agent_value(err))
                        .with_status(StatusCode::CONFLICT)
                        .ok();
                }
                Err(db_agent_api::client::ApiHttpError::Http(StatusCode::EXPECTATION_FAILED, err)) => {
                    return ApiResponse::new_serialized(ApiError::new_database_agent_value(err))
                        .with_status(StatusCode::EXPECTATION_FAILED)
                        .ok();
                }
                Err(err) => return Err(err.into()),
            };

            activity_logger
                .log(
                    "server:database-instance.database.table-create",
                    serde_json::json!({
                        "uuid": database_instance.uuid,
                        "name": database_instance.name,
                        "database_uuid": database,
                        "user_uuid": data.user_uuid,
                        "table": data.table,
                        "columns": columns,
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
        .nest("/columns", columns::router(state))
        .nest("/delete", delete::router(state))
        .nest("/rename", rename::router(state))
        .nest("/types", types::router(state))
        .with_state(state.clone())
}
