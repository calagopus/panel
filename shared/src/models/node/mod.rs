use crate::{
    crypt::EncryptedString,
    models::{
        CreatableModel, CreateListenerList, InsertQueryBuilder, UpdatableModel, UpdateHandlerList,
        UpdateQueryBuilder,
    },
    prelude::*,
};
use compact_str::ToCompactString;
use garde::Validate;
use rand::{RngExt, distr::SampleString};
use serde::{Deserialize, Serialize};
use sqlx::{Row, postgres::PgRow};
use std::{
    collections::{BTreeMap, HashMap},
    sync::{Arc, LazyLock},
};
use utoipa::ToSchema;

mod allowed_sources;
mod enrollment;
mod events;
mod permissions_invalidation;
pub use allowed_sources::NodeAllowedSources;
pub use enrollment::NodeEnrollment;
pub use events::NodeEvent;
pub use permissions_invalidation::PermissionsInvalidation;

pub type GetNode = crate::extract::ConsumingExtension<Node>;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum NodeDeploymentBlocker {
    /// No nodes exist in the selected location(s).
    NoNodes,
    /// Nodes exist but deployment is disabled on all of them.
    DeploymentDisabled,
    /// Deployment is enabled somewhere, but every such node is under maintenance.
    MaintenanceEnabled,
    /// No node has enough unallocated memory.
    InsufficientMemory,
    /// No node has enough unallocated disk.
    InsufficientDisk,
    /// No node has enough unallocated memory or disk.
    InsufficientResources,
    /// Memory and disk are each available somewhere, but no single node has
    /// enough of both at once.
    ResourcesSplitAcrossNodes,
}

impl NodeDeploymentBlocker {
    pub fn message(self) -> &'static str {
        match self {
            Self::NoNodes => "no nodes exist in the selected location(s)",
            Self::DeploymentDisabled => {
                "deployment is disabled on every node in the selected location(s)"
            }
            Self::MaintenanceEnabled => {
                "every deployable node in the selected location(s) is under maintenance"
            }
            Self::InsufficientMemory => {
                "no node in the selected location(s) has enough unallocated memory"
            }
            Self::InsufficientDisk => {
                "no node in the selected location(s) has enough unallocated disk"
            }
            Self::InsufficientResources => {
                "no node in the selected location(s) has enough unallocated memory or disk"
            }
            Self::ResourcesSplitAcrossNodes => {
                "no single node in the selected location(s) has enough unallocated memory and disk at the same time"
            }
        }
    }
}

#[derive(Serialize, Deserialize, Clone)]
pub struct Node {
    pub uuid: uuid::Uuid,
    pub location: super::location::Location,
    pub backup_configuration: Option<Fetchable<super::backup_configuration::BackupConfiguration>>,

    pub name: compact_str::CompactString,
    pub description: Option<compact_str::CompactString>,

    pub deployment_enabled: bool,
    pub maintenance_enabled: bool,

    pub public_url: Option<reqwest::Url>,
    pub url: reqwest::Url,
    pub sftp_host: Option<compact_str::CompactString>,
    pub sftp_port: i32,

    pub memory: i64,
    pub disk: i64,

    pub token_id: compact_str::CompactString,
    pub token: EncryptedString,

    pub created: chrono::NaiveDateTime,

    extension_data: super::ModelExtensionData,
}

impl PreviewSample for Node {
    fn preview_sample(settings: &crate::settings::AppSettings) -> Self {
        Self {
            uuid: uuid::Uuid::nil(),
            location: super::location::Location::preview_sample(settings),
            backup_configuration: None,
            name: "Node 1".into(),
            description: None,
            deployment_enabled: true,
            maintenance_enabled: false,
            public_url: None,
            url: reqwest::Url::parse("https://node.example.com:8080").expect("valid url"),
            sftp_host: None,
            sftp_port: 2022,
            memory: 16384,
            disk: 102400,
            token_id: compact_str::CompactString::default(),
            token: EncryptedString::default(),
            created: chrono::Utc::now().naive_utc(),
            extension_data: Vec::new(),
        }
    }
}

impl BaseModel for Node {
    const NAME: &'static str = "node";
    const TABLE: &'static str = "nodes";
    const RELATIONS: &'static [super::Relation] = &[super::Relation::inner::<
        super::location::Location,
    >("location_", "location_uuid", "uuid")];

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
            ("nodes.uuid", compact_str::format_compact!("{prefix}uuid")),
            (
                "nodes.backup_configuration_uuid",
                compact_str::format_compact!("{prefix}node_backup_configuration_uuid"),
            ),
            ("nodes.name", compact_str::format_compact!("{prefix}name")),
            (
                "nodes.description",
                compact_str::format_compact!("{prefix}description"),
            ),
            (
                "nodes.deployment_enabled",
                compact_str::format_compact!("{prefix}deployment_enabled"),
            ),
            (
                "nodes.maintenance_enabled",
                compact_str::format_compact!("{prefix}maintenance_enabled"),
            ),
            (
                "nodes.public_url",
                compact_str::format_compact!("{prefix}public_url"),
            ),
            ("nodes.url", compact_str::format_compact!("{prefix}url")),
            (
                "nodes.sftp_host",
                compact_str::format_compact!("{prefix}sftp_host"),
            ),
            (
                "nodes.sftp_port",
                compact_str::format_compact!("{prefix}sftp_port"),
            ),
            (
                "nodes.memory",
                compact_str::format_compact!("{prefix}memory"),
            ),
            ("nodes.disk", compact_str::format_compact!("{prefix}disk")),
            (
                "nodes.token_id",
                compact_str::format_compact!("{prefix}token_id"),
            ),
            ("nodes.token", compact_str::format_compact!("{prefix}token")),
            (
                "nodes.created",
                compact_str::format_compact!("{prefix}created"),
            ),
        ])
    }

    #[inline]
    fn map(prefix: Option<&str>, row: &PgRow) -> Result<Self, crate::database::DatabaseError> {
        let prefix = prefix.unwrap_or_default();

        Ok(Self {
            uuid: row.try_get(compact_str::format_compact!("{prefix}uuid").as_str())?,
            location: super::location::Location::map(
                Some(&compact_str::format_compact!("{prefix}location_")),
                row,
            )?,
            backup_configuration:
                super::backup_configuration::BackupConfiguration::get_fetchable_from_row(
                    row,
                    compact_str::format_compact!("{prefix}node_backup_configuration_uuid"),
                ),
            name: row.try_get(compact_str::format_compact!("{prefix}name").as_str())?,
            description: row
                .try_get(compact_str::format_compact!("{prefix}description").as_str())?,
            deployment_enabled: row
                .try_get(compact_str::format_compact!("{prefix}deployment_enabled").as_str())?,
            maintenance_enabled: row
                .try_get(compact_str::format_compact!("{prefix}maintenance_enabled").as_str())?,
            public_url: row
                .try_get::<Option<String>, _>(
                    compact_str::format_compact!("{prefix}public_url").as_str(),
                )?
                .try_map(|url| url.parse())
                .map_err(anyhow::Error::new)?,
            url: row
                .try_get::<String, _>(compact_str::format_compact!("{prefix}url").as_str())?
                .parse()
                .map_err(anyhow::Error::new)?,
            sftp_host: row.try_get(compact_str::format_compact!("{prefix}sftp_host").as_str())?,
            sftp_port: row.try_get(compact_str::format_compact!("{prefix}sftp_port").as_str())?,
            memory: row.try_get(compact_str::format_compact!("{prefix}memory").as_str())?,
            disk: row.try_get(compact_str::format_compact!("{prefix}disk").as_str())?,
            token_id: row.try_get(compact_str::format_compact!("{prefix}token_id").as_str())?,
            token: row.try_get(compact_str::format_compact!("{prefix}token").as_str())?,
            created: row.try_get(compact_str::format_compact!("{prefix}created").as_str())?,
            extension_data: Self::map_extensions(prefix, row)?,
        })
    }

    fn cache_invalidation_keys(&self) -> Vec<compact_str::CompactString> {
        vec![compact_str::format_compact!(
            "{}::{}",
            Self::NAME,
            self.uuid
        )]
    }
}

