use crate::routes::api::admin;
use anyhow::Context;
use axum::{
    Extension,
    extract::{MatchedPath, Request},
    http::{HeaderValue, StatusCode},
    middleware::Next,
    response::{IntoResponse, Response},
};
use axum_extra::extract::cookie::CookieJar;
use serde_json::{Value, json};
use shared::{
    GetIp, GetState, State,
    models::user::{GetPermissionManager, GetUser},
    response::{ApiResponse, ApiResponseResult},
    settings::{
        AppSettings,
        api_docs::{ApiDocsAccess, ApiDocsGroup, compile_hidden_paths},
    },
};
use std::{
    collections::HashSet,
    sync::{Arc, OnceLock},
};
use utoipa::openapi::security::{ApiKey, ApiKeyValue, SecurityScheme};

#[derive(Clone, PartialEq)]
struct DocumentOptions {
    name: compact_str::CompactString,
    urls: Vec<compact_str::CompactString>,
    session_cookie: compact_str::CompactString,
    groups: Vec<ApiDocsGroup>,
    hidden_paths: Vec<compact_str::CompactString>,
}

impl DocumentOptions {
    fn from_settings(settings: &AppSettings) -> Self {
        Self {
            name: settings.app.name.clone(),
            urls: settings.app.urls().map(Into::into).collect(),
            session_cookie: settings.app.session_cookie.clone(),
            groups: settings.api_docs.groups.clone(),
            hidden_paths: settings.api_docs.hidden_paths.clone(),
        }
    }
}

#[derive(Clone)]
struct RenderedDocument {
    body: axum::body::Bytes,
    etag: String,
}

#[derive(Default)]
pub struct ApiDocs {
    base: OnceLock<axum::body::Bytes>,
    rendered: tokio::sync::Mutex<Option<(DocumentOptions, RenderedDocument)>>,
}

impl ApiDocs {
    pub fn set_document(&self, mut openapi: utoipa::openapi::OpenApi) -> Result<(), anyhow::Error> {
        openapi.info.version = "1.0.0".into();
        openapi.info.description = None;
        openapi.info.contact = None;
        openapi.info.license = None;

        let components = openapi
            .components
            .as_mut()
            .context("openapi components missing")?;
        components.add_security_scheme(
            "cookie",
            SecurityScheme::ApiKey(ApiKey::Cookie(ApiKeyValue::new(""))),
        );
        components.add_security_scheme(
            "api_key",
            SecurityScheme::ApiKey(ApiKey::Header(ApiKeyValue::new("Authorization"))),
        );

        for (original_path, item) in openapi.paths.paths.iter_mut() {
            let operations = [
                ("get", &mut item.get),
                ("post", &mut item.post),
                ("put", &mut item.put),
                ("patch", &mut item.patch),
                ("delete", &mut item.delete),
            ];

            let path = original_path
                .replace('/', "_")
                .replace(|c| ['{', '}'].contains(&c), "");

            for (method, operation) in operations {
                if let Some(operation) = operation {
                    operation.operation_id = Some(format!("{method}{path}"));
                    operation.tags = ApiDocsGroup::from_path(original_path)
                        .path_prefix()
                        .map(|prefix| vec![prefix.to_string()]);
                }
            }
        }

        let document =
            serde_json::to_vec(&openapi).context("failed to serialize openapi document")?;
        self.base
            .set(document.into())
            .map_err(|_| anyhow::anyhow!("openapi document already set"))
    }

    async fn render(&self, options: DocumentOptions) -> Result<RenderedDocument, anyhow::Error> {
        let mut rendered = self.rendered.lock().await;
        if let Some((rendered_options, document)) = &*rendered
            && *rendered_options == options
        {
            return Ok(document.clone());
        }

        let base = self
            .base
            .get()
            .context("openapi document not initialized")?
            .clone();
        let render_options = options.clone();
        let document = tokio::task::spawn_blocking(move || {
            let mut document = serde_json::from_slice(&base)?;
            apply_options(&mut document, &render_options)?;

            let body = serde_json::to_vec(&document)?;
            let etag = format!("\"{:032x}\"", xxhash_rust::xxh3::xxh3_128(&body));

            Ok::<_, anyhow::Error>(RenderedDocument {
                body: body.into(),
                etag,
            })
        })
        .await??;

        *rendered = Some((options, document.clone()));

        Ok(document)
    }

