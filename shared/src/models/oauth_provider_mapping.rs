use crate::{
    models::{InsertQueryBuilder, UpdateQueryBuilder},
    prelude::*,
};
use compact_str::ToCompactString;
use garde::Validate;
use serde::{Deserialize, Serialize};
use sqlx::{Row, postgres::PgRow};
use std::{
    collections::{BTreeMap, HashSet},
    sync::{Arc, LazyLock},
};
use utoipa::ToSchema;

#[derive(ToSchema, Validate, Serialize, Deserialize, Clone)]
#[serde(tag = "type", rename_all = "snake_case")]
#[schema(no_recursion)]
pub enum OAuthProviderMappingMatcher {
    None,
    Never,
    And {
        #[garde(dive)]
        matchers: Vec<OAuthProviderMappingMatcher>,
    },
    Or {
        #[garde(dive)]
        matchers: Vec<OAuthProviderMappingMatcher>,
    },
    Not {
        #[garde(dive)]
        matcher: Box<OAuthProviderMappingMatcher>,
    },
    Scopes {
        #[garde(length(max = 255), inner(length(max = 255)))]
        #[schema(max_length = 255)]
        scopes: Vec<compact_str::CompactString>,
    },
    FieldExists {
        #[garde(length(chars, min = 1, max = 64))]
        #[schema(min_length = 1, max_length = 64)]
        #[serde(default)]
        source: Option<compact_str::CompactString>,
        #[garde(
            length(chars, min = 1, max = 255),
            custom(crate::utils::validate_json_path)
        )]
        #[schema(min_length = 1, max_length = 255)]
        path: String,
    },
    FieldEquals {
        #[garde(length(chars, min = 1, max = 64))]
        #[schema(min_length = 1, max_length = 64)]
        #[serde(default)]
        source: Option<compact_str::CompactString>,
        #[garde(
            length(chars, min = 1, max = 255),
            custom(crate::utils::validate_json_path)
        )]
        #[schema(min_length = 1, max_length = 255)]
        path: String,
        #[garde(length(max = 255))]
        #[schema(max_length = 255)]
        equals: compact_str::CompactString,
    },
    FieldContains {
        #[garde(length(chars, min = 1, max = 64))]
        #[schema(min_length = 1, max_length = 64)]
        #[serde(default)]
        source: Option<compact_str::CompactString>,
        #[garde(
            length(chars, min = 1, max = 255),
            custom(crate::utils::validate_json_path)
        )]
        #[schema(min_length = 1, max_length = 255)]
        path: String,
        #[garde(length(max = 255))]
        #[schema(max_length = 255)]
        contains: compact_str::CompactString,
    },
    FieldStartsWith {
        #[garde(length(chars, min = 1, max = 64))]
        #[schema(min_length = 1, max_length = 64)]
        #[serde(default)]
        source: Option<compact_str::CompactString>,
        #[garde(
            length(chars, min = 1, max = 255),
            custom(crate::utils::validate_json_path)
        )]
        #[schema(min_length = 1, max_length = 255)]
        path: String,
        #[garde(length(max = 255))]
        #[schema(max_length = 255)]
        starts_with: compact_str::CompactString,
    },
    FieldEndsWith {
        #[garde(length(chars, min = 1, max = 64))]
        #[schema(min_length = 1, max_length = 64)]
        #[serde(default)]
        source: Option<compact_str::CompactString>,
        #[garde(
            length(chars, min = 1, max = 255),
            custom(crate::utils::validate_json_path)
        )]
        #[schema(min_length = 1, max_length = 255)]
        path: String,
        #[garde(length(max = 255))]
        #[schema(max_length = 255)]
        ends_with: compact_str::CompactString,
    },
}

impl OAuthProviderMappingMatcher {
    pub const MAX_NESTING_DEPTH: usize = 3;

    fn nested_within_limit(&self, depth: usize) -> bool {
        match self {
            OAuthProviderMappingMatcher::And { matchers }
            | OAuthProviderMappingMatcher::Or { matchers } => {
                depth < Self::MAX_NESTING_DEPTH
                    && matchers.iter().all(|m| m.nested_within_limit(depth + 1))
            }
            OAuthProviderMappingMatcher::Not { matcher } => {
                depth < Self::MAX_NESTING_DEPTH && matcher.nested_within_limit(depth + 1)
            }
            _ => true,
        }
    }

    pub fn validate_nesting(value: &Self, _context: &()) -> garde::Result {
        if value.nested_within_limit(0) {
            Ok(())
        } else {
            Err(garde::Error::new(format!(
                "matcher may not nest groups more than {} levels deep",
                Self::MAX_NESTING_DEPTH
            )))
        }
    }

    pub fn validate_optional_nesting(value: &Option<Self>, context: &()) -> garde::Result {
        match value {
            Some(matcher) => Self::validate_nesting(matcher, context),
            None => Ok(()),
        }
    }

