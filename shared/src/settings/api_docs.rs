use super::{
    ExtensionSettings, SettingsDeserializeExt, SettingsDeserializer, SettingsSerializeExt,
    SettingsSerializer,
};
use serde::{Deserialize, Serialize};
use utoipa::ToSchema;

#[derive(ToSchema, Serialize, Deserialize, Clone, Copy, PartialEq, Eq, Debug)]
#[serde(rename_all = "snake_case")]
pub enum ApiDocsAccess {
    Everyone,
    Users,
    Admins,
    Disabled,
}

#[derive(ToSchema, Serialize, Deserialize, Clone, Copy, PartialEq, Eq, Debug)]
#[serde(rename_all = "snake_case")]
pub enum ApiDocsGroup {
    Auth,
    Client,
    Admin,
    Remote,
    Other,
}

impl ApiDocsGroup {
    pub const ALL: &'static [ApiDocsGroup] = &[
        ApiDocsGroup::Auth,
        ApiDocsGroup::Client,
        ApiDocsGroup::Admin,
        ApiDocsGroup::Remote,
        ApiDocsGroup::Other,
    ];

    pub fn from_path(path: &str) -> Self {
        Self::ALL
            .iter()
            .copied()
            .find(|group| {
                group
                    .path_prefix()
                    .and_then(|prefix| path.strip_prefix(prefix))
                    .is_some_and(|rest| rest.is_empty() || rest.starts_with('/'))
            })
            .unwrap_or(ApiDocsGroup::Other)
    }

    pub const fn path_prefix(self) -> Option<&'static str> {
        match self {
            ApiDocsGroup::Auth => Some("/api/auth"),
            ApiDocsGroup::Client => Some("/api/client"),
            ApiDocsGroup::Admin => Some("/api/admin"),
            ApiDocsGroup::Remote => Some("/api/remote"),
            ApiDocsGroup::Other => None,
        }
    }
}

#[derive(Clone, ToSchema, Serialize, Deserialize)]
pub struct AppSettingsApiDocs {
    pub access: ApiDocsAccess,
    pub groups: Vec<ApiDocsGroup>,
    pub hidden_paths: Vec<compact_str::CompactString>,
}

/// Compiles hidden path patterns into one matcher, `None` when there are none.
///
/// `*` stays within a path segment, `**` crosses segments and `/**` also matches the path before it.
/// Everything else is literal, including `{server}` style parameters.
pub fn compile_hidden_paths(
    patterns: &[compact_str::CompactString],
) -> Result<Option<regex::RegexSet>, regex::Error> {
    if patterns.is_empty() {
        return Ok(None);
    }

    regex::RegexSet::new(patterns.iter().map(|pattern| {
        let pattern = regex::escape(pattern)
            .replace(r"/\*\*", "(?:/.*)?")
            .replace(r"\*\*", ".*")
            .replace(r"\*", "[^/]*");

        format!("^{pattern}$")
    }))
    .map(Some)
}

pub fn validate_hidden_paths(
    patterns: &Option<Vec<compact_str::CompactString>>,
    _context: &(),
) -> Result<(), garde::Error> {
    let Some(patterns) = patterns else {
        return Ok(());
    };

    if let Some(pattern) = patterns.iter().find(|pattern| !pattern.starts_with('/')) {
        return Err(garde::Error::new(format!(
            "path pattern `{pattern}` must start with a slash"
        )));
    }

    compile_hidden_paths(patterns)
        .map_err(|err| garde::Error::new(format!("invalid path patterns: {err}")))?;

    Ok(())
}

#[async_trait::async_trait]
impl SettingsSerializeExt for AppSettingsApiDocs {
    async fn serialize(
        &self,
        serializer: SettingsSerializer,
    ) -> Result<SettingsSerializer, anyhow::Error> {
        Ok(serializer
            .write_raw_setting(
                "access",
                match self.access {
                    ApiDocsAccess::Everyone => "everyone",
                    ApiDocsAccess::Users => "users",
                    ApiDocsAccess::Admins => "admins",
                    ApiDocsAccess::Disabled => "disabled",
                },
            )
            .write_serde_setting("groups", &self.groups)?
            .write_serde_setting("hidden_paths", &self.hidden_paths)?)
    }
}