#[async_trait::async_trait]
impl ResolvableModel for Node {
    type Fingerprint = EncryptedString;

    fn uuid(&self) -> uuid::Uuid {
        self.uuid
    }

    fn fingerprint(&self) -> Self::Fingerprint {
        self.token.clone()
    }

    async fn resolve(
        database: &crate::database::Database,
        identifier: &str,
    ) -> Result<Option<Self>, anyhow::Error> {
        let Some((token_id, token)) = identifier.split_once('.') else {
            return Ok(None);
        };

        let row = sqlx::query(sqlx::AssertSqlSafe(format!(
            r#"
            SELECT {}
            FROM nodes
            {joins}
            WHERE nodes.token_id = $1
            "#,
            Self::columns_sql(None),
            joins = Self::joins_sql()
        )))
        .bind(token_id)
        .fetch_optional(database.read())
        .await?;

        let Some(node) = row.try_map(|row| Self::map(None, &row))? else {
            return Ok(None);
        };

        if constant_time_eq::constant_time_eq(
            node.token.decrypt(database).await?.as_bytes(),
            token.as_bytes(),
        ) {
            Ok(Some(node))
        } else {
            Ok(None)
        }
    }
}

impl Node {
    /// UUID version not v4, hardcoded and same on all instances.
    pub const AIO_NODE_UUID: uuid::Uuid = uuid::uuid!("7dbbbb63-1734-48c4-e1de-d1a65f62cada");

    #[deprecated(note = "`Server.node` is inlined now, use it directly")]
    #[inline]
    pub async fn fetch(
        &self,
        _database: &crate::database::Database,
    ) -> Result<Self, anyhow::Error> {
        Ok(self.clone())
    }

    #[deprecated(note = "`Server.node` is inlined now, use it directly")]
    #[inline]
    pub async fn fetch_cached(
        &self,
        _database: &crate::database::Database,
    ) -> Result<Self, anyhow::Error> {
        Ok(self.clone())
    }

    pub async fn by_location_uuid_with_pagination(
        database: &crate::database::Database,
        location_uuid: uuid::Uuid,
        page: i64,
        per_page: i64,
        search: Option<&str>,
    ) -> Result<super::Pagination<Self>, crate::database::DatabaseError> {
        super::PaginatedQueryBuilder::new(
            Self::columns_sql(None),
            format!(
                r#"
                FROM nodes
                {joins}
                WHERE nodes.location_uuid = $1 AND {search}
                "#,
                search = super::search_sql(2, &["nodes.name"], &["nodes.uuid"]),
                joins = Self::joins_sql()
            ),
            "nodes.created, nodes.uuid",
        )
        .bind(location_uuid)
        .bind(search)
        .fetch(database, page, per_page)
        .await
    }

    pub async fn by_backup_configuration_uuid_with_pagination(
        database: &crate::database::Database,
        backup_configuration_uuid: uuid::Uuid,
        page: i64,
        per_page: i64,
        search: Option<&str>,
    ) -> Result<super::Pagination<Self>, crate::database::DatabaseError> {
        super::PaginatedQueryBuilder::new(
            Self::columns_sql(None),
            format!(
                r#"
                FROM nodes
                {joins}
                WHERE nodes.backup_configuration_uuid = $1 AND {search}
                "#,
                search = super::search_sql(2, &["nodes.name"], &["nodes.uuid"]),
                joins = Self::joins_sql()
            ),
            "nodes.created, nodes.uuid",
        )
        .bind(backup_configuration_uuid)
        .bind(search)
        .fetch(database, page, per_page)
        .await
    }

    pub async fn all_with_pagination(
        database: &crate::database::Database,
        page: i64,
        per_page: i64,
        search: Option<&str>,
    ) -> Result<super::Pagination<Self>, crate::database::DatabaseError> {
        super::PaginatedQueryBuilder::new(
            Self::columns_sql(None),
            format!(
                r#"
                FROM nodes
                {joins}
                WHERE {search}
                "#,
                search = super::search_sql(1, &["nodes.name"], &["nodes.uuid"]),
                joins = Self::joins_sql()
            ),
            "nodes.created, nodes.uuid",
        )
        .bind(search)
        .fetch(database, page, per_page)
        .await
    }

    pub async fn by_location_uuids_most_eligible(
        database: &crate::database::Database,
        location_uuids: &[uuid::Uuid],
        limits: super::server::AdminApiServerLimits,
        allow_overallocation: bool,
        suspension_penalty: f64,
        randomness: f64,
    ) -> Result<Vec<Self>, crate::database::DatabaseError> {
        let rows = sqlx::query(sqlx::AssertSqlSafe(format!(
            r#"
            WITH server_usage AS (
                SELECT
                    node_uuid,
                    COALESCE(SUM((memory + memory_overhead) * CASE WHEN suspended THEN $5 ELSE 1.0 END), 0)::BIGINT AS used_memory,
                    COALESCE(SUM(disk * CASE WHEN suspended THEN $5 ELSE 1.0 END), 0)::BIGINT AS used_disk
                FROM servers
                GROUP BY node_uuid
            )
            SELECT {}, COALESCE(u.used_memory, 0) AS used_memory, COALESCE(u.used_disk, 0) AS used_disk
            FROM nodes
            {joins}
            LEFT JOIN server_usage u ON nodes.uuid = u.node_uuid
            WHERE nodes.location_uuid = ANY($1)
            AND nodes.deployment_enabled
            AND NOT nodes.maintenance_enabled
            AND (
                $4 OR (
                    (nodes.memory = 0 OR COALESCE(u.used_memory, 0) + $2 <= nodes.memory)
                    AND (nodes.disk = 0 OR COALESCE(u.used_disk, 0) + $3 <= nodes.disk)
                )
            )
            ORDER BY
                (
                    CASE WHEN nodes.memory = 0 THEN 0 ELSE GREATEST(COALESCE(u.used_memory, 0) + $2 - nodes.memory, 0) END +
                    CASE WHEN nodes.disk = 0 THEN 0 ELSE GREATEST(COALESCE(u.used_disk, 0) + $3 - nodes.disk, 0) END
                ),
                GREATEST(
                    CASE WHEN nodes.memory = 0 THEN 0 ELSE (COALESCE(u.used_memory, 0) + $2)::FLOAT / nodes.memory END,
                    CASE WHEN nodes.disk = 0 THEN 0 ELSE (COALESCE(u.used_disk, 0) + $3)::FLOAT / nodes.disk END
                )
            "#,
            Self::columns_sql(None),
            joins = Self::joins_sql()
        )))
        .bind(location_uuids)
        .bind(limits.memory)
        .bind(limits.disk)
        .bind(allow_overallocation)
        .bind(suspension_penalty)
        .fetch_all(database.read())
        .await?;

        let nodes = rows
            .into_iter()
            .map(|row| {
                Ok((
                    Self::map(None, &row)?,
                    row.try_get::<i64, _>("used_memory")?,
                    row.try_get::<i64, _>("used_disk")?,
                ))
            })
            .collect::<Result<Vec<_>, crate::database::DatabaseError>>()?;

        if randomness > 0.0 {
            let mut rng = rand::rng();

            let mut keyed = nodes
                .into_iter()
                .map(|(node, used_memory, used_disk)| {
                    let memory_free = if node.memory == 0 {
                        1.0
                    } else {
                        1.0 - (used_memory + limits.memory) as f64 / node.memory as f64
                    };
                    let disk_free = if node.disk == 0 {
                        1.0
                    } else {
                        1.0 - (used_disk + limits.disk) as f64 / node.disk as f64
                    };

                    let free_ratio = f64::min(memory_free, disk_free).clamp(0.0001, 1.0);

                    let weight = free_ratio.powf(1.0 / randomness);
                    let key = rng.random::<f64>().powf(1.0 / weight);

                    (key, node)
                })
                .collect::<Vec<_>>();

            keyed.sort_by(|(a, _), (b, _)| b.total_cmp(a));

            return Ok(keyed.into_iter().map(|(_, node)| node).collect());
        }

        Ok(nodes.into_iter().map(|(node, _, _)| node).collect())
    }