    fn query_nodes<'a>(
        info: &'a super::oauth_provider::OAuthProviderInfo,
        source: Option<&str>,
        path: &str,
    ) -> Vec<&'a serde_json::Value> {
        let Some(value) = info.source(source) else {
            return Vec::new();
        };

        match serde_json_path::JsonPath::parse(path) {
            Ok(path) => path.query(value).all(),
            Err(err) => {
                tracing::warn!(
                    path,
                    "failed to parse oauth provider mapping matcher path: {err}"
                );

                Vec::new()
            }
        }
    }

    fn node_equals_str(node: &serde_json::Value, expected: &str) -> bool {
        match node {
            serde_json::Value::String(value) => value == expected,
            node => node.to_compact_string() == expected,
        }
    }

    fn node_string(node: &serde_json::Value) -> compact_str::CompactString {
        match node {
            serde_json::Value::String(value) => value.to_compact_string(),
            node => node.to_compact_string(),
        }
    }

    pub fn matches(
        &self,
        granted_scopes: &[compact_str::CompactString],
        info: &super::oauth_provider::OAuthProviderInfo,
    ) -> bool {
        match self {
            OAuthProviderMappingMatcher::None => true,
            OAuthProviderMappingMatcher::Never => false,
            OAuthProviderMappingMatcher::And { matchers } => {
                matchers.iter().all(|m| m.matches(granted_scopes, info))
            }
            OAuthProviderMappingMatcher::Or { matchers } => {
                matchers.iter().any(|m| m.matches(granted_scopes, info))
            }
            OAuthProviderMappingMatcher::Not { matcher } => !matcher.matches(granted_scopes, info),
            OAuthProviderMappingMatcher::Scopes { scopes } => {
                scopes.iter().all(|scope| granted_scopes.contains(scope))
            }
            OAuthProviderMappingMatcher::FieldExists { source, path } => {
                !Self::query_nodes(info, source.as_deref(), path).is_empty()
            }
            OAuthProviderMappingMatcher::FieldEquals {
                source,
                path,
                equals,
            } => Self::query_nodes(info, source.as_deref(), path)
                .into_iter()
                .any(|node| Self::node_equals_str(node, equals)),
            OAuthProviderMappingMatcher::FieldContains {
                source,
                path,
                contains,
            } => Self::query_nodes(info, source.as_deref(), path)
                .into_iter()
                .any(|node| match node {
                    serde_json::Value::Array(values) => values
                        .iter()
                        .any(|value| Self::node_equals_str(value, contains)),
                    node => Self::node_string(node).contains(contains.as_str()),
                }),
            OAuthProviderMappingMatcher::FieldStartsWith {
                source,
                path,
                starts_with,
            } => Self::query_nodes(info, source.as_deref(), path)
                .into_iter()
                .any(|node| Self::node_string(node).starts_with(starts_with.as_str())),
            OAuthProviderMappingMatcher::FieldEndsWith {
                source,
                path,
                ends_with,
            } => Self::query_nodes(info, source.as_deref(), path)
                .into_iter()
                .any(|node| Self::node_string(node).ends_with(ends_with.as_str())),
        }
    }
}

#[derive(ToSchema, Validate, Serialize, Deserialize, Clone)]
#[serde(tag = "type", rename_all = "snake_case")]
pub enum OAuthProviderMappingType {
    Role {
        #[garde(skip)]
        role_uuid: uuid::Uuid,
        #[garde(skip)]
        #[serde(default)]
        revoke_unmatched: bool,
    },
    ServerSubuser {
        #[garde(skip)]
        server_uuid: uuid::Uuid,
        #[garde(custom(crate::permissions::validate_server_permissions))]
        permissions: Vec<compact_str::CompactString>,
        #[garde(skip)]
        ignored_files: Vec<compact_str::CompactString>,
        #[garde(skip)]
        #[serde(default)]
        revoke_unmatched: bool,
    },
    TeamMember {
        #[garde(skip)]
        team_uuid: uuid::Uuid,
        #[garde(skip)]
        preset_uuid: uuid::Uuid,
        #[garde(skip)]
        #[serde(default)]
        management: Vec<super::team_member::TeamMemberManagement>,
        #[garde(skip)]
        #[serde(default)]
        revoke_unmatched: bool,
    },
}

