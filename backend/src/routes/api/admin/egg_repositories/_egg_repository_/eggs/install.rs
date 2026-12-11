use super::State;
use utoipa_axum::{router::OpenApiRouter, routes};

mod post {
    use crate::routes::api::admin::egg_repositories::_egg_repository_::GetEggRepository;
    use axum::http::StatusCode;
    use futures_util::StreamExt;
    use garde::Validate;
    use serde::{Deserialize, Serialize};
    use shared::{
        ApiError, GetState,
        models::{
            ByUuid, admin_activity::GetAdminActivityLogger, egg_repository_egg::EggRepositoryEgg,
            nest::Nest, nest_egg::NestEgg, user::GetPermissionManager,
        },
        response::{ApiResponse, ApiResponseResult},
    };
    use std::collections::{HashMap, HashSet};
    use utoipa::ToSchema;

    fn validate_names(
        names: &HashMap<uuid::Uuid, compact_str::CompactString>,
        _context: &(),
    ) -> Result<(), garde::Error> {
        for (egg_uuid, name) in names {
            let length = name.chars().count();
            if !(1..=255).contains(&length) {
                return Err(garde::Error::new(format!(
                    "name for egg '{egg_uuid}' must be between 1 and 255 characters"
                )));
            }
        }

        Ok(())
    }

    #[derive(ToSchema, Validate, Deserialize)]
    pub struct Payload {
        #[garde(skip)]
        egg_uuids: HashSet<uuid::Uuid>,

        #[garde(skip)]
        nest_uuid: Option<uuid::Uuid>,
        #[garde(custom(validate_names))]
        #[serde(default)]
        names: HashMap<uuid::Uuid, compact_str::CompactString>,
    }

    #[derive(ToSchema, Serialize)]
    struct Response {
        installed: usize,
    }

    #[utoipa::path(post, path = "/", responses(
        (status = OK, body = inline(Response)),
        (status = BAD_REQUEST, body = ApiError),
        (status = NOT_FOUND, body = ApiError),
    ), params(
        (
            "egg_repository" = uuid::Uuid,
            description = "The egg repository ID",
            example = "123e4567-e89b-12d3-a456-426614174000",
        ),
    ), request_body = inline(Payload))]
    pub async fn route(
        state: GetState,
        permissions: GetPermissionManager,
        egg_repository: GetEggRepository,
        activity_logger: GetAdminActivityLogger,
        shared::Payload(data): shared::Payload<Payload>,
    ) -> ApiResponseResult {
        if let Err(errors) = shared::utils::validate_data(&data) {
            return ApiResponse::new_serialized(ApiError::new_strings_value(errors))
                .with_status(StatusCode::BAD_REQUEST)
                .ok();
        }

        permissions.has_admin_permission("eggs.create")?;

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

        let create_egg = async |egg_uuid: uuid::Uuid| {
            let egg_repository_egg = match EggRepositoryEgg::by_egg_repository_uuid_uuid(
                &state.database,
                egg_repository.uuid,
                egg_uuid,
            )
            .await?
            {
                Some(egg) => egg,
                None => {
                    return Err(shared::database::DatabaseError::from(
                        shared::database::InvalidRelationError("egg_repository_egg"),
                    ));
                }
            };

            let mut exported_egg = egg_repository_egg.exported_egg.clone();
            if let Some(name) = data.names.get(&egg_uuid) {
                exported_egg.name = name.clone();
            }

            let egg =
                NestEgg::import(&state, nest.uuid, Some(&egg_repository_egg), exported_egg).await?;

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

            Ok(())
        };

        let mut futures = Vec::new();

        for egg_uuid in data.egg_uuids {
            futures.push(create_egg(egg_uuid));
        }

        let mut results_stream = futures_util::stream::iter(futures).buffer_unordered(5);

        let mut installed = 0;
        while let Some(result) = results_stream.next().await {
            match result {
                Ok(_) => installed += 1,
                Err(err) if err.is_unique_violation() || err.is_invalid_relation() => {}
                Err(err) if err.is_validation_error() => {
                    tracing::warn!(
                        "validation error while importing egg repository egg: {:?}",
                        err
                    );
                }
                Err(err) => return ApiResponse::from(err).ok(),
            }
        }

        ApiResponse::new_serialized(Response { installed }).ok()
    }
}

pub fn router(state: &State) -> OpenApiRouter<State> {
    OpenApiRouter::new()
        .routes(routes!(post::route))
        .with_state(state.clone())
}