    pub async fn by_name(
        database: &crate::database::Database,
        name: &str,
    ) -> Result<Option<Self>, crate::database::DatabaseError> {
        let row = sqlx::query(sqlx::AssertSqlSafe(format!(
            r#"
            SELECT {}
            FROM nodes
            {joins}
            WHERE nodes.name = $1
            "#,
            Self::columns_sql(None),
            joins = Self::joins_sql()
        )))
        .bind(name)
        .fetch_optional(database.read())
        .await?;

        row.try_map(|row| Self::map(None, &row))
    }

    pub async fn count_by_location_uuid(
        database: &crate::database::Database,
        location_uuid: uuid::Uuid,
    ) -> Result<i64, sqlx::Error> {
        sqlx::query_scalar(
            r#"
            SELECT COUNT(*)
            FROM nodes
            WHERE nodes.location_uuid = $1
            "#,
        )
        .bind(location_uuid)
        .fetch_one(database.read())
        .await
    }

    pub async fn find_deployment_blocker(
        database: &crate::database::Database,
        location_uuids: &[uuid::Uuid],
        limits: super::server::AdminApiServerLimits,
        allow_overallocation: bool,
        suspension_penalty: f64,
    ) -> Result<Option<NodeDeploymentBlocker>, crate::database::DatabaseError> {
        let row = sqlx::query(
            r#"
            WITH server_usage AS (
                SELECT
                    node_uuid,
                    COALESCE(SUM((memory + memory_overhead) * CASE WHEN suspended THEN $5 ELSE 1.0 END), 0)::BIGINT AS used_memory,
                    COALESCE(SUM(disk * CASE WHEN suspended THEN $5 ELSE 1.0 END), 0)::BIGINT AS used_disk
                FROM servers
                GROUP BY node_uuid
            )
            SELECT
                COUNT(*) AS total,
                COUNT(*) FILTER (WHERE nodes.deployment_enabled) AS deployable,
                COUNT(*) FILTER (WHERE nodes.deployment_enabled AND NOT nodes.maintenance_enabled) AS available,
                COUNT(*) FILTER (
                    WHERE nodes.deployment_enabled
                    AND NOT nodes.maintenance_enabled
                    AND ($4 OR nodes.memory = 0 OR COALESCE(u.used_memory, 0) + $2 <= nodes.memory)
                ) AS memory_ok,
                COUNT(*) FILTER (
                    WHERE nodes.deployment_enabled
                    AND NOT nodes.maintenance_enabled
                    AND ($4 OR nodes.disk = 0 OR COALESCE(u.used_disk, 0) + $3 <= nodes.disk)
                ) AS disk_ok,
                COUNT(*) FILTER (
                    WHERE nodes.deployment_enabled
                    AND NOT nodes.maintenance_enabled
                    AND ($4 OR nodes.memory = 0 OR COALESCE(u.used_memory, 0) + $2 <= nodes.memory)
                    AND ($4 OR nodes.disk = 0 OR COALESCE(u.used_disk, 0) + $3 <= nodes.disk)
                ) AS resource_ok
            FROM nodes
            LEFT JOIN server_usage u ON nodes.uuid = u.node_uuid
            WHERE nodes.location_uuid = ANY($1)
            "#,
        )
        .bind(location_uuids)
        .bind(limits.memory)
        .bind(limits.disk)
        .bind(allow_overallocation)
        .bind(suspension_penalty)
        .fetch_one(database.read())
        .await?;

        let total: i64 = row.try_get("total")?;
        let deployable: i64 = row.try_get("deployable")?;
        let available: i64 = row.try_get("available")?;
        let memory_ok: i64 = row.try_get("memory_ok")?;
        let disk_ok: i64 = row.try_get("disk_ok")?;
        let resource_ok: i64 = row.try_get("resource_ok")?;

        Ok(Some(if total == 0 {
            NodeDeploymentBlocker::NoNodes
        } else if deployable == 0 {
            NodeDeploymentBlocker::DeploymentDisabled
        } else if available == 0 {
            NodeDeploymentBlocker::MaintenanceEnabled
        } else if resource_ok > 0 {
            return Ok(None);
        } else if memory_ok == 0 && disk_ok == 0 {
            NodeDeploymentBlocker::InsufficientResources
        } else if memory_ok == 0 {
            NodeDeploymentBlocker::InsufficientMemory
        } else if disk_ok == 0 {
            NodeDeploymentBlocker::InsufficientDisk
        } else {
            NodeDeploymentBlocker::ResourcesSplitAcrossNodes
        }))
    }

    /// Fetch the current configuration of this node
    ///
    /// Cached for 120 seconds.
    pub async fn fetch_configuration(
        &self,
        database: &crate::database::Database,
    ) -> Result<wings_api::Config, anyhow::Error> {
        database
            .cache
            .cached(
                &format!("node::{}::configuration::raw", self.uuid),
                120,
                || async {
                    Ok::<_, anyhow::Error>(wings_api::Config(
                        self.api_client(database).await?.get_system_config().await?,
                    ))
                },
            )
            .await
    }

    /// Update the configuration of this node
    ///
    /// Invalidates the cached configuration.
    pub async fn update_configuration(
        &self,
        database: &crate::database::Database,
        config_patch: &serde_json::Value,
    ) -> Result<bool, anyhow::Error> {
        let response = self
            .api_client(database)
            .await?
            .post_update(config_patch)
            .await?;
        if !response.applied {
            return Ok(false);
        }

        database
            .cache
            .invalidate(&format!("node::{}::configuration::raw", self.uuid))
            .await?;

        Ok(true)
    }