impl OAuthProviderMappingType {
    /// Whether `permissions` holds every permission this mapping hands out, so a delegated
    /// operator cannot grant more through a provider than they have themselves. A mapping to a
    /// role that no longer exists grants nothing. A subuser mapping writes, and with
    /// `revoke_unmatched` deletes, subusers on its server, so it needs the same access to that
    /// server as the client subuser routes. A team member mapping only automates what
    /// `teams.update` already allows, so it needs that permission and a team owner the caller may
    /// modify.
    pub async fn is_within_permissions_of(
        &self,
        database: &crate::database::Database,
        permissions: &super::user::PermissionManager,
    ) -> Result<bool, crate::database::DatabaseError> {
        Ok(match self {
            OAuthProviderMappingType::Role { role_uuid, .. } => {
                match super::role::Role::by_uuid_optional(database, *role_uuid).await? {
                    Some(role) => {
                        permissions.can_grant(&role.admin_permissions, &role.server_permissions)
                    }
                    None => true,
                }
            }
            OAuthProviderMappingType::ServerSubuser {
                server_uuid,
                permissions: subuser_permissions,
                ignored_files,
                revoke_unmatched,
            } => {
                let Some(server) = super::server::Server::by_user_identifier(
                    database,
                    permissions,
                    &server_uuid.to_string(),
                )
                .await?
                else {
                    return Ok(false);
                };

                let permissions = permissions.for_server(&server);

                permissions
                    .missing_server_permission(subuser_permissions)
                    .is_none()
                    && server
                        .subuser_ignored_files
                        .as_ref()
                        .is_none_or(|own| ignored_files.ends_with(own))
                    && permissions.has_server_permission("subusers.create").is_ok()
                    && permissions.has_server_permission("subusers.update").is_ok()
                    && (!revoke_unmatched
                        || permissions.has_server_permission("subusers.delete").is_ok())
            }
            OAuthProviderMappingType::TeamMember { team_uuid, .. } => {
                permissions.has_admin_permission("teams.update").is_ok()
                    && super::team::Team::by_uuid_optional(database, *team_uuid)
                        .await?
                        .is_none_or(|team| permissions.can_modify_user(&team.owner).is_ok())
            }
        })
    }

    pub fn revoke_unmatched(&self) -> bool {
        match self {
            OAuthProviderMappingType::Role {
                revoke_unmatched, ..
            }
            | OAuthProviderMappingType::ServerSubuser {
                revoke_unmatched, ..
            }
            | OAuthProviderMappingType::TeamMember {
                revoke_unmatched, ..
            } => *revoke_unmatched,
        }
    }
}

#[derive(Serialize, Deserialize, Clone)]
pub struct OAuthProviderMapping {
    pub uuid: uuid::Uuid,
    pub oauth_provider: Fetchable<super::oauth_provider::OAuthProvider>,

    pub name: Option<compact_str::CompactString>,
    pub matcher: OAuthProviderMappingMatcher,
    pub mapping: OAuthProviderMappingType,

    pub created: chrono::NaiveDateTime,

    extension_data: super::ModelExtensionData,
}

impl BaseModel for OAuthProviderMapping {
    const NAME: &'static str = "oauth_provider_mapping";
    const TABLE: &'static str = "oauth_provider_mappings";

    fn get_extension_list() -> &'static super::ModelExtensionList {
        static EXTENSIONS: LazyLock<super::ModelExtensionList> =
            LazyLock::new(|| parking_lot::RwLock::new(Vec::new()));

        &EXTENSIONS
    }

    fn get_extension_data(&self) -> &super::ModelExtensionData {
        &self.extension_data
    }

    #[inline]
    fn base_columns(prefix: Option<&str>) -> BTreeMap<&'static str, compact_str::CompactString> {
        let prefix = prefix.unwrap_or_default();

        BTreeMap::from([
            (
                "oauth_provider_mappings.uuid",
                compact_str::format_compact!("{prefix}uuid"),
            ),
            (
                "oauth_provider_mappings.oauth_provider_uuid",
                compact_str::format_compact!("{prefix}oauth_provider_uuid"),
            ),
            (
                "oauth_provider_mappings.name",
                compact_str::format_compact!("{prefix}name"),
            ),
            (
                "oauth_provider_mappings.matcher",
                compact_str::format_compact!("{prefix}matcher"),
            ),
            (
                "oauth_provider_mappings.mapping",
                compact_str::format_compact!("{prefix}mapping"),
            ),
            (
                "oauth_provider_mappings.created",
                compact_str::format_compact!("{prefix}created"),
            ),
        ])
    }

    #[inline]
    fn map(prefix: Option<&str>, row: &PgRow) -> Result<Self, crate::database::DatabaseError> {
        let prefix = prefix.unwrap_or_default();

        Ok(Self {
            uuid: row.try_get(compact_str::format_compact!("{prefix}uuid").as_str())?,
            oauth_provider: super::oauth_provider::OAuthProvider::get_fetchable(
                row.try_get(compact_str::format_compact!("{prefix}oauth_provider_uuid").as_str())?,
            ),
            name: row.try_get(compact_str::format_compact!("{prefix}name").as_str())?,
            matcher: row
                .try_get::<sqlx::types::Json<_>, _>(
                    compact_str::format_compact!("{prefix}matcher").as_str(),
                )?
                .0,
            mapping: row
                .try_get::<sqlx::types::Json<_>, _>(
                    compact_str::format_compact!("{prefix}mapping").as_str(),
                )?
                .0,
            created: row.try_get(compact_str::format_compact!("{prefix}created").as_str())?,
            extension_data: Self::map_extensions(prefix, row)?,
        })
    }
}