    pub async fn route(&self, state: &State) -> ApiResponseResult {
        let options = state
            .settings
            .get_as(DocumentOptions::from_settings)
            .await?;
        let document = self.render(options).await?;

        ApiResponse::new(axum::body::Body::from(document.body))
            .with_header("Content-Type", "application/json")
            .with_header("ETag", document.etag)
            .ok()
    }
}

fn apply_options(document: &mut Value, options: &DocumentOptions) -> Result<(), anyhow::Error> {
    document["info"]["title"] = format!("{} API", options.name).into();
    document["servers"] = std::iter::once("/")
        .chain(options.urls.iter().map(|url| url.as_str()))
        .map(|url| json!({ "url": url }))
        .collect();
    document["components"]["securitySchemes"]["cookie"]["name"] =
        options.session_cookie.as_str().into();

    let hidden_paths = compile_hidden_paths(&options.hidden_paths)?;
    let paths = document["paths"]
        .as_object_mut()
        .context("openapi paths missing")?;
    let path_count = paths.len();
    paths.retain(|path, _| {
        options.groups.contains(&ApiDocsGroup::from_path(path))
            && !hidden_paths
                .as_ref()
                .is_some_and(|hidden_paths| hidden_paths.is_match(path))
    });

    if paths.len() != path_count {
        prune_schemas(document);
    }

    Ok(())
}

fn collect_schema_references<'a>(value: &'a Value, references: &mut Vec<&'a str>) {
    match value {
        Value::String(value) => {
            references.extend(value.strip_prefix("#/components/schemas/"));
        }
        Value::Array(values) => {
            for value in values {
                collect_schema_references(value, references);
            }
        }
        Value::Object(values) => {
            for value in values.values() {
                collect_schema_references(value, references);
            }
        }
        _ => {}
    }
}

fn prune_schemas(document: &mut Value) {
    let mut pending = Vec::new();
    collect_schema_references(&document["paths"], &mut pending);

    let schemas = &document["components"]["schemas"];
    let mut reachable = HashSet::new();
    while let Some(name) = pending.pop() {
        if reachable.insert(name.to_string())
            && let Some(schema) = schemas.get(name)
        {
            collect_schema_references(schema, &mut pending);
        }
    }

    if let Some(schemas) = document["components"]["schemas"].as_object_mut() {
        schemas.retain(|name, _| reachable.contains(name));
    }
}

fn not_found() -> Response {
    ApiResponse::error("route not found")
        .with_status(StatusCode::NOT_FOUND)
        .into_response()
}

pub async fn auth(
    state: GetState,
    ip: GetIp,
    cookies: CookieJar,
    matched_path: MatchedPath,
    mut req: Request,
    next: Next,
) -> Result<Response, StatusCode> {
    let access = match state.settings.get_as(|s| s.api_docs.access).await {
        Ok(access) => access,
        Err(err) => return Ok(ApiResponse::from(err).into_response()),
    };

    let mut response = match access {
        ApiDocsAccess::Everyone => next.run(req).await,
        ApiDocsAccess::Disabled => not_found(),
        ApiDocsAccess::Users | ApiDocsAccess::Admins => {
            req.extensions_mut().insert(access);

            let response =
                admin::credential_auth(state, ip, cookies, matched_path, req, next).await?;
            if matches!(
                response.status(),
                StatusCode::UNAUTHORIZED | StatusCode::FORBIDDEN
            ) {
                not_found()
            } else {
                response
            }
        }
    };

    response.headers_mut().insert(
        axum::http::header::CACHE_CONTROL,
        HeaderValue::from_static("private, no-cache"),
    );

    Ok(response)
}

pub async fn admin_auth(
    access: Option<Extension<ApiDocsAccess>>,
    permissions: Option<GetPermissionManager>,
    user: Option<GetUser>,
    req: Request,
    next: Next,
) -> Response {
    let is_admin = permissions.is_some_and(|p| p.admin_api_key_uuid().is_some())
        || user.is_some_and(|user| {
            user.admin
                || user
                    .role
                    .as_ref()
                    .is_some_and(|r| !r.admin_permissions.is_empty())
        });

    if access.is_some_and(|access| access.0 == ApiDocsAccess::Admins) && !is_admin {
        return not_found();
    }

    next.run(req).await
}