    /// Fetch the current resource usages of all servers on this node.
    ///
    /// Cached for 15 seconds.
    pub async fn fetch_server_resources(
        &self,
        database: &crate::database::Database,
    ) -> Result<HashMap<uuid::Uuid, wings_api::ResourceUsage>, anyhow::Error> {
        database
            .cache
            .cached(
                &format!("node::{}::server_resources", self.uuid),
                15,
                || async {
                    let resources = match self
                        .api_client(database)
                        .await?
                        .get_servers_utilization()
                        .await
                    {
                        Ok(resources) => resources,
                        Err(wings_api::client::ApiHttpError::Reqwest(err)) => {
                            let status = if err.is_connect() || err.is_timeout() {
                                axum::http::StatusCode::GATEWAY_TIMEOUT
                            } else {
                                axum::http::StatusCode::BAD_GATEWAY
                            };

                            tracing::warn!(
                                node = %self.uuid,
                                "failed to fetch server resources: {:#?}",
                                err.without_url()
                            );

                            return Err(crate::response::DisplayError::new(
                                "failed to connect to upstream",
                            )
                            .with_status(status)
                            .into());
                        }
                        Err(wings_api::client::ApiHttpError::Http(
                            status @ (axum::http::StatusCode::BAD_GATEWAY
                            | axum::http::StatusCode::SERVICE_UNAVAILABLE
                            | axum::http::StatusCode::GATEWAY_TIMEOUT),
                            _,
                        )) => {
                            tracing::warn!(
                                node = %self.uuid,
                                "failed to fetch server resources: upstream responded with {status}"
                            );

                            return Err(crate::response::DisplayError::new(
                                "failed to connect to upstream",
                            )
                            .with_status(axum::http::StatusCode::BAD_GATEWAY)
                            .into());
                        }
                        Err(err) => return Err(err.into()),
                    };

                    Ok::<_, anyhow::Error>(resources.into_iter().collect())
                },
            )
            .await
    }

    #[inline]
    pub fn generate_token() -> (String, String) {
        let token_id = rand::distr::Alphanumeric.sample_string(&mut rand::rng(), 16);
        let token = rand::distr::Alphanumeric.sample_string(&mut rand::rng(), 64);

        (token_id, token)
    }

    pub async fn reset_token(
        &self,
        state: &crate::State,
    ) -> Result<(String, String), anyhow::Error> {
        self.replace_token(state, None)
            .await?
            .ok_or_else(|| anyhow::anyhow!("node {} no longer exists", self.uuid))
    }

    /// Rotates the token only while the node still has `expected_token_id`, so a token
    /// handed out once (e.g. through an enrollment code) cannot be claimed twice.
    pub async fn reset_token_if_unchanged(
        &self,
        state: &crate::State,
        expected_token_id: &str,
    ) -> Result<Option<(String, String)>, anyhow::Error> {
        self.replace_token(state, Some(expected_token_id)).await
    }

    /// Servers embed their node, so cached servers go stale with it.
    async fn invalidate_cached_servers(&self, database: &crate::database::Database) {
        match sqlx::query_scalar!(
            "SELECT servers.uuid FROM servers WHERE servers.node_uuid = $1",
            self.uuid
        )
        .fetch_all(database.read())
        .await
        {
            Ok(server_uuids) => {
                super::server::Server::invalidate_cached_many(database, server_uuids).await
            }
            Err(err) => {
                tracing::warn!(node = %self.uuid, "failed to invalidate cached servers: {err:#?}")
            }
        }
    }

    async fn replace_token(
        &self,
        state: &crate::State,
        expected_token_id: Option<&str>,
    ) -> Result<Option<(String, String)>, anyhow::Error> {
        let (token_id, token) = Self::generate_token();
        let (token, encrypted_token) =
            EncryptedString::from_plaintext_with_input(token, &state.database).await?;

        let result = sqlx::query(
            r#"
            UPDATE nodes
            SET token_id = $2, token = $3
            WHERE nodes.uuid = $1 AND ($4::text IS NULL OR nodes.token_id = $4)
            "#,
        )
        .bind(self.uuid)
        .bind(&token_id)
        .bind(encrypted_token)
        .bind(expected_token_id)
        .execute(state.database.write())
        .await?;

        if result.rows_affected() == 0 {
            return Ok(None);
        }

        Self::invalidate_cached(&state.database, self.uuid).await;
        self.invalidate_cached_servers(&state.database).await;

        Self::get_event_emitter().emit(
            state.clone(),
            NodeEvent::TokenReset {
                node: Box::new(self.clone()),
                token_id: token_id.clone(),
                token: token.clone(),
            },
        );

        Ok(Some((token_id, token)))
    }

    #[inline]
    pub fn is_all_in_one_node(&self) -> bool {
        self.uuid == Self::AIO_NODE_UUID
    }

    #[inline]
    pub fn url(&self, path: &str) -> reqwest::Url {
        let mut url = self.url.clone();
        url.path_segments_mut()
            .unwrap()
            .extend(path.trim_start_matches('/').split('/'));
        url
    }

    #[inline]
    pub async fn public_url(
        &self,
        state: &crate::State,
        request_host: Option<&str>,
        path: &str,
    ) -> Result<reqwest::Url, anyhow::Error> {
        let mut url = if self.is_all_in_one_node() {
            let mut url = state
                .settings
                .get_as(|s| reqwest::Url::parse(s.app.url_for_host(request_host)))
                .await??;
            url.path_segments_mut()
                .unwrap()
                .extend(&["wings-proxy", &self.uuid.to_compact_string()]);
            url
        } else {
            self.public_url.clone().unwrap_or(self.url.clone())
        };

        url.path_segments_mut()
            .unwrap()
            .extend(path.trim_start_matches('/').split('/'));

        Ok(url)
    }

    #[inline]
    pub async fn api_client(
        &self,
        database: &crate::database::Database,
    ) -> Result<wings_api::client::WingsClient, anyhow::Error> {
        Ok(wings_api::client::WingsClient::new(
            self.url.to_string(),
            self.token.decrypt(database).await?.into(),
        ))
    }

    pub async fn upgrade_status(
        &self,
        state: &crate::State,
        token: Option<compact_str::CompactString>,
    ) -> Result<crate::updates::UpgradeStatus, anyhow::Error> {
        let client = self.api_client(&state.database).await?;
        let overview = tokio::time::timeout(
            std::time::Duration::from_secs(2),
            client.get_system_overview(),
        )
        .await??;

        if overview.upgrade.is_none() {
            let update_information = state.updates.get_update_information().await;

            return Ok(crate::updates::UpgradeStatus::from_calagopus(
                overview.version,
                update_information
                    .as_ref()
                    .map(|information| &information.latest_wings_version),
            ));
        }

        let check = tokio::time::timeout(
            std::time::Duration::from_secs(5),
            client.post_system_upgrade_check(&wings_api::system_upgrade_check::post::RequestBody {
                token,
                force: false,
            }),
        )
        .await;

        let (latest_version, update_available) = match check {
            Ok(Ok(check)) => (check.latest_version, check.update_available),
            Ok(Err(err)) => {
                tracing::warn!(node = %self.uuid, "failed to check for wings upgrades: {:?}", err);
                (None, false)
            }
            Err(_) => {
                tracing::warn!(node = %self.uuid, "timed out checking for wings upgrades");
                (None, false)
            }
        };

        Ok(crate::updates::UpgradeStatus {
            current_version: overview.version,
            latest_version,
            update_available,
            upgradable: true,
            source: crate::updates::UpgradeStatusSource::Daemon,
        })
    }

