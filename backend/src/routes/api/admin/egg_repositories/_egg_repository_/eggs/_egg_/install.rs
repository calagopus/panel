use super::State;
use utoipa_axum::{router::OpenApiRouter, routes};

mod post {
    use crate::routes::api::admin::egg_repositories::_egg_repository_::GetEggRepository;
    use axum::{extract::Path, http::StatusCode};
    use garde::Validate;
    use serde::{Deserialize, Serialize};
    use shared::{
        ApiError, GetState,
        models::{
            ByUuid, IntoAdminApiObject, admin_activity::GetAdminActivityLogger,
            egg_repository_egg::EggRepositoryEgg, nest::Nest, nest_egg::NestEgg,
            user::GetPermissionManager,
        },
        response::{ApiResponse, ApiResponseResult},
    };
    use utoipa::ToSchema;

    #[derive(ToSchema, Validate, Deserialize)]
    pub struct Payload {
        #[garde(skip)]
        nest_uuid: Option<uuid::Uuid>,
        #[garde(inner(length(chars, min = 1, max = 255)))]
        #[schema(min_length = 1, max_length = 255)]
        #[serde(default)]
        name: Option<compact_str::CompactString>,
    }

    #[derive(ToSchema, Serialize)]
    struct Response {
        egg: shared::models::nest_egg::AdminApiNestEgg,
        /// `false` when an egg with the same name already existed in the nest and was returned instead.
        created: bool,
    }

    #[utoipa::path(post, path = "/", responses(
        (status = OK, body = inline(Response)),
        (status = BAD_REQUEST, body = ApiError),
        (status = NOT_FOUND, body = ApiError),
        (status = CONFLICT, body = ApiError),
    ), params(
        (
            "egg_repository" = uuid::Uuid,
            description = "The egg repository ID",
            example = "123e4567-e89b-12d3-a456-426614174000",
        ),
        (
            "egg" = uuid::Uuid,
            description = "The egg repository egg ID",
            example = "123e4567-e89b-12d3-a456-426614174000",
        ),
    ), request_body = inline(Payload))]
    pub async fn route(
        state: GetState,
        permissions: GetPermissionManager,
        egg_repository: GetEggRepository,
        activity_logger: GetAdminActivityLogger,
        Path((_egg_repository_uuid, egg_uuid)): Path<(uuid::Uuid, uuid::Uuid)>,
        shared::Payload(data): shared::Payload<Payload>,
    ) -> ApiResponseResult {
        if let Err(errors) = shared::utils::validate_data(&data) {
            return ApiResponse::new_serialized(ApiError::new_strings_value(errors))
                .with_status(StatusCode::BAD_REQUEST)
                .ok();
        }

        permissions.has_admin_permission("eggs.create")?;

        let egg_repository_egg = match EggRepositoryEgg::by_egg_repository_uuid_uuid(
            &state.database,
            egg_repository.uuid,
            egg_uuid,
        )
        .await?
        {
            Some(egg) => egg,
            None => {
                return ApiResponse::error("egg repository egg not found")
                    .with_status(StatusCode::NOT_FOUND)
                    .ok();
            }
        };

        let nest_uuid = match data
            .nest_uuid
            .or(egg_repository.default_nest.as_ref().map(|nest| nest.uuid))
        {
            Some(nest_uuid) => nest_uuid,
            None => {
                return ApiResponse::error(
                    "no nest specified and the egg repository has no default nest",
                )
                .with_status(StatusCode::BAD_REQUEST)
                .ok();
            }
        };

        let nest = match Nest::by_uuid_optional(&state.database, nest_uuid).await? {
            Some(nest) => nest,
            None => {
                return ApiResponse::error("nest not found")
                    .with_status(StatusCode::NOT_FOUND)
                    .ok();
            }
        };

        let mut exported_egg = egg_repository_egg.exported_egg.clone();
        if let Some(name) = &data.name {
            exported_egg.name = name.clone();
        }

        let (egg, created) =
            match NestEgg::import(&state, nest.uuid, Some(&egg_repository_egg), exported_egg).await
            {
                Ok(egg) => (egg, true),
                Err(err) if err.is_unique_violation() && data.name.is_some() => {
                    return ApiResponse::error("egg with name already exists")
                        .with_status(StatusCode::CONFLICT)
                        .ok();
                }
                Err(err) if err.is_unique_violation() => {
                    match NestEgg::by_nest_uuid_name(
                        &state.database,
                        nest.uuid,
                        &egg_repository_egg.exported_egg.name,
                    )
                    .await?
                    {
                        Some(egg) => (egg, false),
                        None => {
                            return ApiResponse::error("egg with name already exists")
                                .with_status(StatusCode::CONFLICT)
                                .ok();
                        }
                    }
                }
                Err(err) => return ApiResponse::from(err).ok(),
            };

        if created {
            activity_logger
                .log(
                    "nest:egg.create",
                    serde_json::json!({
                        "uuid": egg.uuid,
                        "nest_uuid": nest.uuid,
                        "egg_repository_egg_uuid": egg_repository_egg.uuid,

                        "author": egg.author,
                        "name": egg.name,
                        "description": egg.description,

                        "config_files": egg.config_files,
                        "config_startup": egg.config_startup,
                        "config_stop": egg.config_stop,
                        "config_script": egg.config_script,
                        "config_crash_detection": egg.config_crash_detection,

                        "startup_commands": egg.startup_commands,
                        "force_outgoing_ip": egg.force_outgoing_ip,
                        "separate_port": egg.separate_port,

                        "features": egg.features,
                        "docker_images": egg.docker_images,
                        "file_denylist": egg.file_denylist,
                    }),
                )
                .await;
        }

        ApiResponse::new_serialized(Response {
            egg: egg.into_admin_api_object(&state, ()).await?,
            created,
        })
        .ok()
    }
}

pub fn router(state: &State) -> OpenApiRouter<State> {
    OpenApiRouter::new()
        .routes(routes!(post::route))
        .with_state(state.clone())
}
