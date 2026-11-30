//! Modrinth-backed extension discovery and installation.
//!
//! Admins can search Modrinth, list a project's versions, and install a
//! `.c7s.zip` version file straight onto the panel. Downloads are restricted to
//! Modrinth's CDN over HTTPS and verified against the sha512 Modrinth publishes
//! before being handed to the same staging/install path used by manual uploads.

use super::State;
use utoipa_axum::{router::OpenApiRouter, routes};

pub const MODRINTH_API_BASE: &str = "https://api.modrinth.com/v2";
pub const MODRINTH_CDN_PREFIX: &str = "https://cdn.modrinth.com/";
pub const EXTENSION_FILE_SUFFIX: &str = ".c7s.zip";
/// Upper bound on a downloaded extension archive.
pub const MAX_EXTENSION_BYTES: u64 = 256 * 1024 * 1024;

pub fn user_agent() -> String {
    format!("calagopus-panel/{}", env!("CARGO_PKG_VERSION"))
}

/// Returns the Modrinth file that carries a calagopus extension, preferring the
/// primary file when several match.
pub fn pick_extension_file(files: &[modrinth_types::File]) -> Option<&modrinth_types::File> {
    let matching = files.iter().filter(|f| {
        f.filename
            .to_ascii_lowercase()
            .ends_with(EXTENSION_FILE_SUFFIX)
    });

    let mut first = None;
    for file in matching {
        if file.primary {
            return Some(file);
        }
        first.get_or_insert(file);
    }
    first
}

pub mod modrinth_types {
    use serde::{Deserialize, Serialize};
    use utoipa::ToSchema;

    #[derive(Deserialize, Serialize, Clone, Debug)]
    pub struct Hashes {
        #[serde(default)]
        pub sha512: Option<String>,
    }

    #[derive(Deserialize, Serialize, Clone, Debug)]
    pub struct File {
        pub url: String,
        pub filename: String,
        pub primary: bool,
        pub size: u64,
        pub hashes: Hashes,
    }

    #[derive(Deserialize, Serialize, Clone, Debug)]
    pub struct Version {
        pub id: String,
        pub project_id: String,
        pub name: String,
        pub version_number: String,
        pub date_published: String,
        #[serde(default)]
        pub game_versions: Vec<String>,
        #[serde(default)]
        pub loaders: Vec<String>,
        pub files: Vec<File>,
    }

    #[derive(Deserialize, Serialize, Clone, Debug, ToSchema)]
    pub struct SearchHit {
        pub project_id: String,
        pub slug: String,
        pub title: String,
        pub description: String,
        pub author: String,
        pub downloads: u64,
        pub project_type: String,
        pub icon_url: Option<String>,
    }

    #[derive(Deserialize, Serialize, Clone, Debug, ToSchema)]
    pub struct SearchResponse {
        pub hits: Vec<SearchHit>,
        pub offset: u64,
        pub limit: u64,
        pub total_hits: u64,
    }

    #[derive(ToSchema, Serialize, Clone, Debug)]
    pub struct InstallableVersion {
        pub id: String,
        pub name: String,
        pub version_number: String,
        pub date_published: String,
        pub game_versions: Vec<String>,
        pub loaders: Vec<String>,
        /// Filename of the `.c7s.zip` that would be installed.
        pub extension_file: String,
        pub extension_file_size: u64,
    }
}

mod search {
    use super::{MODRINTH_API_BASE, modrinth_types::SearchResponse, user_agent};
    use axum::{extract::Query, http::StatusCode};
    use serde::{Deserialize, Serialize};
    use shared::{
        GetState,
        models::user::GetPermissionManager,
        response::{ApiResponse, ApiResponseResult},
    };
    use utoipa::ToSchema;

    #[derive(Deserialize)]
    pub struct Params {
        #[serde(default)]
        query: String,
        #[serde(default)]
        offset: u32,
        #[serde(default = "default_limit")]
        limit: u32,
        /// Optional raw Modrinth facets JSON, e.g. `[["project_type:mod"]]`.
        #[serde(default)]
        facets: Option<String>,
    }