    /// Whether this node will enforce firewall rules, `None` when its configuration could not
    /// be retrieved in time. False covers both a node that cannot firewall at all and one with
    /// firewalling turned off, so the reason stays out of the client API.
    ///
    /// Cached for 120 seconds.
    pub async fn fetch_firewall_support(
        &self,
        database: &crate::database::Database,
    ) -> Option<bool> {
        const FIREWALL_SUPPORT_TIMEOUT: std::time::Duration = std::time::Duration::from_secs(3);

        let config =
            tokio::time::timeout(FIREWALL_SUPPORT_TIMEOUT, self.fetch_configuration(database))
                .await
                .ok()?
                .ok()?;

        firewall_supported(&config).ok()
    }

    /// The timezone servers on this node run in when they have none of their own, `None` when
    /// its configuration could not be retrieved in time.
    ///
    /// Cached for 120 seconds.
    pub async fn fetch_default_timezone(
        &self,
        database: &crate::database::Database,
    ) -> Option<compact_str::CompactString> {
        const DEFAULT_TIMEZONE_TIMEOUT: std::time::Duration = std::time::Duration::from_secs(3);

        nestify::nest! {
            #[derive(Default, Deserialize)] #[serde(default)] struct TimezoneConfig {
                system: #[derive(Default, Deserialize)] #[serde(default)] struct TimezoneConfigSystem {
                    timezone: Option<compact_str::CompactString>,
                },
            }
        }

        let config =
            tokio::time::timeout(DEFAULT_TIMEZONE_TIMEOUT, self.fetch_configuration(database))
                .await
                .ok()?
                .ok()?;

        config.view::<TimezoneConfig>().ok()?.system.timezone
    }

    /// The node's `allowed_mounts` / `allowed_devices`, `None` when its configuration could
    /// not be retrieved in time.
    ///
    /// Cached for 120 seconds.
    pub async fn fetch_allowed_sources(
        &self,
        database: &crate::database::Database,
    ) -> Option<NodeAllowedSources> {
        const ALLOWED_SOURCES_TIMEOUT: std::time::Duration = std::time::Duration::from_secs(3);

        let config =
            tokio::time::timeout(ALLOWED_SOURCES_TIMEOUT, self.fetch_configuration(database))
                .await
                .ok()?
                .ok()?;

        NodeAllowedSources::from_config(&config).ok()
    }

    pub async fn bandwidth_status(
        &self,
        database: &crate::database::Database,
    ) -> wings_api::BandwidthStatus {
        let status = tokio::time::timeout(std::time::Duration::from_secs(3), async {
            Ok::<_, anyhow::Error>(
                self.api_client(database)
                    .await?
                    .get_system()
                    .await?
                    .bandwidth,
            )
        })
        .await;

        match status {
            Ok(Ok(status)) => status,
            Ok(Err(err)) => wings_api::BandwidthStatus {
                enabled: false,
                ready: false,
                reason: Some(compact_str::format_compact!("unable to check wings: {err}")),
            },
            Err(_) => wings_api::BandwidthStatus {
                enabled: false,
                ready: false,
                reason: Some("timed out checking wings".into()),
            },
        }
    }

    pub async fn ensure_bandwidth_ready(
        &self,
        database: &crate::database::Database,
    ) -> Result<(), anyhow::Error> {
        let status = self.bandwidth_status(database).await;
        if status.enabled && status.ready {
            return Ok(());
        }

        let reason = if status.ready {
            "bandwidth limits are disabled on this node".into()
        } else {
            status
                .reason
                .unwrap_or_else(|| "node does not support bandwidth limits".into())
        };

        Err(crate::response::DisplayError::new(reason)
            .with_status(axum::http::StatusCode::CONFLICT)
            .into())
    }

    /// What the node reports about its mesh daemon, `None` when it could not be reached in
    /// time. Not cached: the panel shows it live on the node page.
    pub async fn fetch_tunnel_status(
        &self,
        database: &crate::database::Database,
    ) -> Option<wings_api::TundraStatus> {
        const TUNNEL_STATUS_TIMEOUT: std::time::Duration = std::time::Duration::from_secs(3);

        tokio::time::timeout(TUNNEL_STATUS_TIMEOUT, async {
            self.api_client(database)
                .await
                .ok()?
                .get_tundra()
                .await
                .ok()
        })
        .await
        .ok()?
    }

    pub async fn used_ports(
        &self,
        state: &crate::State,
        ips: &[std::net::IpAddr],
    ) -> Result<HashMap<std::net::IpAddr, Vec<u16>>, anyhow::Error> {
        let mut used = HashMap::new();
        let mut missing = Vec::new();

        const USED_PORTS_TTL: u64 = 10;
        const USED_PORTS_TIMEOUT: std::time::Duration = std::time::Duration::from_secs(3);

        #[inline]
        fn used_ports_cache_key(
            node_uuid: uuid::Uuid,
            ip: std::net::IpAddr,
        ) -> compact_str::CompactString {
            compact_str::format_compact!("nodes::{node_uuid}::used_ports::{ip}")
        }

        for ip in ips {
            match state
                .cache
                .get(&used_ports_cache_key(self.uuid, *ip))
                .await?
            {
                Some(ports) => {
                    used.insert(*ip, ports);
                }
                None => missing.push(*ip),
            }
        }

        if missing.is_empty() {
            return Ok(used);
        }

        let client = self.api_client(&state.database).await?;
        let response = tokio::time::timeout(
            USED_PORTS_TIMEOUT,
            client.get_ports_used(&wings_api::ports_used::get::Query {
                ip: Some(
                    missing
                        .iter()
                        .map(|ip| compact_str::format_compact!("{ip}"))
                        .collect(),
                ),
                ..Default::default()
            }),
        )
        .await
        .map_err(|_| anyhow::anyhow!("timed out asking the node which ports are in use"))??;

        for ip in missing {
            let ports: Vec<_> = response
                .used
                .get(compact_str::format_compact!("{ip}").as_str())
                .map(|ports| ports.iter().map(|port| port.port as u16).collect())
                .unwrap_or_default();

            state
                .cache
                .set(&used_ports_cache_key(self.uuid, ip), USED_PORTS_TTL, &ports)
                .await?;
            used.insert(ip, ports);
        }

        Ok(used)
    }

    #[inline]
    pub async fn create_jwt<T: Serialize>(
        &self,
        database: &crate::database::Database,
        jwt: &crate::jwt::Jwt,
        payload: &T,
    ) -> Result<String, anyhow::Error> {
        Ok(jwt.create_custom(self.token.decrypt(database).await?.as_bytes(), payload)?)
    }
}

/// Whether a node with this config enforces firewall rules, see [`Node::fetch_firewall_support`].
fn firewall_supported(config: &wings_api::Config) -> Result<bool, serde_json::Error> {
    nestify::nest! {
        #[derive(Default, Deserialize)] #[serde(default)] struct FirewallConfig {
            system: #[derive(Default, Deserialize)] #[serde(default)] struct FirewallConfigSystem {
                user: #[derive(Default, Deserialize)] #[serde(default)] struct FirewallConfigSystemUser {
                    rootless: #[derive(Default, Deserialize)] #[serde(default)] struct FirewallConfigSystemUserRootless {
                        enabled: bool,
                    },
                },
            },
            docker: #[derive(Default, Deserialize)] #[serde(default)] struct FirewallConfigDocker {
                // absent on wings releases predating firewalling
                firewall: Option<#[derive(Default, Deserialize)] #[serde(default)] struct FirewallConfigDockerFirewall {
                    backend: compact_str::CompactString,
                }>,
            },
        }
    }

    let config: FirewallConfig = config.view()?;

    Ok(!config.system.user.rootless.enabled
        && config
            .docker
            .firewall
            .is_some_and(|firewall| firewall.backend != "disabled"))
}