impl AppSettingsApiDocs {
    #[cfg(test)]
    pub fn mock() -> Self {
        Self {
            access: ApiDocsAccess::Everyone,
            groups: ApiDocsGroup::ALL.to_vec(),
            hidden_paths: Vec::new(),
        }
    }
}

pub struct AppSettingsApiDocsDeserializer;

#[async_trait::async_trait]
impl SettingsDeserializeExt for AppSettingsApiDocsDeserializer {
    async fn deserialize_boxed(
        &self,
        mut deserializer: SettingsDeserializer<'_>,
    ) -> Result<ExtensionSettings, anyhow::Error> {
        Ok(Box::new(AppSettingsApiDocs {
            access: match deserializer.take_raw_setting("access").as_deref() {
                None | Some("everyone") => ApiDocsAccess::Everyone,
                Some("users") => ApiDocsAccess::Users,
                Some("admins") => ApiDocsAccess::Admins,
                Some(_) => ApiDocsAccess::Disabled,
            },
            groups: match deserializer.take_raw_setting("groups") {
                Some(groups) => serde_json::from_str(&groups).unwrap_or_default(),
                None => ApiDocsGroup::ALL.to_vec(),
            },
            hidden_paths: match deserializer.take_raw_setting("hidden_paths") {
                Some(hidden_paths) => {
                    serde_json::from_str(&hidden_paths).unwrap_or_else(|_| vec!["/**".into()])
                }
                None => Vec::new(),
            },
        }))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn hides(pattern: &str, path: &str) -> bool {
        compile_hidden_paths(&[pattern.into()])
            .unwrap()
            .unwrap()
            .is_match(path)
    }

    // ApiDocsGroup::from_path
    #[test]
    fn from_path_matches_whole_segments_only() {
        assert_eq!(
            ApiDocsGroup::from_path("/api/client/servers/{server}"),
            ApiDocsGroup::Client
        );
        assert_eq!(ApiDocsGroup::from_path("/api/admin"), ApiDocsGroup::Admin);
        assert_eq!(
            ApiDocsGroup::from_path("/api/administrators"),
            ApiDocsGroup::Other
        );
        assert_eq!(
            ApiDocsGroup::from_path("/extension/api/admin"),
            ApiDocsGroup::Other
        );
    }

    // compile_hidden_paths
    #[test]
    fn compile_hidden_paths_is_none_without_patterns() {
        assert!(compile_hidden_paths(&[]).unwrap().is_none());
    }

    #[test]
    fn compile_hidden_paths_matches_the_entire_path() {
        assert!(hides("/api/admin", "/api/admin"));
        assert!(!hides("/api/admin", "/api/admin/nodes"));
        assert!(!hides("/api/admin", "/v2/api/admin"));
    }

    #[test]
    fn compile_hidden_paths_single_star_stays_in_one_segment() {
        assert!(hides("/api/*/nodes", "/api/admin/nodes"));
        assert!(!hides("/api/*/nodes", "/api/admin/locations/nodes"));
    }

    #[test]
    fn compile_hidden_paths_double_star_includes_the_parent_path() {
        assert!(hides("/api/admin/**", "/api/admin"));
        assert!(hides("/api/admin/**", "/api/admin/nodes/{node}"));
        assert!(!hides("/api/admin/**", "/api/administrators"));
        assert!(hides("/api/**/files", "/api/files"));
        assert!(hides("/api/**/files", "/api/client/servers/files"));
        assert!(!hides("/api/**/files", "/api/client/myfiles"));
    }

    #[test]
    fn compile_hidden_paths_treats_regex_syntax_literally() {
        assert!(hides("/api/{server}/a.b", "/api/{server}/a.b"));
        assert!(!hides("/api/{server}/a.b", "/api/{server}/axb"));
    }

    // validate_hidden_paths
    #[test]
    fn validate_hidden_paths_requires_a_leading_slash_on_every_pattern() {
        assert!(validate_hidden_paths(&None, &()).is_ok());
        assert!(validate_hidden_paths(&Some(vec!["/api/**".into()]), &()).is_ok());
        assert!(
            validate_hidden_paths(&Some(vec!["/api/**".into(), "api/admin".into()]), &()).is_err()
        );
    }
}