/// Restricts a documentation route to the viewers allowed by the `api_docs.access` setting.
pub fn protect(
    state: &State,
    route: axum::routing::MethodRouter<State>,
) -> axum::routing::MethodRouter<State> {
    route
        .route_layer(axum::middleware::from_fn(admin_auth))
        .route_layer(axum::middleware::from_fn_with_state(
            Arc::clone(state),
            auth,
        ))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn options(groups: &[ApiDocsGroup], hidden_paths: &[&str]) -> DocumentOptions {
        DocumentOptions {
            name: "Panel".into(),
            urls: vec!["https://a.com".into(), "https://b.com".into()],
            session_cookie: "session".into(),
            groups: groups.to_vec(),
            hidden_paths: hidden_paths.iter().map(|p| (*p).into()).collect(),
        }
    }

    fn reference(name: &str) -> Value {
        json!({ "$ref": format!("#/components/schemas/{name}") })
    }

    fn document() -> Value {
        json!({
            "openapi": "3.1.0",
            "info": { "title": "original", "version": "1.0.0" },
            "servers": [{ "url": "https://original.com" }],
            "paths": {
                "/api/client/servers": { "get": { "responses": { "200": {
                    "content": { "application/json": { "schema": reference("Server") } }
                } } } },
                "/api/admin/nodes": { "get": { "responses": { "200": {
                    "content": { "application/json": { "schema": reference("Node") } }
                } } } }
            },
            "components": {
                "schemas": {
                    "Server": { "properties": { "owner": reference("User") } },
                    "User": { "properties": {
                        "servers": { "type": "array", "items": reference("Server") }
                    } },
                    "Node": { "properties": { "location": reference("Location") } },
                    "Location": { "properties": { "node": reference("Node") } },
                    "Unreferenced": { "type": "string" }
                },
                "securitySchemes": {
                    "cookie": { "type": "apiKey", "in": "cookie", "name": "original" }
                }
            }
        })
    }

    fn keys(value: &Value) -> Vec<&str> {
        let mut keys = value
            .as_object()
            .unwrap()
            .keys()
            .map(|k| k.as_str())
            .collect::<Vec<_>>();
        keys.sort_unstable();

        keys
    }

    // apply_options
    #[test]
    fn apply_options_only_rewrites_metadata_when_nothing_is_dropped() {
        let mut document = document();
        let original = document.clone();

        apply_options(&mut document, &options(ApiDocsGroup::ALL, &[])).unwrap();

        assert_eq!(document["info"]["title"], "Panel API");
        assert_eq!(
            document["servers"]
                .as_array()
                .unwrap()
                .iter()
                .map(|s| s["url"].as_str().unwrap())
                .collect::<Vec<_>>(),
            ["/", "https://a.com", "https://b.com"]
        );
        assert_eq!(
            document["components"]["securitySchemes"]["cookie"]["name"],
            "session"
        );
        assert_eq!(document["paths"], original["paths"]);
        assert_eq!(
            document["components"]["schemas"],
            original["components"]["schemas"]
        );
    }

    #[test]
    fn apply_options_prunes_schemas_of_dropped_groups_through_cycles() {
        let mut document = document();

        apply_options(&mut document, &options(&[ApiDocsGroup::Client], &[])).unwrap();

        assert_eq!(keys(&document["paths"]), ["/api/client/servers"]);
        assert_eq!(keys(&document["components"]["schemas"]), ["Server", "User"]);
    }

    #[test]
    fn apply_options_drops_hidden_paths_within_allowed_groups() {
        let mut document = document();

        apply_options(
            &mut document,
            &options(ApiDocsGroup::ALL, &["/api/client/**"]),
        )
        .unwrap();

        assert_eq!(keys(&document["paths"]), ["/api/admin/nodes"]);
        assert_eq!(
            keys(&document["components"]["schemas"]),
            ["Location", "Node"]
        );
    }
}