#[async_trait::async_trait]
impl IntoAdminApiObject for Node {
    type AdminApiObject = AdminApiNode;
    type ExtraArgs<'a> = ();

    async fn into_admin_api_object<'a>(
        self,
        state: &crate::State,
        _args: Self::ExtraArgs<'a>,
    ) -> Result<Self::AdminApiObject, crate::database::DatabaseError> {
        let api_object = AdminApiNode::init_hooks(&self, state).await?;

        let public_url = if self.is_all_in_one_node() {
            Some(self.public_url(state, None, "/").await?.to_string())
        } else {
            self.public_url.map(|url| url.to_string())
        };

        let backup_configuration =
            super::backup_configuration::BackupConfiguration::admin_ref_from_fetchable(
                &state.database,
                self.backup_configuration,
            )
            .await;

        let api_object = finish_extendible!(
            AdminApiNode {
                uuid: self.uuid,
                location: self.location.into_admin_ref_api_object(),
                backup_configuration,
                name: self.name,
                description: self.description,
                deployment_enabled: self.deployment_enabled,
                maintenance_enabled: self.maintenance_enabled,
                public_url,
                url: self.url.to_string(),
                sftp_host: self.sftp_host,
                sftp_port: self.sftp_port,
                memory: self.memory,
                disk: self.disk,
                created: self.created.and_utc(),
            },
            api_object,
            state
        )?;

        Ok(api_object)
    }
}

#[async_trait::async_trait]
impl ByUuid for Node {
    async fn by_uuid(
        database: &crate::database::Database,
        uuid: uuid::Uuid,
    ) -> Result<Self, crate::database::DatabaseError> {
        let row = sqlx::query(sqlx::AssertSqlSafe(format!(
            r#"
            SELECT {}, {}
            FROM nodes
            {joins}
            WHERE nodes.uuid = $1
            "#,
            Self::columns_sql(None),
            super::location::Location::columns_sql(Some("location_")),
            joins = Self::joins_sql()
        )))
        .bind(uuid)
        .fetch_one(database.read())
        .await?;

        Self::map(None, &row)
    }

    async fn by_uuid_with_transaction(
        transaction: &mut sqlx::Transaction<'_, sqlx::Postgres>,
        uuid: uuid::Uuid,
    ) -> Result<Self, crate::database::DatabaseError> {
        let row = sqlx::query(sqlx::AssertSqlSafe(format!(
            r#"
            SELECT {}, {}
            FROM nodes
            {joins}
            WHERE nodes.uuid = $1
            "#,
            Self::columns_sql(None),
            super::location::Location::columns_sql(Some("location_")),
            joins = Self::joins_sql()
        )))
        .bind(uuid)
        .fetch_one(&mut **transaction)
        .await?;

        Self::map(None, &row)
    }
}

#[derive(ToSchema, Deserialize, Validate)]
pub struct CreateNodeOptions {
    #[garde(skip)]
    pub location_uuid: uuid::Uuid,
    #[garde(skip)]
    pub backup_configuration_uuid: Option<uuid::Uuid>,
    #[garde(length(chars, min = 1, max = 255))]
    #[schema(min_length = 1, max_length = 255)]
    pub name: compact_str::CompactString,
    #[garde(length(chars, min = 1, max = 1024))]
    #[schema(min_length = 1, max_length = 1024)]
    pub description: Option<compact_str::CompactString>,
    #[garde(skip)]
    pub deployment_enabled: bool,
    #[garde(skip)]
    pub maintenance_enabled: bool,
    #[garde(length(chars, min = 3, max = 255), url)]
    #[schema(min_length = 3, max_length = 255, format = "uri")]
    pub public_url: Option<compact_str::CompactString>,
    #[garde(length(chars, min = 3, max = 255), url)]
    #[schema(min_length = 3, max_length = 255, format = "uri")]
    pub url: compact_str::CompactString,
    #[garde(length(chars, min = 3, max = 255))]
    #[schema(min_length = 3, max_length = 255)]
    pub sftp_host: Option<compact_str::CompactString>,
    #[garde(range(min = 1))]
    #[schema(minimum = 1)]
    pub sftp_port: u16,
    #[garde(range(min = 0))]
    #[schema(minimum = 0)]
    pub memory: i64,
    #[garde(range(min = 0))]
    #[schema(minimum = 0)]
    pub disk: i64,
}

#[async_trait::async_trait]
impl CreatableModel for Node {
    type CreateOptions<'a> = CreateNodeOptions;
    type CreateResult = Self;

    fn get_create_handlers() -> &'static LazyLock<CreateListenerList<Self>> {
        static CREATE_LISTENERS: LazyLock<CreateListenerList<Node>> =
            LazyLock::new(|| Arc::new(ModelHandlerList::default()));

        &CREATE_LISTENERS
    }

    async fn create_with_transaction(
        state: &crate::State,
        mut options: Self::CreateOptions<'_>,
        transaction: &mut sqlx::Transaction<'_, sqlx::Postgres>,
    ) -> Result<Self, crate::database::DatabaseError> {
        options.validate()?;

        if let Some(backup_configuration_uuid) = &options.backup_configuration_uuid {
            super::backup_configuration::BackupConfiguration::by_uuid_optional(
                &state.database,
                *backup_configuration_uuid,
            )
            .await?
            .ok_or(crate::database::InvalidRelationError(
                "backup_configuration",
            ))?;
        }

        let mut query_builder = InsertQueryBuilder::new("nodes");

        Self::run_create_handlers(&mut options, &mut query_builder, state, transaction).await?;

        let (token_id, token) = Self::generate_token();

        query_builder
            .set("location_uuid", options.location_uuid)
            .set(
                "backup_configuration_uuid",
                options.backup_configuration_uuid,
            )
            .set("name", &options.name)
            .set("description", &options.description)
            .set("deployment_enabled", options.deployment_enabled)
            .set("maintenance_enabled", options.maintenance_enabled)
            .set("public_url", &options.public_url)
            .set("url", &options.url)
            .set("sftp_host", &options.sftp_host)
            .set("sftp_port", options.sftp_port as i32)
            .set("memory", options.memory)
            .set("disk", options.disk)
            .set("token_id", token_id.clone())
            .set(
                "token",
                EncryptedString::from_plaintext(token, &state.database).await?,
            );

        let row = query_builder
            .returning("uuid")
            .fetch_one(&mut **transaction)
            .await?;
        let uuid: uuid::Uuid = row.try_get("uuid")?;

        let mut result = Self::by_uuid_with_transaction(transaction, uuid).await?;

        Self::run_after_create_handlers(&mut result, &options, state, transaction).await?;

        Ok(result)
    }
}