impl OAuthProviderMapping {
    pub async fn by_oauth_provider_uuid_uuid(
        database: &crate::database::Database,
        oauth_provider_uuid: uuid::Uuid,
        uuid: uuid::Uuid,
    ) -> Result<Option<Self>, crate::database::DatabaseError> {
        let row = sqlx::query(sqlx::AssertSqlSafe(format!(
            r#"
            SELECT {}
            FROM oauth_provider_mappings
            WHERE oauth_provider_mappings.oauth_provider_uuid = $1 AND oauth_provider_mappings.uuid = $2
            "#,
            Self::columns_sql(None)
        )))
        .bind(oauth_provider_uuid)
        .bind(uuid)
        .fetch_optional(database.read())
        .await?;

        row.try_map(|row| Self::map(None, &row))
    }

    pub async fn by_oauth_provider_uuid_with_pagination(
        database: &crate::database::Database,
        oauth_provider_uuid: uuid::Uuid,
        page: i64,
        per_page: i64,
    ) -> Result<super::Pagination<Self>, crate::database::DatabaseError> {
        super::PaginatedQueryBuilder::new(
            Self::columns_sql(None),
            r#"
            FROM oauth_provider_mappings
            WHERE oauth_provider_mappings.oauth_provider_uuid = $1
            "#,
            "oauth_provider_mappings.created, oauth_provider_mappings.uuid",
        )
        .bind(oauth_provider_uuid)
        .fetch(database, page, per_page)
        .await
    }

    pub async fn all_by_oauth_provider_uuid(
        database: &crate::database::Database,
        oauth_provider_uuid: uuid::Uuid,
    ) -> Result<Vec<Self>, crate::database::DatabaseError> {
        let rows = sqlx::query(sqlx::AssertSqlSafe(format!(
            r#"
            SELECT {}
            FROM oauth_provider_mappings
            WHERE oauth_provider_mappings.oauth_provider_uuid = $1
            ORDER BY oauth_provider_mappings.created, oauth_provider_mappings.uuid
            "#,
            Self::columns_sql(None)
        )))
        .bind(oauth_provider_uuid)
        .fetch_all(database.read())
        .await?;

        rows.into_iter()
            .map(|row| Self::map(None, &row))
            .try_collect_vec()
    }

    pub async fn apply_for_user(
        state: &crate::State,
        oauth_provider_uuid: uuid::Uuid,
        user_uuid: uuid::Uuid,
        granted_scopes: &[compact_str::CompactString],
        info: &super::oauth_provider::OAuthProviderInfo,
    ) -> Result<(), crate::database::DatabaseError> {
        let mappings =
            Self::all_by_oauth_provider_uuid(&state.database, oauth_provider_uuid).await?;
        let (matched, unmatched): (Vec<Self>, Vec<Self>) = mappings
            .into_iter()
            .partition(|mapping| mapping.matcher.matches(granted_scopes, info));
        if matched.is_empty() && !unmatched.iter().any(|m| m.mapping.revoke_unmatched()) {
            return Ok(());
        }

        let mut user = match super::user::User::by_uuid_optional(&state.database, user_uuid).await?
        {
            Some(user) => user,
            None => return Ok(()),
        };

        let matched_role_uuids = matched
            .iter()
            .filter_map(|mapping| match &mapping.mapping {
                OAuthProviderMappingType::Role { role_uuid, .. } => Some(*role_uuid),
                _ => None,
            })
            .collect::<Vec<_>>();
        let matched_server_uuids = matched
            .iter()
            .filter_map(|mapping| match &mapping.mapping {
                OAuthProviderMappingType::ServerSubuser { server_uuid, .. } => Some(*server_uuid),
                _ => None,
            })
            .collect::<Vec<_>>();
        let matched_team_uuids = matched
            .iter()
            .filter_map(|mapping| match &mapping.mapping {
                OAuthProviderMappingType::TeamMember { team_uuid, .. } => Some(*team_uuid),
                _ => None,
            })
            .collect::<Vec<_>>();

        for mapping in matched {
            if let Err(err) = mapping.apply(state, &mut user).await {
                tracing::warn!(
                    mapping = %mapping.uuid,
                    user = %user.uuid,
                    "failed to apply oauth provider mapping: {:#?}",
                    err
                );
            }
        }

        for mapping in unmatched {
            if !mapping.mapping.revoke_unmatched() {
                continue;
            }

            match &mapping.mapping {
                OAuthProviderMappingType::Role { role_uuid, .. }
                    if matched_role_uuids.contains(role_uuid) =>
                {
                    continue;
                }
                OAuthProviderMappingType::ServerSubuser { server_uuid, .. }
                    if matched_server_uuids.contains(server_uuid) =>
                {
                    continue;
                }
                OAuthProviderMappingType::TeamMember { team_uuid, .. }
                    if matched_team_uuids.contains(team_uuid) =>
                {
                    continue;
                }
                _ => {}
            }

            if let Err(err) = mapping.revert(state, &mut user).await {
                tracing::warn!(
                    mapping = %mapping.uuid,
                    user = %user.uuid,
                    "failed to revert oauth provider mapping: {:#?}",
                    err
                );
            }
        }

        Ok(())
    }

