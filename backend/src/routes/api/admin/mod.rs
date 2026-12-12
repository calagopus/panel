use super::State;
use axum::{
    extract::{MatchedPath, Request},
    http::StatusCode,
    middleware::Next,
    response::{IntoResponse, Response},
};
use axum_extra::extract::cookie::CookieJar;
use shared::{
    GetState,
    models::{
        admin_activity::AdminActivityLogger,
        admin_api_key::AdminApiKey,
        user::{
            GetAuthMethod, GetPermissionManager, GetUser, GetUserImpersonator, PermissionManager,
        },
    },
    response::ApiResponse,
};
use std::sync::Arc;
use utoipa_axum::router::OpenApiRouter;

mod activity;
mod admin_api_keys;
mod announcements;
mod assets;
mod backup_configurations;
mod database_agent_hosts;
mod database_agent_templates;
mod database_hosts;
mod devices;
mod egg_configurations;
mod egg_repositories;
mod eggs;
mod extensions;
mod locations;
mod mounts;
mod nests;
mod nodes;
mod oauth_providers;
mod roles;
mod servers;
mod settings;
mod stats;
mod system;
mod system_backup_policies;
mod teams;
mod users;

pub async fn credential_auth(
    state: GetState,
    ip: shared::GetIp,
    cookies: CookieJar,
    matched_path: MatchedPath,
    mut req: Request,
    next: Next,
) -> Result<Response, StatusCode> {
    let Some(api_token) = super::client::bearer_api_token(req.headers())
        .filter(|api_token| api_token.starts_with(AdminApiKey::KEY_PREFIX))
        .map(str::to_string)
    else {
        return super::client::auth(state, ip, cookies, matched_path, req, next).await;
    };

    let (ratelimit, ip_exempt, has_exempt_api_keys) = match state
        .settings
        .get_as(|s| {
            (
                s.ratelimits.client,
                s.ratelimits.is_ip_exempt(ip.0),
                !s.ratelimits.exempt_api_keys.is_empty(),
            )
        })
        .await
    {
        Ok(data) => data,
        Err(err) => return Ok(ApiResponse::from(err).into_response()),
    };

    let mut exempt = ip_exempt;
    let mut resolved_api_key = None;
    if !exempt
        && has_exempt_api_keys
        && !state
            .cache
            .ratelimit_reached("client:api-key-miss", ratelimit.hits, *ip)
            .await
    {
        let resolved = match AdminApiKey::by_key_cached(&state.database, &api_token).await {
            Ok(resolved) => resolved,
            Err(err) => return Ok(ApiResponse::from(err).into_response()),
        };

        match &resolved {
            Some(api_key) => {
                if api_key.enabled && api_key.allows_ip(ip.0) {
                    exempt = match state
                        .settings
                        .get_as(|s| s.ratelimits.is_api_key_exempt(api_key.uuid))
                        .await
                    {
                        Ok(exempt) => exempt,
                        Err(err) => return Ok(ApiResponse::from(err).into_response()),
                    };
                }
            }
            None => {
                let _ = state
                    .cache
                    .ratelimit(
                        "client:api-key-miss",
                        ratelimit.hits,
                        ratelimit.window_seconds,
                        *ip,
                    )
                    .await;
            }
        }

        resolved_api_key = Some(resolved);
    }

    if !exempt
        && let Err(err) = state
            .cache
            .ratelimit("client", ratelimit.hits, ratelimit.window_seconds, *ip)
            .await
    {
        return Ok(err.into_response());
    }

    let resolved = match resolved_api_key {
        Some(resolved) => resolved,
        None => match AdminApiKey::by_key_cached(&state.database, &api_token).await {
            Ok(resolved) => resolved,
            Err(err) => return Ok(ApiResponse::from(err).into_response()),
        },
    };
    let Some(api_key) = resolved else {
        return Ok(ApiResponse::error("invalid api key")
            .with_status(StatusCode::UNAUTHORIZED)
            .into_response());
    };

    if !api_key.allows_ip(ip.0) {
        return Ok(
            ApiResponse::error("ip address not allowed for this api key")
                .with_status(StatusCode::FORBIDDEN)
                .into_response(),
        );
    }

    if !api_key.enabled {
        return Ok(ApiResponse::error("api key is disabled")
            .with_status(StatusCode::FORBIDDEN)
            .into_response());
    }

    api_key.update_last_used(&state.database).await;

    req.extensions_mut()
        .insert(PermissionManager::for_admin_api_key(&api_key));

    Ok(next.run(req).await)
}