#[derive(ToSchema, Serialize, Deserialize, Validate, Clone, Default)]
pub struct UpdateNodeOptions {
    #[garde(skip)]
    pub location_uuid: Option<uuid::Uuid>,
    #[serde(
        default,
        skip_serializing_if = "Option::is_none",
        with = "::serde_with::rust::double_option"
    )]
    #[garde(skip)]
    pub backup_configuration_uuid: Option<Option<uuid::Uuid>>,
    #[garde(length(chars, min = 1, max = 255))]
    #[schema(min_length = 1, max_length = 255)]
    pub name: Option<compact_str::CompactString>,
    #[garde(length(chars, min = 1, max = 1024))]
    #[schema(min_length = 1, max_length = 1024)]
    #[serde(
        default,
        skip_serializing_if = "Option::is_none",
        with = "::serde_with::rust::double_option"
    )]
    pub description: Option<Option<compact_str::CompactString>>,
    #[garde(skip)]
    pub deployment_enabled: Option<bool>,
    #[garde(skip)]
    pub maintenance_enabled: Option<bool>,
    #[garde(length(chars, min = 3, max = 255), url)]
    #[schema(min_length = 3, max_length = 255, format = "uri")]
    #[serde(
        default,
        skip_serializing_if = "Option::is_none",
        with = "::serde_with::rust::double_option"
    )]
    pub public_url: Option<Option<compact_str::CompactString>>,
    #[garde(length(chars, min = 3, max = 255), url)]
    #[schema(min_length = 3, max_length = 255, format = "uri")]
    pub url: Option<compact_str::CompactString>,
    #[garde(length(chars, min = 3, max = 255))]
    #[schema(min_length = 3, max_length = 255)]
    #[serde(
        default,
        skip_serializing_if = "Option::is_none",
        with = "::serde_with::rust::double_option"
    )]
    pub sftp_host: Option<Option<compact_str::CompactString>>,
    #[garde(range(min = 1))]
    #[schema(minimum = 1)]
    pub sftp_port: Option<u16>,
    #[garde(range(min = 0))]
    #[schema(minimum = 0)]
    pub memory: Option<i64>,
    #[garde(range(min = 0))]
    #[schema(minimum = 0)]
    pub disk: Option<i64>,
}

#[async_trait::async_trait]
impl UpdatableModel for Node {
    type UpdateOptions = UpdateNodeOptions;

    fn get_update_handlers() -> &'static LazyLock<UpdateHandlerList<Self>> {
        static UPDATE_LISTENERS: LazyLock<UpdateHandlerList<Node>> =
            LazyLock::new(|| Arc::new(ModelHandlerList::default()));

        &UPDATE_LISTENERS
    }

    async fn update(
        &mut self,
        state: &crate::State,
        options: Self::UpdateOptions,
    ) -> Result<(), crate::database::DatabaseError> {
        let mut transaction = state.database.write().begin().await?;

        if let Err(err) = self
            .update_with_transaction(state, options, &mut transaction)
            .await
        {
            transaction.rollback().await?;
            return Err(err);
        }

        transaction.commit().await?;

        super::invalidate_cache_keys(&state.database, &self.cache_invalidation_keys()).await;
        self.invalidate_cached_servers(&state.database).await;

        Ok(())
    }

    async fn update_with_transaction(
        &mut self,
        state: &crate::State,
        mut options: Self::UpdateOptions,
        transaction: &mut sqlx::Transaction<'_, sqlx::Postgres>,
    ) -> Result<(), crate::database::DatabaseError> {
        options.validate()?;

        let location = if let Some(location_uuid) = options.location_uuid {
            Some(
                super::location::Location::by_uuid_optional(&state.database, location_uuid)
                    .await?
                    .ok_or(crate::database::InvalidRelationError("location"))?,
            )
        } else {
            None
        };

        let backup_configuration =
            if let Some(backup_configuration_uuid) = &options.backup_configuration_uuid {
                match backup_configuration_uuid {
                    Some(uuid) => {
                        super::backup_configuration::BackupConfiguration::by_uuid_optional(
                            &state.database,
                            *uuid,
                        )
                        .await?
                        .ok_or(crate::database::InvalidRelationError(
                            "backup_configuration",
                        ))?;

                        Some(Some(
                            super::backup_configuration::BackupConfiguration::get_fetchable(*uuid),
                        ))
                    }
                    None => Some(None),
                }
            } else {
                None
            };

        let mut query_builder = UpdateQueryBuilder::new("nodes");

        self.run_update_handlers(&mut options, &mut query_builder, state, transaction)
            .await?;

        query_builder
            .set("location_uuid", options.location_uuid.as_ref())
            .set(
                "backup_configuration_uuid",
                options
                    .backup_configuration_uuid
                    .as_ref()
                    .map(|u| u.as_ref()),
            )
            .set("name", options.name.as_ref())
            .set(
                "description",
                options.description.as_ref().map(|d| d.as_ref()),
            )
            .set("deployment_enabled", options.deployment_enabled)
            .set("maintenance_enabled", options.maintenance_enabled)
            .set(
                "public_url",
                options.public_url.as_ref().map(|u| u.as_ref()),
            )
            .set("url", options.url.as_ref())
            .set("sftp_host", options.sftp_host.as_ref().map(|h| h.as_ref()))
            .set("sftp_port", options.sftp_port.as_ref().map(|p| *p as i32))
            .set("memory", options.memory.as_ref())
            .set("disk", options.disk.as_ref())
            .where_eq("uuid", self.uuid);

        query_builder.execute(&mut **transaction).await?;

        if let Some(location) = location {
            self.location = location;
        }
        if let Some(backup_configuration) = backup_configuration {
            self.backup_configuration = backup_configuration;
        }
        if let Some(name) = options.name {
            self.name = name;
        }
        if let Some(description) = options.description {
            self.description = description;
        }
        if let Some(deployment_enabled) = options.deployment_enabled {
            self.deployment_enabled = deployment_enabled;
        }
        if let Some(maintenance_enabled) = options.maintenance_enabled {
            self.maintenance_enabled = maintenance_enabled;
        }
        if let Some(public_url) = options.public_url {
            self.public_url = public_url
                .try_map(|url| url.parse())
                .map_err(anyhow::Error::new)?;
        }
        if let Some(url) = options.url {
            self.url = url.parse().map_err(anyhow::Error::new)?;
        }
        if let Some(sftp_host) = options.sftp_host {
            self.sftp_host = sftp_host;
        }
        if let Some(sftp_port) = options.sftp_port {
            self.sftp_port = sftp_port as i32;
        }
        if let Some(memory) = options.memory {
            self.memory = memory;
        }
        if let Some(disk) = options.disk {
            self.disk = disk;
        }

        self.run_after_update_handlers(state, transaction).await?;

        Ok(())
    }
}

#[async_trait::async_trait]
impl DeletableModel for Node {
    type DeleteOptions = ();

    fn get_delete_handlers() -> &'static LazyLock<DeleteHandlerList<Self>> {
        static DELETE_LISTENERS: LazyLock<DeleteHandlerList<Node>> =
            LazyLock::new(|| Arc::new(ModelHandlerList::default()));

