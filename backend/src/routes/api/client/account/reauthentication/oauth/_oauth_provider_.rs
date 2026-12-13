use super::State;
use utoipa_axum::{router::OpenApiRouter, routes};

mod get {
    use crate::routes::api::auth::oauth::OAuthReauthentication;
    use axum::{
        body::Body,
        extract::{Path, Query},
        http::StatusCode,
    };
    use axum_extra::extract::cookie::{Cookie, SameSite};
    use oauth2::{
        AuthUrl, ClientId, CsrfToken, PkceCodeChallenge, RedirectUrl, Scope, basic::BasicClient,
    };
    use serde::Deserialize;
    use shared::{
        ApiError, GetState,
        models::{
            ByUuid,
            oauth_provider::OAuthProvider,
            user::{AuthMethod, GetAuthMethod, GetPermissionManager, GetUser},
            user_session::ReauthenticationFactors,
        },
        response::{ApiResponse, ApiResponseResult},
    };
    use utoipa::ToSchema;

    #[derive(ToSchema, Deserialize)]
    pub struct Params {
        redirect: Option<String>,
    }

    #[utoipa::path(get, path = "/", responses(
        (status = TEMPORARY_REDIRECT, body = String),
        (status = BAD_REQUEST, body = ApiError),
        (status = NOT_FOUND, body = ApiError),
        (status = CONFLICT, body = ApiError),
    ), params(
        (
            "oauth_provider" = uuid::Uuid,
            description = "The OAuth provider ID",
            example = "123e4567-e89b-12d3-a456-426614174000",
        ),
        (
            "redirect" = Option<String>, Query,
            description = "The panel path to return to afterwards",
            example = "/account",
        ),
    ))]
    #[allow(clippy::too_many_arguments)]
    pub async fn route(
        state: GetState,
        ip: shared::GetIp,
        request_host: shared::GetRequestHost,
        permissions: GetPermissionManager,
        user: GetUser,
        auth: GetAuthMethod,
        Path(oauth_provider): Path<uuid::Uuid>,
        Query(params): Query<Params>,
    ) -> ApiResponseResult {
        permissions.deny_while_impersonating()?;

        let AuthMethod::Session(session) = &**auth else {
            return ApiResponse::error("only sessions can reauthenticate")
                .with_status(StatusCode::BAD_REQUEST)
                .ok();
        };

        state
            .cache
            .ratelimit(
                format!("client/account/reauthentication/oauth/{}", oauth_provider),
                6,
                300,
                *ip,
            )
            .await?;

        let redirect = params.redirect.unwrap_or_else(|| "/account".into());
        if !redirect.starts_with('/')
            || redirect.starts_with("//")
            || redirect.contains('\\')
            || redirect.len() > 1024
        {
            return ApiResponse::error("invalid redirect path")
                .with_status(StatusCode::BAD_REQUEST)
                .ok();
        }

        let oauth_provider =
            match OAuthProvider::by_uuid_optional_cached(&state.database, oauth_provider).await? {
                Some(oauth_provider) => oauth_provider,
                None => {
                    return ApiResponse::error("oauth provider not found")
                        .with_status(StatusCode::NOT_FOUND)
                        .ok();
                }
            };

        if !OAuthProvider::all_by_usable_user_uuid(&state.database, user.uuid)
            .await?
            .iter()
            .any(|linked| linked.uuid == oauth_provider.uuid)
        {
            return ApiResponse::error("oauth provider not found")
                .with_status(StatusCode::NOT_FOUND)
                .ok();
        }

        let settings = state.settings.get().await?;
        if !ReauthenticationFactors::new(&user, &settings).oauth() {
            return ApiResponse::error("reauthenticate with one of your other sign-in methods")
                .with_status(StatusCode::BAD_REQUEST)
                .ok();
        }

        let app_url = settings
            .app
            .url_for_host(request_host.as_deref())
            .trim_end_matches('/');

        let client = BasicClient::new(ClientId::new(oauth_provider.client_id.to_string()))
            .set_auth_uri(AuthUrl::new(oauth_provider.auth_url.clone())?)
            .set_redirect_uri(RedirectUrl::new(format!(
                "{app_url}/api/auth/oauth/{}",
                oauth_provider.uuid
            ))?);

        let secure = app_url.starts_with("https://");
        let provider_uuid = oauth_provider.uuid;

        drop(settings);

        // asks OpenID Connect providers to sign the user in again, plain OAuth providers ignore it
        let mut url = client
            .authorize_url(CsrfToken::new_random)
            .add_extra_param("max_age", "0");
        for scope in oauth_provider.scopes {
            url = url.add_scope(Scope::new(scope.into()));
        }

        let pkce_verifier = if oauth_provider.pkce {
            let (pkce_challenge, pkce_verifier) = PkceCodeChallenge::new_random_sha256();
            url = url.set_pkce_challenge(pkce_challenge);

            Some(pkce_verifier.into_secret())
        } else {
            None
        };

        let (authorization_url, csrf_state) = url.url();

        state
            .cache
            .set(
                &format!("oauth_flow::{}::{}", provider_uuid, csrf_state.secret()),
                10 * 60,
                &pkce_verifier,
            )
            .await?;
        state
            .cache
            .set(
                &format!(
                    "oauth_reauthentication::{}::{}",
                    provider_uuid,
                    csrf_state.secret()
                ),
                10 * 60,
                &OAuthReauthentication {
                    session_uuid: session.uuid,
                    redirect,
                },
            )
            .await?;

        ApiResponse::new(Body::empty())
            .with_header("Location", authorization_url.as_ref())
            .with_cookie(
                Cookie::build(("oauth_state", csrf_state.secret().to_owned()))
                    .http_only(true)
                    .same_site(SameSite::Lax)
                    .secure(secure)
                    .path("/api/auth/oauth")
                    .max_age(time::Duration::minutes(10))
                    .build(),
            )
            .with_status(StatusCode::TEMPORARY_REDIRECT)
            .ok()
    }
}

pub fn router(state: &State) -> OpenApiRouter<State> {
    OpenApiRouter::new()
        .routes(routes!(get::route))
        .with_state(state.clone())
}