    async fn apply(
        &self,
        state: &crate::State,
        user: &mut super::user::User,
    ) -> Result<(), crate::database::DatabaseError> {
        match &self.mapping {
            OAuthProviderMappingType::Role { role_uuid, .. } => {
                if super::role::Role::by_uuid_optional_cached(&state.database, *role_uuid)
                    .await?
                    .is_none()
                {
                    return Ok(());
                }

                user.update(
                    state,
                    super::user::UpdateUserOptions {
                        role_uuid: Some(Some(*role_uuid)),
                        ..Default::default()
                    },
                )
                .await
            }
            OAuthProviderMappingType::ServerSubuser {
                server_uuid,
                permissions,
                ignored_files,
                ..
            } => {
                let server = match super::server::Server::by_uuid_optional_cached(
                    &state.database,
                    *server_uuid,
                )
                .await?
                {
                    Some(server) => server,
                    None => return Ok(()),
                };

                if server.owner.uuid == user.uuid {
                    return Ok(());
                }

                if let Some(mut subuser) =
                    super::server_subuser::ServerSubuser::by_server_uuid_user_uuid(
                        &state.database,
                        server.uuid,
                        user.uuid,
                    )
                    .await?
                {
                    subuser
                        .update(
                            state,
                            super::server_subuser::UpdateServerSubuserOptions {
                                permissions: Some(permissions.clone()),
                                ignored_files: Some(ignored_files.clone()),
                            },
                        )
                        .await?;
                } else {
                    super::server_subuser::ServerSubuser::create(
                        state,
                        super::server_subuser::CreateServerSubuserOptions {
                            server: &server,
                            email: user.email.clone(),
                            permissions: permissions.clone(),
                            ignored_files: ignored_files.clone(),
                        },
                    )
                    .await?;
                }

                Ok(())
            }
            OAuthProviderMappingType::TeamMember {
                team_uuid,
                preset_uuid,
                management,
                ..
            } => {
                let team =
                    match super::team::Team::by_uuid_optional(&state.database, *team_uuid).await? {
                        Some(team) => team,
                        None => return Ok(()),
                    };

                if team.owner.uuid == user.uuid {
                    return Ok(());
                }

                let preset = match super::team_preset::TeamPreset::by_team_uuid_uuid(
                    &state.database,
                    team.uuid,
                    *preset_uuid,
                )
                .await?
                {
                    Some(preset) => preset,
                    None => return Ok(()),
                };

                let management = management
                    .iter()
                    .copied()
                    .collect::<HashSet<_>>()
                    .into_iter()
                    .collect::<Vec<_>>();

                if let Some(mut member) = super::team_member::TeamMember::by_team_uuid_user_uuid(
                    &state.database,
                    team.uuid,
                    user.uuid,
                )
                .await?
                {
                    if member.accepted.is_none()
                        || member.preset.uuid != preset.uuid
                        || member.management.iter().collect::<HashSet<_>>()
                            != management.iter().collect()
                    {
                        member
                            .update(
                                state,
                                super::team_member::UpdateTeamMemberOptions {
                                    preset_uuid: Some(preset.uuid),
                                    management: Some(management),
                                },
                            )
                            .await?;
                    }
                    if member.accepted.is_none() {
                        member.accept(state).await?;
                    }
                } else {
                    super::team_member::TeamMember::create(
                        state,
                        super::team_member::CreateTeamMemberOptions {
                            team: &team,
                            preset: &preset,
                            invitee: super::team_member::TeamMemberInvitee::User(user),
                            management,
                            inviter_uuid: None,
                            accepted: true,
                        },
                    )
                    .await?;
                }

                Ok(())
            }
        }
    }

