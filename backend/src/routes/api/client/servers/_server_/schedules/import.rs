use super::State;
use utoipa_axum::{router::OpenApiRouter, routes};

mod post {
    use axum::http::StatusCode;
    use serde::Serialize;
    use shared::{
        ApiError, GetState,
        models::{
            CreatableModel, IntoApiObject,
            nest_egg_variable::NestEggVariable,
            server::{GetServer, GetServerActivityLogger},
            server_schedule::{ExportedServerSchedule, ServerSchedule},
            server_schedule_step::ServerScheduleStep,
            user::GetPermissionManager,
        },
        response::{ApiResponse, ApiResponseResult},
    };
    use utoipa::ToSchema;

    #[derive(ToSchema, Serialize)]
    struct Response {
        schedule: shared::models::server_schedule::ApiServerSchedule,
    }

    #[utoipa::path(post, path = "/", responses(
        (status = OK, body = inline(Response)),
        (status = BAD_REQUEST, body = ApiError),
        (status = UNAUTHORIZED, body = ApiError),
    ), params(
        (
            "server" = uuid::Uuid,
            description = "The server ID",
            example = "123e4567-e89b-12d3-a456-426614174000",
        ),
    ), request_body = ExportedServerSchedule)]
    pub async fn route(
        state: GetState,
        permissions: GetPermissionManager,
        server: GetServer,
        activity_logger: GetServerActivityLogger,
        shared::Payload(data): shared::Payload<ExportedServerSchedule>,
    ) -> ApiResponseResult {
        if let Err(errors) = shared::utils::validate_data(&data) {
            return ApiResponse::new_serialized(ApiError::new_strings_value(errors))
                .with_status(StatusCode::BAD_REQUEST)
                .ok();
        }

        permissions.has_server_permission("schedules.create")?;

        if let Some(permission) = permissions.missing_server_permission(
            data.triggers
                .iter()
                .flat_map(|trigger| trigger.permissions()),
        ) {
            return ApiResponse::error(format!(
                "unable to import schedule trigger that requires permission: {permission}"
            ))
            .with_status(StatusCode::FORBIDDEN)
            .ok();
        }

        let viewable_variables = NestEggVariable::user_viewable_env_variables_by_egg_uuid(
            &state.database,
            server.egg.uuid,
        )
        .await?;

        let schedules_lock = state
            .cache
            .lock(
                format!("servers::{}::schedules", server.uuid),
                Some(30),
                Some(5000),
            )
            .await?;

        let schedules = ServerSchedule::count_by_server_uuid(&state.database, server.uuid).await?;
        if schedules >= server.schedule_limit as i64 {
            return ApiResponse::error("maximum number of schedules reached")
                .with_status(StatusCode::EXPECTATION_FAILED)
                .ok();
        }

        let mut transaction = state.database.write().begin().await?;

        let options = shared::models::server_schedule::CreateServerScheduleOptions {
            server_uuid: server.uuid,
            name: data.name,
            enabled: data.enabled,
            triggers: data.triggers,
            condition: data.condition,
        };
        let schedule = match ServerSchedule::create_with_transaction(
            &state,
            options,
            &mut transaction,
        )
        .await
        {
            Ok(schedule) => schedule,
            Err(err) if err.is_unique_violation() => {
                return ApiResponse::error("schedule with name already exists")
                    .with_status(StatusCode::CONFLICT)
                    .ok();
            }
            Err(err) => return ApiResponse::from(err).ok(),
        };

        let max_schedule_step_count = state
            .settings
            .get_as(|s| s.server.max_schedule_step_count as usize)
            .await?;

        for (index, schedule_step) in data.steps.iter().take(max_schedule_step_count).enumerate() {
            if let Some(permission) =
                permissions.missing_server_permission(schedule_step.action.permissions())
            {
                transaction.rollback().await.ok();
                return ApiResponse::error(format!(
                    "unable to import schedule step #{} that requires permission: {permission}",
                    index + 1
                ))
                .with_status(StatusCode::FORBIDDEN)
                .ok();
            }

            let options = shared::models::server_schedule_step::CreateServerScheduleStepOptions {
                schedule_uuid: schedule.uuid,
                action: schedule_step.action.clone(),
                order: schedule_step.order,
            };
            ServerScheduleStep::create_with_transaction(&state, options, &mut transaction).await?;
        }

        transaction.commit().await?;

        drop(schedules_lock);

        let logged_steps = data
            .steps
            .iter()
            .map(|step| {
                Ok(serde_json::json!({
                    "action": shared::censor::redact_schedule_action(
                        &step.action,
                        &viewable_variables,
                    )?,
                    "order": step.order,
                }))
            })
            .collect::<Result<Vec<_>, serde_json::Error>>()?;

        activity_logger
            .log(
                "server:schedule.import",
                serde_json::json!({
                    "uuid": schedule.uuid,
                    "name": schedule.name,
                    "enabled": schedule.enabled,
                    "triggers": schedule.triggers,
                    "condition": schedule.condition,
                    "steps": logged_steps,
                }),
            )
            .await;

        server.0.batch_sync(&state).await;

        ApiResponse::new_serialized(Response {
            schedule: schedule.into_api_object(&state, ()).await?,
        })
        .ok()
    }
}

pub fn router(state: &State) -> OpenApiRouter<State> {
    OpenApiRouter::new()
        .routes(routes!(post::route))
        .with_state(state.clone())
}
