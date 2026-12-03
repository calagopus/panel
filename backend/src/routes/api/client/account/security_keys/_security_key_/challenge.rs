use super::State;
use utoipa_axum::{router::OpenApiRouter, routes};

mod post {
    use axum::{extract::Path, http::StatusCode};
    use base64::Engine;
    use serde::{Deserialize, Serialize};
    use shared::{
        ApiError, GetState,
        models::{
            ByUuid, DeletableModel,
            user::{GetPermissionManager, GetUser, User},
            user_activity::GetUserActivityLogger,
            user_security_key::UserSecurityKey,
        },
        response::{ApiResponse, ApiResponseResult},
    };
    use utoipa::ToSchema;
    use webauthn_rs::prelude::RegisterPublicKeyCredential;

    #[derive(ToSchema, Deserialize)]
    pub struct Payload {
        #[schema(value_type = serde_json::Value)]
        public_key_credential: RegisterPublicKeyCredential,
    }

    #[derive(ToSchema, Serialize)]
    struct Response {
        credential_id: String,
    }

    #[utoipa::path(post, path = "/", responses(
        (status = OK, body = inline(Response)),
        (status = BAD_REQUEST, body = ApiError),
        (status = NOT_FOUND, body = ApiError),
        (status = CONFLICT, body = ApiError),
    ), request_body = inline(Payload))]
    pub async fn route(
        state: GetState,
        permissions: GetPermissionManager,
        user: GetUser,
        activity_logger: GetUserActivityLogger,
        Path(security_key): Path<uuid::Uuid>,
        shared::Payload(data): shared::Payload<Payload>,
    ) -> ApiResponseResult {
        permissions.has_user_permission("security-keys.create")?;
        permissions.deny_while_impersonating()?;

        if !user.can_add_credentials(&*state.settings.get().await?) {
            return ApiResponse::error("a verified email is required to add credentials")
                .with_status(StatusCode::CONFLICT)
                .ok();
        }

        let settings = state.settings.get().await?;
        if !settings.webauthn.enabled {
            return ApiResponse::error("security keys are disabled")
                .with_status(StatusCode::BAD_REQUEST)
                .ok();
        }
        let registration_timeout_seconds = settings.webauthn.registration_timeout_seconds;
        drop(settings);

        let security_key =
            match UserSecurityKey::by_user_uuid_uuid(&state.database, user.uuid, security_key)
                .await?
            {
                Some(security_key) => security_key,
                None => {
                    return ApiResponse::new_serialized(ApiError::new_value(&[
                        "security key not found",
                    ]))
                    .with_status(StatusCode::NOT_FOUND)
                    .ok();
                }
            };

        let registration = match &security_key.registration {
            Some(registration) => registration,
            None => {
                return ApiResponse::new_serialized(ApiError::new_value(&[
                    "security key already setup",
                ]))
                .with_status(StatusCode::CONFLICT)
                .ok();
            }
        };

        if security_key.created + chrono::Duration::seconds(registration_timeout_seconds as i64)
            < chrono::Utc::now().naive_utc()
        {
            security_key.delete(&state, ()).await?;

            return ApiResponse::error("invalid or expired challenge")
                .with_status(StatusCode::BAD_REQUEST)
                .ok();
        }

        let webauthn = state.settings.get_webauthn().await?;

        let passkey =
            match webauthn.finish_passkey_registration(&data.public_key_credential, registration) {
                Ok(passkey) => passkey,
                Err(err) => {
                    tracing::error!("failed to finish security key registration: {:?}", err);

                    return ApiResponse::error("failed to finish security key registration")
                        .with_status(StatusCode::BAD_REQUEST)
                        .ok();
                }
            };

        let result = sqlx::query!(
            "UPDATE user_security_keys
            SET credential_id = $2, passkey = $3, registration = NULL
            WHERE user_security_keys.uuid = $1",
            security_key.uuid,
            passkey.cred_id().to_vec(),
            serde_json::to_value(&passkey)?
        )
        .execute(state.database.write())
        .await;

        if let Err(err) = result {
            if shared::database::DatabaseError::from(err).is_unique_violation() {
                return ApiResponse::error("security key is already registered")
                    .with_status(StatusCode::CONFLICT)
                    .ok();
            }

            return ApiResponse::error("failed to finish security key registration")
                .with_status(StatusCode::BAD_REQUEST)
                .ok();
        }

        User::invalidate_cached(&state.database, user.uuid).await;

        activity_logger
            .log(
                "security-key:create",
                serde_json::json!({
                    "uuid": security_key.uuid,
                    "name": security_key.name,
                }),
            )
            .await;

        ApiResponse::new_serialized(Response {
            credential_id: base64::engine::general_purpose::URL_SAFE_NO_PAD
                .encode(passkey.cred_id()),
        })
        .ok()
    }
}

pub fn router(state: &State) -> OpenApiRouter<State> {
    OpenApiRouter::new()
        .routes(routes!(post::route))
        .with_state(state.clone())
}