    fn default_limit() -> u32 {
        20
    }

    #[derive(ToSchema, Serialize)]
    struct Response {
        #[schema(inline)]
        search: SearchResponse,
    }

    #[utoipa::path(get, path = "/search", responses(
        (status = OK, body = inline(Response)),
    ), params(
        ("query" = String, Query, description = "Search text.", example = "essentials"),
        ("offset" = u32, Query, description = "Pagination offset.", example = "0"),
        ("limit" = u32, Query, description = "Max results (1-100).", example = "20"),
        ("facets" = Option<String>, Query, description = "Raw Modrinth facets JSON.", example = "[[\"project_type:mod\"]]"),
    ))]
    pub async fn route(
        state: GetState,
        permissions: GetPermissionManager,
        Query(params): Query<Params>,
    ) -> ApiResponseResult {
        state.ensure_extension_management()?;
        permissions.has_admin_permission("extensions.manage")?;

        let limit = params.limit.clamp(1, 100);
        let mut query: Vec<(&str, String)> = vec![
            ("query", params.query),
            ("offset", params.offset.to_string()),
            ("limit", limit.to_string()),
        ];
        if let Some(facets) = params.facets {
            query.push(("facets", facets));
        }

        let response = match state
            .client
            .get(format!("{MODRINTH_API_BASE}/search"))
            .header(reqwest::header::USER_AGENT, user_agent())
            .query(&query)
            .send()
            .await
            .and_then(|r| r.error_for_status())
        {
            Ok(response) => response,
            Err(err) => {
                tracing::warn!("modrinth search failed: {:?}", err);
                return ApiResponse::error("failed to query modrinth")
                    .with_status(StatusCode::BAD_GATEWAY)
                    .ok();
            }
        };

        let search: SearchResponse = match response.json().await {
            Ok(search) => search,
            Err(err) => {
                tracing::warn!("failed to parse modrinth search response: {:?}", err);
                return ApiResponse::error("failed to parse modrinth response")
                    .with_status(StatusCode::BAD_GATEWAY)
                    .ok();
            }
        };

        ApiResponse::new_serialized(Response { search }).ok()
    }
}

mod versions {
    use super::{
        MODRINTH_API_BASE, modrinth_types::InstallableVersion, modrinth_types::Version,
        pick_extension_file, user_agent,
    };
    use axum::{extract::Path, http::StatusCode};
    use serde::Serialize;
    use shared::{
        GetState,
        models::user::GetPermissionManager,
        response::{ApiResponse, ApiResponseResult},
    };
    use utoipa::ToSchema;

    #[derive(ToSchema, Serialize)]
    struct Response {
        /// Only versions that carry an installable `.c7s.zip` file.
        #[schema(inline)]
        versions: Vec<InstallableVersion>,
    }

    #[utoipa::path(get, path = "/projects/{slug}/versions", responses(
        (status = OK, body = inline(Response)),
    ), params(
        ("slug" = String, Path, description = "Modrinth project slug or id.", example = "essentials"),
    ))]
    pub async fn route(
        state: GetState,
        permissions: GetPermissionManager,
        Path(slug): Path<String>,
    ) -> ApiResponseResult {
        state.ensure_extension_management()?;
        permissions.has_admin_permission("extensions.manage")?;

        let versions: Vec<Version> = match state
            .client
            .get(format!("{MODRINTH_API_BASE}/project/{slug}/version"))
            .header(reqwest::header::USER_AGENT, user_agent())
            .send()
            .await
            .and_then(|r| r.error_for_status())
        {
            Ok(response) => match response.json().await {
                Ok(versions) => versions,
                Err(err) => {
                    tracing::warn!("failed to parse modrinth versions: {:?}", err);
                    return ApiResponse::error("failed to parse modrinth response")
                        .with_status(StatusCode::BAD_GATEWAY)
                        .ok();
                }
            },
            Err(err) => {
                tracing::warn!("modrinth versions lookup failed: {:?}", err);
                return ApiResponse::error("failed to fetch versions from modrinth")
                    .with_status(StatusCode::BAD_GATEWAY)
                    .ok();
            }
        };

        let versions = versions
            .into_iter()
            .filter_map(|v| {
                let file = pick_extension_file(&v.files)?;
                Some(InstallableVersion {
                    id: v.id,
                    name: v.name,
                    version_number: v.version_number,
                    date_published: v.date_published,
                    game_versions: v.game_versions,
                    loaders: v.loaders,
                    extension_file: file.filename.clone(),
                    extension_file_size: file.size,
                })
            })
            .collect();

        ApiResponse::new_serialized(Response { versions }).ok()
    }
}