    async fn revert(
        &self,
        state: &crate::State,
        user: &mut super::user::User,
    ) -> Result<(), crate::database::DatabaseError> {
        match &self.mapping {
            OAuthProviderMappingType::Role { role_uuid, .. } => {
                if !user
                    .role
                    .as_ref()
                    .is_some_and(|role| role.uuid == *role_uuid)
                {
                    return Ok(());
                }

                user.update(
                    state,
                    super::user::UpdateUserOptions {
                        role_uuid: Some(None),
                        ..Default::default()
                    },
                )
                .await
            }
            OAuthProviderMappingType::ServerSubuser { server_uuid, .. } => {
                let server = match super::server::Server::by_uuid_optional_cached(
                    &state.database,
                    *server_uuid,
                )
                .await?
                {
                    Some(server) => server,
                    None => return Ok(()),
                };

                if server.owner.uuid == user.uuid {
                    return Ok(());
                }

                if let Some(subuser) =
                    super::server_subuser::ServerSubuser::by_server_uuid_user_uuid(
                        &state.database,
                        server.uuid,
                        user.uuid,
                    )
                    .await?
                {
                    subuser.delete(state, ()).await?;
                }

                Ok(())
            }
            OAuthProviderMappingType::TeamMember { team_uuid, .. } => {
                let team =
                    match super::team::Team::by_uuid_optional(&state.database, *team_uuid).await? {
                        Some(team) => team,
                        None => return Ok(()),
                    };

                if team.owner.uuid == user.uuid {
                    return Ok(());
                }

                if let Some(member) = super::team_member::TeamMember::by_team_uuid_user_uuid(
                    &state.database,
                    team.uuid,
                    user.uuid,
                )
                .await?
                {
                    member
                        .delete(
                            state,
                            super::team_member::DeleteTeamMemberOptions { notify: false },
                        )
                        .await?;
                }

                Ok(())
            }
        }
    }

    pub async fn cleanup_uuid_arrays(
        database: &crate::database::Database,
    ) -> Result<u64, crate::database::DatabaseError> {
        let result = sqlx::query(
            "DELETE FROM oauth_provider_mappings
            WHERE (
                mapping->>'type' = 'role'
                AND NOT EXISTS (SELECT 1 FROM roles WHERE uuid = (mapping->>'role_uuid')::uuid)
            ) OR (
                mapping->>'type' = 'server_subuser'
                AND NOT EXISTS (SELECT 1 FROM servers WHERE uuid = (mapping->>'server_uuid')::uuid)
            ) OR (
                mapping->>'type' = 'team_member'
                AND NOT EXISTS (SELECT 1 FROM team_presets WHERE uuid = (mapping->>'preset_uuid')::uuid AND team_uuid = (mapping->>'team_uuid')::uuid)
            )",
        )
        .execute(database.write())
        .await?;

        Ok(result.rows_affected())
    }
}

#[async_trait::async_trait]
impl IntoAdminApiObject for OAuthProviderMapping {
    type AdminApiObject = AdminApiOAuthProviderMapping;
    type ExtraArgs<'a> = ();

    async fn into_admin_api_object<'a>(
        self,
        state: &crate::State,
        _args: Self::ExtraArgs<'a>,
    ) -> Result<Self::AdminApiObject, crate::database::DatabaseError> {
        let api_object = AdminApiOAuthProviderMapping::init_hooks(&self, state).await?;

        let api_object = finish_extendible!(
            AdminApiOAuthProviderMapping {
                uuid: self.uuid,
                name: self.name,
                matcher: self.matcher,
                mapping: self.mapping,
                created: self.created.and_utc(),
            },
            api_object,
            state
        )?;

        Ok(api_object)
    }
}

#[derive(ToSchema, Deserialize, Validate)]
pub struct CreateOAuthProviderMappingOptions {
    #[garde(skip)]
    pub oauth_provider_uuid: uuid::Uuid,

    #[garde(length(chars, min = 1, max = 255))]
    #[schema(min_length = 1, max_length = 255)]
    pub name: Option<compact_str::CompactString>,
    #[garde(dive, custom(OAuthProviderMappingMatcher::validate_nesting))]
    pub matcher: OAuthProviderMappingMatcher,
    #[garde(dive)]
    pub mapping: OAuthProviderMappingType,
}

#[async_trait::async_trait]
impl CreatableModel for OAuthProviderMapping {
    type CreateOptions<'a> = CreateOAuthProviderMappingOptions;
    type CreateResult = Self;

    fn get_create_handlers() -> &'static LazyLock<CreateListenerList<Self>> {
        static CREATE_LISTENERS: LazyLock<CreateListenerList<OAuthProviderMapping>> =
            LazyLock::new(|| Arc::new(ModelHandlerList::default()));