        &DELETE_LISTENERS
    }

    async fn delete_with_transaction(
        &self,
        state: &crate::State,
        options: Self::DeleteOptions,
        transaction: &mut sqlx::Transaction<'_, sqlx::Postgres>,
    ) -> Result<(), anyhow::Error> {
        if self.is_all_in_one_node() && state.container_type.is_all_in_one() {
            return Err(anyhow::anyhow!("The AIO node cannot be deleted"));
        }

        self.run_delete_handlers(&options, state, transaction)
            .await?;

        crate::tunnel::bump_epoch_if_node_on_mesh(transaction, self.uuid).await?;

        sqlx::query(
            r#"
            DELETE FROM nodes
            WHERE nodes.uuid = $1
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

#[derive(Validate)]
pub struct DuplicateNodeOptions {
    #[garde(length(chars, min = 1, max = 255))]
    pub name: compact_str::CompactString,
}

#[async_trait::async_trait]
impl DuplicableModel for Node {
    type DuplicateOptions<'a> = DuplicateNodeOptions;
    type DuplicateResult = Self;

    fn get_duplicate_handlers() -> &'static LazyLock<DuplicateHandlerList<Self>> {
        static DUPLICATE_LISTENERS: LazyLock<DuplicateHandlerList<Node>> =
            LazyLock::new(|| Arc::new(ModelHandlerList::default()));

        &DUPLICATE_LISTENERS
    }

    async fn duplicate_with_transaction(
        &self,
        state: &crate::State,
        options: Self::DuplicateOptions<'_>,
        transaction: &mut sqlx::Transaction<'_, sqlx::Postgres>,
    ) -> Result<Self, crate::database::DatabaseError> {
        options.validate()?;

        self.run_duplicate_handlers(&options, state, transaction)
            .await?;

        let mut query_builder = InsertQueryBuilder::new("nodes");

        let (token_id, token) = Self::generate_token();

        query_builder
            .set("location_uuid", self.location.uuid)
            .set(
                "backup_configuration_uuid",
                self.backup_configuration.as_ref().map(|c| c.uuid),
            )
            .set("name", &options.name)
            .set("description", &self.description)
            .set("deployment_enabled", self.deployment_enabled)
            .set("maintenance_enabled", self.maintenance_enabled)
            .set("public_url", self.public_url.as_ref().map(|u| u.as_str()))
            .set("url", self.url.as_str())
            .set("sftp_host", &self.sftp_host)
            .set("sftp_port", self.sftp_port)
            .set("memory", self.memory)
            .set("disk", self.disk)
            .set("token_id", token_id)
            .set(
                "token",
                EncryptedString::from_plaintext(token, &state.database).await?,
            );

        let row = query_builder
            .returning("uuid")
            .fetch_one(&mut **transaction)
            .await?;
        let uuid: uuid::Uuid = row.try_get("uuid")?;

        let mut node = Self::by_uuid_with_transaction(transaction, uuid).await?;

        sqlx::query!(
            "INSERT INTO node_mounts (node_uuid, mount_uuid)
            SELECT $1, node_mounts.mount_uuid
            FROM node_mounts
            WHERE node_mounts.node_uuid = $2",
            node.uuid,
            self.uuid,
        )
        .execute(&mut **transaction)
        .await?;

        sqlx::query(
            "INSERT INTO node_devices (node_uuid, device_uuid)
            SELECT $1, node_devices.device_uuid
            FROM node_devices
            WHERE node_devices.node_uuid = $2",
        )
        .bind(node.uuid)
        .bind(self.uuid)
        .execute(&mut **transaction)
        .await?;

        sqlx::query!(
            "INSERT INTO node_database_hosts (node_uuid, database_host_uuid)
            SELECT $1, node_database_hosts.database_host_uuid
            FROM node_database_hosts
            WHERE node_database_hosts.node_uuid = $2",
            node.uuid,
            self.uuid,
        )
        .execute(&mut **transaction)
        .await?;

        sqlx::query!(
            "INSERT INTO node_database_agent_hosts (node_uuid, database_agent_host_uuid)
            SELECT $1, node_database_agent_hosts.database_agent_host_uuid
            FROM node_database_agent_hosts
            WHERE node_database_agent_hosts.node_uuid = $2",
            node.uuid,
            self.uuid,
        )
        .execute(&mut **transaction)
        .await?;

        self.run_after_duplicate_handlers(&mut node, &options, state, transaction)
            .await?;

        Ok(node)
    }
}

#[schema_extension_derive::extendible]
#[init_args(Node, crate::State)]
#[hook_args(crate::State)]
#[derive(ToSchema, Serialize)]
#[schema(title = "Node")]
pub struct AdminApiNode {
    pub uuid: uuid::Uuid,
    pub location: super::location::AdminApiLocationRef,
    pub backup_configuration: Option<super::backup_configuration::AdminApiBackupConfigurationRef>,

    pub name: compact_str::CompactString,
    pub description: Option<compact_str::CompactString>,

    pub deployment_enabled: bool,
    pub maintenance_enabled: bool,

    #[schema(format = "uri")]
    pub public_url: Option<String>,
    #[schema(format = "uri")]
    pub url: String,
    pub sftp_host: Option<compact_str::CompactString>,
    pub sftp_port: i32,

    pub memory: i64,
    pub disk: i64,

    pub created: chrono::DateTime<chrono::Utc>,
}

#[derive(ToSchema, Serialize)]
#[schema(title = "AdminNodeRef")]
pub struct AdminApiNodeRef {
    pub uuid: uuid::Uuid,
    pub name: compact_str::CompactString,
}

#[derive(ToSchema, Serialize)]
#[schema(title = "AdminNodeSummary")]
pub struct AdminApiNodeSummary {
    pub uuid: uuid::Uuid,
    pub location: super::location::AdminApiLocationRef,

    pub name: compact_str::CompactString,

    #[schema(format = "uri")]
    pub url: String,
    pub sftp_host: Option<compact_str::CompactString>,
    pub sftp_port: i32,

    pub memory: i64,
    pub disk: i64,
}

impl IntoAdminApiRefObject for Node {
    type AdminApiRefObject = AdminApiNodeRef;

    #[inline]
    fn into_admin_ref_api_object(self) -> Self::AdminApiRefObject {
        AdminApiNodeRef {
            uuid: self.uuid,
            name: self.name,
        }
    }
}

impl Node {
    #[inline]
    pub fn into_admin_summary_api_object(self) -> AdminApiNodeSummary {
        AdminApiNodeSummary {
            uuid: self.uuid,
            location: self.location.into_admin_ref_api_object(),
            name: self.name,
            url: self.url.to_string(),
            sftp_host: self.sftp_host,
            sftp_port: self.sftp_port,
            memory: self.memory,
            disk: self.disk,
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    // firewall_supported
    #[test]
    fn firewall_is_unsupported_without_a_firewall_section() {
        let config = wings_api::Config(json!({ "docker": { "network": {} } }));

        assert!(!firewall_supported(&config).unwrap());
    }

    #[test]
    fn firewall_is_supported_when_the_section_has_no_backend() {
        let config = wings_api::Config(json!({ "docker": { "firewall": {} } }));

        assert!(firewall_supported(&config).unwrap());
    }

    #[test]
    fn firewall_is_unsupported_when_the_backend_is_disabled() {
        let config = wings_api::Config(json!({
            "docker": { "firewall": { "backend": "disabled" } },
        }));

        assert!(!firewall_supported(&config).unwrap());
    }

    #[test]
    fn unknown_firewall_backends_count_as_supported() {
        let config = wings_api::Config(json!({
            "docker": { "firewall": { "backend": "some_future_backend", "new_option": 1 } },
        }));

        assert!(firewall_supported(&config).unwrap());
    }

    #[test]
    fn firewall_is_unsupported_when_rootless() {
        let rootless = wings_api::Config(json!({
            "system": { "user": { "rootless": { "enabled": true } } },
            "docker": { "firewall": { "backend": "nftables" } },
        }));
        let rootful = wings_api::Config(json!({
            "system": { "user": { "rootless": { "enabled": false } } },
            "docker": { "firewall": { "backend": "nftables" } },
        }));

        assert!(!firewall_supported(&rootless).unwrap());
        assert!(firewall_supported(&rootful).unwrap());
    }
}