mod install {
    use super::{
        MAX_EXTENSION_BYTES, MODRINTH_API_BASE, MODRINTH_CDN_PREFIX, modrinth_types::Version,
        pick_extension_file, user_agent,
    };
    use axum::{extract::Query, http::StatusCode};
    use compact_str::ToCompactString;
    use serde::{Deserialize, Serialize};
    use sha2::{Digest, Sha512};
    use shared::{
        GetState,
        extensions::PendingExtension,
        models::{admin_activity::GetAdminActivityLogger, user::GetPermissionManager},
        response::{ApiResponse, ApiResponseResult},
    };
    use utoipa::ToSchema;

    #[derive(Deserialize, ToSchema)]
    pub struct Body {
        /// Modrinth version id, as returned by the versions endpoint.
        version_id: String,
    }

    #[derive(Deserialize)]
    pub struct Params {
        #[serde(default)]
        accept_license: bool,
    }

    #[derive(ToSchema, Serialize)]
    struct Response {
        extension: PendingExtension,
        needs_license_acceptance: bool,
    }

    #[utoipa::path(put, path = "/install", responses(
        (status = OK, body = inline(Response)),
    ), params(
        (
            "accept_license" = bool, Query,
            description = "Whether to accept the extension's license (if there is one).",
            example = "true",
        ),
    ))]
    pub async fn route(
        state: GetState,
        permissions: GetPermissionManager,
        activity_logger: GetAdminActivityLogger,
        Query(params): Query<Params>,
        axum::Json(body): axum::Json<Body>,
    ) -> ApiResponseResult {
        state.ensure_extension_management()?;
        permissions.has_admin_permission("extensions.manage")?;

        let version: Version = match state
            .client
            .get(format!("{MODRINTH_API_BASE}/version/{}", body.version_id))
            .header(reqwest::header::USER_AGENT, user_agent())
            .send()
            .await
            .and_then(|r| r.error_for_status())
        {
            Ok(response) => match response.json().await {
                Ok(version) => version,
                Err(_) => {
                    return ApiResponse::error("failed to parse modrinth response")
                        .with_status(StatusCode::BAD_GATEWAY)
                        .ok();
                }
            },
            Err(_) => {
                return ApiResponse::error("modrinth version not found")
                    .with_status(StatusCode::NOT_FOUND)
                    .ok();
            }
        };

        let Some(file) = pick_extension_file(&version.files) else {
            return ApiResponse::error("this modrinth version has no calagopus extension file")
                .with_status(StatusCode::BAD_REQUEST)
                .ok();
        };

        if !file.url.starts_with(MODRINTH_CDN_PREFIX) {
            return ApiResponse::error("refusing to download from a non-modrinth host")
                .with_status(StatusCode::BAD_REQUEST)
                .ok();
        }

        if file.size > MAX_EXTENSION_BYTES {
            return ApiResponse::error("extension archive is too large")
                .with_status(StatusCode::PAYLOAD_TOO_LARGE)
                .ok();
        }

        let download = match state
            .client
            .get(file.url.as_str())
            .header(reqwest::header::USER_AGENT, user_agent())
            .send()
            .await
            .and_then(|r| r.error_for_status())
        {
            Ok(response) => response,
            Err(err) => {
                tracing::warn!("modrinth download failed: {:?}", err);
                return ApiResponse::error("failed to download extension from modrinth")
                    .with_status(StatusCode::BAD_GATEWAY)
                    .ok();
            }
        };

        let bytes = match download.bytes().await {
            Ok(bytes) => bytes,
            Err(err) => {
                tracing::warn!("modrinth download interrupted: {:?}", err);
                return ApiResponse::error("failed to download extension from modrinth")
                    .with_status(StatusCode::BAD_GATEWAY)
                    .ok();
            }
        };

        if bytes.len() as u64 > MAX_EXTENSION_BYTES {
            return ApiResponse::error("extension archive is too large")
                .with_status(StatusCode::PAYLOAD_TOO_LARGE)
                .ok();
        }

        // Verify integrity against the hash Modrinth publishes for this file.
        match file.hashes.sha512.as_deref() {
            Some(expected) => {
                let actual = hex::encode(Sha512::digest(&bytes));
                if !actual.eq_ignore_ascii_case(expected) {
                    tracing::error!("modrinth sha512 mismatch for {}", file.filename);
                    return ApiResponse::error("downloaded extension failed integrity check")
                        .with_status(StatusCode::BAD_GATEWAY)
                        .ok();
                }
            }
            None => {
                return ApiResponse::error("modrinth did not provide a hash for this file")
                    .with_status(StatusCode::BAD_GATEWAY)
                    .ok();
            }
        }

        let mut reader: &[u8] = &bytes;
        let staged = match shared::heavy::stage_extension(&mut reader).await {
            Ok(staged) => staged,
            Err(err) => {
                let (err, status) = shared::response::extract_readable_message(&err)
                    .unwrap_or_else(|| (err.to_string(), StatusCode::BAD_REQUEST));

                return ApiResponse::error(format!("failed to process extension archive: {err}"))
                    .with_status(status)
                    .ok();
            }
        };

        if let Err(err) = staged
            .distr
            .metadata_toml
            .check_panel_version(Some(&shared::heavy::build_target_version().await))
        {
            return ApiResponse::error(format!("extension {err}"))
                .with_status(StatusCode::BAD_REQUEST)
                .ok();
        }

        let pending = |distr: &shared::extensions::distr::ExtensionDistrFile| PendingExtension {
            package_name: distr.metadata_toml.package_name.to_compact_string(),
            metadata_toml: distr.metadata_toml.clone(),
            description: distr.cargo_toml.package.description.clone().into(),
            authors: distr
                .cargo_toml
                .package
                .authors
                .iter()
                .cloned()
                .map(|a| a.into())
                .collect(),
            version: distr.cargo_toml.package.version.clone(),
        };

        if staged.distr.metadata_toml.license_text.is_some() && !params.accept_license {
            return ApiResponse::new_serialized(Response {
                extension: pending(&staged.distr),
                needs_license_acceptance: true,
            })
            .ok();
        }

        let distr = match staged.install().await {
            Ok(distr) => distr,
            Err(err) => {
                tracing::error!("failed to install extension from modrinth: {:?}", err);

                return ApiResponse::error("failed to install extension")
                    .with_status(StatusCode::INTERNAL_SERVER_ERROR)
                    .ok();
            }
        };

        activity_logger
            .log(
                "extension:modrinth_install",
                serde_json::json!({
                    "package_name": distr.metadata_toml.package_name,
                    "name": distr.metadata_toml.name,
                    "version": distr.cargo_toml.package.version,
                    "modrinth_version_id": version.id,
                    "modrinth_project_id": version.project_id,
                    "modrinth_version_number": version.version_number,
                }),
            )
            .await;

        ApiResponse::new_serialized(Response {
            extension: pending(&distr),
            needs_license_acceptance: false,
        })
        .ok()
    }
}

pub fn router(state: &State) -> OpenApiRouter<State> {
    OpenApiRouter::new()
        .routes(routes!(search::route))
        .routes(routes!(versions::route))
        .routes(routes!(install::route))
        .with_state(state.clone())
}