        &CREATE_LISTENERS
    }

    async fn create_with_transaction(
        state: &crate::State,
        mut options: Self::CreateOptions<'_>,
        transaction: &mut sqlx::Transaction<'_, sqlx::Postgres>,
    ) -> Result<Self, crate::database::DatabaseError> {
        options.validate()?;

        super::oauth_provider::OAuthProvider::by_uuid_optional_cached(
            &state.database,
            options.oauth_provider_uuid,
        )
        .await?
        .ok_or(crate::database::InvalidRelationError("oauth_provider"))?;

        let mut query_builder = InsertQueryBuilder::new("oauth_provider_mappings");

        Self::run_create_handlers(&mut options, &mut query_builder, state, transaction).await?;

        query_builder
            .set("oauth_provider_uuid", options.oauth_provider_uuid)
            .set("name", &options.name)
            .set("matcher", serde_json::to_value(&options.matcher)?)
            .set("mapping", serde_json::to_value(&options.mapping)?);

        let row = query_builder
            .returning(&Self::columns_sql(None))
            .fetch_one(&mut **transaction)
            .await?;
        let mut mapping = Self::map(None, &row)?;

        Self::run_after_create_handlers(&mut mapping, &options, state, transaction).await?;

        Ok(mapping)
    }
}

#[derive(ToSchema, Serialize, Deserialize, Validate, Default)]
pub struct UpdateOAuthProviderMappingOptions {
    #[garde(length(chars, min = 1, max = 255))]
    #[schema(min_length = 1, max_length = 255)]
    #[serde(
        default,
        skip_serializing_if = "Option::is_none",
        with = "::serde_with::rust::double_option"
    )]
    pub name: Option<Option<compact_str::CompactString>>,
    #[garde(dive, custom(OAuthProviderMappingMatcher::validate_optional_nesting))]
    pub matcher: Option<OAuthProviderMappingMatcher>,
    #[garde(dive)]
    pub mapping: Option<OAuthProviderMappingType>,
}

#[async_trait::async_trait]
impl UpdatableModel for OAuthProviderMapping {
    type UpdateOptions = UpdateOAuthProviderMappingOptions;

    fn get_update_handlers() -> &'static LazyLock<UpdateHandlerList<Self>> {
        static UPDATE_LISTENERS: LazyLock<UpdateHandlerList<OAuthProviderMapping>> =
            LazyLock::new(|| Arc::new(ModelHandlerList::default()));

        &UPDATE_LISTENERS
    }

    async fn update_with_transaction(
        &mut self,
        state: &crate::State,
        mut options: Self::UpdateOptions,
        transaction: &mut sqlx::Transaction<'_, sqlx::Postgres>,
    ) -> Result<(), crate::database::DatabaseError> {
        options.validate()?;

        let mut query_builder = UpdateQueryBuilder::new("oauth_provider_mappings");

        self.run_update_handlers(&mut options, &mut query_builder, state, transaction)
            .await?;

        let matcher = options
            .matcher
            .as_ref()
            .map(serde_json::to_value)
            .transpose()?;
        let mapping = options
            .mapping
            .as_ref()
            .map(serde_json::to_value)
            .transpose()?;

        query_builder
            .set("name", options.name.as_ref())
            .set("matcher", matcher)
            .set("mapping", mapping)
            .where_eq("uuid", self.uuid);

        query_builder.execute(&mut **transaction).await?;

        if let Some(name) = options.name {
            self.name = name;
        }
        if let Some(matcher) = options.matcher {
            self.matcher = matcher;
        }
        if let Some(mapping) = options.mapping {
            self.mapping = mapping;
        }

        self.run_after_update_handlers(state, transaction).await?;

        Ok(())
    }
}

#[async_trait::async_trait]
impl DeletableModel for OAuthProviderMapping {
    type DeleteOptions = ();

    fn get_delete_handlers() -> &'static LazyLock<DeleteHandlerList<Self>> {
        static DELETE_LISTENERS: LazyLock<DeleteHandlerList<OAuthProviderMapping>> =
            LazyLock::new(|| Arc::new(ModelHandlerList::default()));

        &DELETE_LISTENERS
    }

    async fn delete_with_transaction(
        &self,
        state: &crate::State,
        options: Self::DeleteOptions,
        transaction: &mut sqlx::Transaction<'_, sqlx::Postgres>,
    ) -> Result<(), anyhow::Error> {
        self.run_delete_handlers(&options, state, transaction)
            .await?;

        sqlx::query(
            r#"
            DELETE FROM oauth_provider_mappings
            WHERE oauth_provider_mappings.uuid = $1
            "#,
        )
        .bind(self.uuid)
        .execute(&mut **transaction)
        .await?;

        self.run_after_delete_handlers(&options, state, transaction)
            .await?;

        Ok(())
    }
}

#[schema_extension_derive::extendible]
#[init_args(OAuthProviderMapping, crate::State)]
#[hook_args(crate::State)]
#[derive(ToSchema, Serialize)]
#[schema(title = "AdminOAuthProviderMapping")]
pub struct AdminApiOAuthProviderMapping {
    pub uuid: uuid::Uuid,

