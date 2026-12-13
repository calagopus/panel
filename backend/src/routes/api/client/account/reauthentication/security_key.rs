use super::State;
use utoipa_axum::{router::OpenApiRouter, routes};

mod get {
    use axum::http::StatusCode;
    use serde::Serialize;
    use shared::{
        ApiError, GetState,
        models::{
            user::{AuthMethod, GetAuthMethod, GetPermissionManager, GetUser},
            user_session::ReauthenticationFactors,
        },
        response::{ApiResponse, ApiResponseResult},
    };
    use utoipa::ToSchema;
    use webauthn_rs::prelude::{Passkey, RequestChallengeResponse};

    #[derive(ToSchema, Serialize)]
    struct Response {
        #[schema(value_type = serde_json::Value)]
        options: RequestChallengeResponse,
    }

    #[utoipa::path(get, path = "/", responses(
        (status = OK, body = inline(Response)),
        (status = BAD_REQUEST, body = ApiError),
        (status = CONFLICT, body = ApiError),
    ))]
    pub async fn route(
        state: GetState,
        ip: shared::GetIp,
        permissions: GetPermissionManager,
        user: GetUser,
        auth: GetAuthMethod,
    ) -> ApiResponseResult {
        permissions.deny_while_impersonating()?;

        let AuthMethod::Session(session) = &**auth else {
            return ApiResponse::error("only sessions can reauthenticate")
                .with_status(StatusCode::BAD_REQUEST)
                .ok();
        };

        let settings = state.settings.get().await?;
        let security_key_available = ReauthenticationFactors::new(&user, &settings).security_key;
        let ratelimit = settings
            .ratelimits
            .client_account_reauthentication_security_key;
        drop(settings);

        if !security_key_available {
            return ApiResponse::error("security keys are not available")
                .with_status(StatusCode::BAD_REQUEST)
                .ok();
        }

        state
            .cache
            .ratelimit(
                "client/account/reauthentication/security-key",
                ratelimit.hits,
                ratelimit.window_seconds,
                *ip,
            )
            .await?;
        state
            .cache
            .ratelimit(
                "client/account/reauthentication/security-key:user",
                ratelimit.hits,
                ratelimit.window_seconds,
                user.uuid.to_string(),
            )
            .await?;

        let webauthn = state.settings.get_webauthn().await?;

        let passkeys = sqlx::query_scalar!(
            "SELECT user_security_keys.passkey
            FROM user_security_keys
            WHERE user_security_keys.user_uuid = $1 AND user_security_keys.passkey IS NOT NULL",
            user.uuid
        )
        .fetch_all(state.database.read())
        .await?
        .into_iter()
        .flatten()
        .filter_map(|passkey| serde_json::from_value::<Passkey>(passkey).ok())
        .collect::<Vec<_>>();

        let (options, authentication) = webauthn.start_passkey_authentication(&passkeys)?;

        state
            .cache
            .set(
                &format!("security_key_reauthentication::{}", session.uuid),
                options.public_key.timeout.unwrap_or(300000) as u64 / 1000,
                &authentication,
            )
            .await?;

        ApiResponse::new_serialized(Response { options }).ok()
    }
}

pub fn router(state: &State) -> OpenApiRouter<State> {
    OpenApiRouter::new()
        .routes(routes!(get::route))
        .with_state(state.clone())
}