#[allow(clippy::too_many_arguments)]
pub async fn auth(
    state: GetState,
    ip: shared::GetIp,
    permissions: GetPermissionManager,
    user: Option<GetUser>,
    user_impersonator: Option<GetUserImpersonator>,
    auth: Option<GetAuthMethod>,
    mut req: Request,
    next: Next,
) -> Result<Response, StatusCode> {
    let (Some(user), Some(user_impersonator), Some(auth)) = (user, user_impersonator, auth) else {
        let Some(admin_api_key_uuid) = permissions.admin_api_key_uuid() else {
            return Ok(ApiResponse::error("unauthorized")
                .with_status(StatusCode::UNAUTHORIZED)
                .into_response());
        };

        req.extensions_mut().insert(AdminActivityLogger {
            state: Arc::clone(&state),
            user_uuid: None,
            impersonator_uuid: None,
            api_key_uuid: None,
            admin_api_key_uuid: Some(admin_api_key_uuid),
            ip: ip.0,
        });

        return Ok(next.run(req).await);
    };

    if !user.admin
        && user
            .role
            .as_ref()
            .is_none_or(|r| r.admin_permissions.is_empty())
    {
        return Ok(ApiResponse::error("unauthorized")
            .with_status(StatusCode::UNAUTHORIZED)
            .into_response());
    }

    req.extensions_mut().insert(AdminActivityLogger {
        state: Arc::clone(&state),
        user_uuid: Some(user.uuid),
        impersonator_uuid: user_impersonator.as_ref().map(|i| i.uuid),
        api_key_uuid: auth.api_key_uuid(),
        admin_api_key_uuid: None,
        ip: ip.0,
    });
    req.extensions_mut().insert(user.0);
    req.extensions_mut().insert(user_impersonator.0);
    req.extensions_mut().insert(auth.0);

    Ok(next.run(req).await)
}

pub fn router(state: &State) -> OpenApiRouter<State> {
    OpenApiRouter::new()
        .nest("/system", system::router(state))
        .nest("/stats", stats::router(state))
        .nest("/settings", settings::router(state))
        .nest("/assets", assets::router(state))
        .nest("/locations", locations::router(state))
        .nest("/servers", servers::router(state))
        .nest("/nodes", nodes::router(state))
        .nest("/nests", nests::router(state))
        .nest("/egg-repositories", egg_repositories::router(state))
        .nest("/egg-configurations", egg_configurations::router(state))
        .nest("/eggs", eggs::router(state))
        .nest("/database-hosts", database_hosts::router(state))
        .nest("/database-agent-hosts", database_agent_hosts::router(state))
        .nest(
            "/database-agent-templates",
            database_agent_templates::router(state),
        )
        .nest(
            "/backup-configurations",
            backup_configurations::router(state),
        )
        .nest(
            "/system-backup-policies",
            system_backup_policies::router(state),
        )
        .nest("/oauth-providers", oauth_providers::router(state))
        .nest("/admin-api-keys", admin_api_keys::router(state))
        .nest("/mounts", mounts::router(state))
        .nest("/devices", devices::router(state))
        .nest("/users", users::router(state))
        .nest("/roles", roles::router(state))
        .nest("/teams", teams::router(state))
        .nest("/extensions", extensions::router(state))
        .nest("/activity", activity::router(state))
        .nest("/announcements", announcements::router(state))
        .route_layer(axum::middleware::from_fn_with_state(state.clone(), auth))
        .route_layer(axum::middleware::from_fn_with_state(
            state.clone(),
            credential_auth,
        ))
        .with_state(state.clone())
}