    pub name: Option<compact_str::CompactString>,
    pub matcher: OAuthProviderMappingMatcher,
    pub mapping: OAuthProviderMappingType,

    pub created: chrono::DateTime<chrono::Utc>,
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::models::oauth_provider::OAuthProviderInfo;

    fn provider_info() -> OAuthProviderInfo {
        OAuthProviderInfo {
            info: serde_json::json!({ "id": "1", "username": "alice" }),
            sources: [
                (
                    "member".into(),
                    serde_json::json!({ "roles": ["111", "222"] }),
                ),
                (
                    "extra".into(),
                    serde_json::json!({ "only_in_source": "yes", "id": "2" }),
                ),
            ]
            .into_iter()
            .collect(),
        }
    }

    // OAuthProviderMappingMatcher::matches
    #[test]
    fn no_source_evaluates_against_main_info_only() {
        let info = provider_info();

        assert!(
            OAuthProviderMappingMatcher::FieldEquals {
                source: None,
                path: "$.id".into(),
                equals: "1".into(),
            }
            .matches(&[], &info)
        );
        assert!(
            !OAuthProviderMappingMatcher::FieldExists {
                source: None,
                path: "$.only_in_source".into(),
            }
            .matches(&[], &info)
        );
        assert!(
            !OAuthProviderMappingMatcher::FieldContains {
                source: None,
                path: "$.roles".into(),
                contains: "222".into(),
            }
            .matches(&[], &info)
        );
    }

    #[test]
    fn none_always_matches_and_never_never_does() {
        let info = provider_info();

        assert!(OAuthProviderMappingMatcher::None.matches(&[], &info));
        assert!(!OAuthProviderMappingMatcher::Never.matches(&[], &info));
    }

    #[test]
    fn named_source_evaluates_against_that_source_only() {
        let info = provider_info();

        assert!(
            OAuthProviderMappingMatcher::FieldExists {
                source: Some("extra".into()),
                path: "$.only_in_source".into(),
            }
            .matches(&[], &info)
        );
        assert!(
            OAuthProviderMappingMatcher::FieldEquals {
                source: Some("extra".into()),
                path: "$.id".into(),
                equals: "2".into(),
            }
            .matches(&[], &info)
        );
        assert!(
            !OAuthProviderMappingMatcher::FieldEquals {
                source: Some("extra".into()),
                path: "$.id".into(),
                equals: "1".into(),
            }
            .matches(&[], &info)
        );
        assert!(
            !OAuthProviderMappingMatcher::FieldExists {
                source: Some("extra".into()),
                path: "$.username".into(),
            }
            .matches(&[], &info)
        );
    }

    #[test]
    fn missing_source_never_matches_and_its_negation_does() {
        let info = provider_info();

        let exists_root = OAuthProviderMappingMatcher::FieldExists {
            source: Some("guild".into()),
            path: "$".into(),
        };
        assert!(!exists_root.matches(&[], &info));
        assert!(
            OAuthProviderMappingMatcher::Not {
                matcher: Box::new(exists_root),
            }
            .matches(&[], &info)
        );
        assert!(
            !OAuthProviderMappingMatcher::FieldEquals {
                source: Some("guild".into()),
                path: "$.id".into(),
                equals: "1".into(),
            }
            .matches(&[], &info)
        );
        assert!(
            !OAuthProviderMappingMatcher::FieldStartsWith {
                source: Some("guild".into()),
                path: "$.username".into(),
                starts_with: "a".into(),
            }
            .matches(&[], &info)
        );
        assert!(
            !OAuthProviderMappingMatcher::FieldEndsWith {
                source: Some("guild".into()),
                path: "$.username".into(),
                ends_with: "e".into(),
            }
            .matches(&[], &info)
        );
    }

    #[test]
    fn discord_member_roles_match_by_contained_role_id() {
        let info = provider_info();

        assert!(
            OAuthProviderMappingMatcher::FieldContains {
                source: Some("member".into()),
                path: "$.roles".into(),
                contains: "222".into(),
            }
            .matches(&[], &info)
        );
        assert!(
            !OAuthProviderMappingMatcher::FieldContains {
                source: Some("member".into()),
                path: "$.roles".into(),
                contains: "333".into(),
            }
            .matches(&[], &info)
        );
    }

    #[test]
    fn stored_matcher_without_source_key_evaluates_against_main_info() {
        let info = provider_info();

        let matches_main: OAuthProviderMappingMatcher =
            serde_json::from_str(r#"{"type":"field_equals","path":"$.id","equals":"1"}"#).unwrap();
        let matches_source: OAuthProviderMappingMatcher =
            serde_json::from_str(r#"{"type":"field_equals","path":"$.id","equals":"2"}"#).unwrap();

        assert!(matches_main.matches(&[], &info));
        assert!(!matches_source.matches(&[], &info));
    }
}
