use crate::{
    models::{InsertQueryBuilder, UpdateQueryBuilder},
    prelude::*,
    response::ApiResponse,
};
use axum::http::StatusCode;
use garde::Validate;
use rand::distr::SampleString;
use serde::{Deserialize, Serialize};
use sqlx::{Row, postgres::PgRow};
use std::{
    collections::BTreeMap,
    sync::{Arc, LazyLock},
};
use utoipa::ToSchema;

#[derive(Serialize, Deserialize, Clone)]
pub struct AdminApiKey {
    pub uuid: uuid::Uuid,
    pub creator: Option<Fetchable<super::user::User>>,

    pub name: compact_str::CompactString,
    pub key_start: compact_str::CompactString,
    pub allowed_ips: Vec<sqlx::types::ipnetwork::IpNetwork>,

    pub enabled: bool,

    pub admin_permissions: Arc<Vec<compact_str::CompactString>>,
    pub server_permissions: Arc<Vec<compact_str::CompactString>>,

    pub unrestricted_admin: bool,

    pub last_used: Option<chrono::NaiveDateTime>,
    pub expires: Option<chrono::NaiveDateTime>,
    pub created: chrono::NaiveDateTime,

    extension_data: super::ModelExtensionData,
}

impl BaseModel for AdminApiKey {
    const NAME: &'static str = "admin_api_key";
    const TABLE: &'static str = "admin_api_keys";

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
                "admin_api_keys.uuid",
                compact_str::format_compact!("{prefix}uuid"),
            ),
            (
                "admin_api_keys.creator_uuid",
                compact_str::format_compact!("{prefix}creator_uuid"),
            ),
            (
                "admin_api_keys.name",
                compact_str::format_compact!("{prefix}name"),
            ),
            (
                "admin_api_keys.key_start",
                compact_str::format_compact!("{prefix}key_start"),
            ),
            (
                "admin_api_keys.allowed_ips",
                compact_str::format_compact!("{prefix}allowed_ips"),
            ),
            (
                "admin_api_keys.enabled",
                compact_str::format_compact!("{prefix}enabled"),
            ),
            (
                "admin_api_keys.admin_permissions",
                compact_str::format_compact!("{prefix}admin_permissions"),
            ),
            (
                "admin_api_keys.server_permissions",
                compact_str::format_compact!("{prefix}server_permissions"),
            ),
            (
                "admin_api_keys.unrestricted_admin",
                compact_str::format_compact!("{prefix}unrestricted_admin"),
            ),
            (
                "admin_api_keys.last_used",
                compact_str::format_compact!("{prefix}last_used"),
            ),
            (
                "admin_api_keys.expires",
                compact_str::format_compact!("{prefix}expires"),
            ),
            (
                "admin_api_keys.created",
                compact_str::format_compact!("{prefix}created"),
            ),
        ])
    }

    #[inline]
    fn map(prefix: Option<&str>, row: &PgRow) -> Result<Self, crate::database::DatabaseError> {
        let prefix = prefix.unwrap_or_default();

        Ok(Self {
            uuid: row.try_get(compact_str::format_compact!("{prefix}uuid").as_str())?,
            creator: super::user::User::get_fetchable_from_row(
                row,
                compact_str::format_compact!("{prefix}creator_uuid"),
            ),
            name: row.try_get(compact_str::format_compact!("{prefix}name").as_str())?,
            key_start: row.try_get(compact_str::format_compact!("{prefix}key_start").as_str())?,
            allowed_ips: row
                .try_get(compact_str::format_compact!("{prefix}allowed_ips").as_str())?,
            enabled: row.try_get(compact_str::format_compact!("{prefix}enabled").as_str())?,
            admin_permissions: Arc::new(
                row.try_get(compact_str::format_compact!("{prefix}admin_permissions").as_str())?,
            ),
            server_permissions: Arc::new(
                row.try_get(compact_str::format_compact!("{prefix}server_permissions").as_str())?,
            ),
            unrestricted_admin: row
                .try_get(compact_str::format_compact!("{prefix}unrestricted_admin").as_str())?,
            last_used: row.try_get(compact_str::format_compact!("{prefix}last_used").as_str())?,
            expires: row.try_get(compact_str::format_compact!("{prefix}expires").as_str())?,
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
impl ResolvableModel for AdminApiKey {
    type Fingerprint = compact_str::CompactString;

    fn uuid(&self) -> uuid::Uuid {
        self.uuid
    }

    fn fingerprint(&self) -> Self::Fingerprint {
        self.key_start.clone()
    }

    async fn resolve(
        database: &crate::database::Database,
        identifier: &str,
    ) -> Result<Option<Self>, anyhow::Error> {
        let row = sqlx::query(sqlx::AssertSqlSafe(format!(
            r#"
            SELECT {}
            FROM admin_api_keys
            WHERE admin_api_keys.key = $1
            AND admin_api_keys.deleted IS NULL AND (admin_api_keys.expires IS NULL OR admin_api_keys.expires > NOW())
            "#,
            Self::columns_sql(None)
        )))
        .bind(crate::crypt::token_digest(identifier))
        .fetch_optional(database.read())
        .await?;

        Ok(row.try_map(|row| Self::map(None, &row))?)
    }
}

impl AdminApiKey {
    pub const KEY_PREFIX: &'static str = "c7sa_";

    pub fn can_manage(
        &self,
        permissions: &super::user::PermissionManager,
    ) -> Result<(), ApiResponse> {
        permissions.can_manage_admin_api_keys()?;

        if !permissions.can_grant(&self.admin_permissions, &self.server_permissions) {
            return Err(
                ApiResponse::error("permissions: more permissions than self")
                    .with_status(StatusCode::FORBIDDEN),
            );
        }

        if self.unrestricted_admin && !permissions.is_unrestricted_admin() {
            return Err(ApiResponse::error(
                "only administrators can manage an api key with unrestricted admin access",
            )
            .with_status(StatusCode::FORBIDDEN));
        }

        Ok(())
    }

    fn generate_key() -> String {
        format!(
            "{}{}",
            Self::KEY_PREFIX,
            rand::distr::Alphanumeric.sample_string(&mut rand::rng(), 43)
        )
    }

    /// Returns the API key for the given key string, if it is valid and has not expired.
    ///
    /// The row is cached until it is written to.
    pub async fn by_key_cached(
        database: &crate::database::Database,
        key: &str,
    ) -> Result<Option<Self>, anyhow::Error> {
        let Some(api_key) = Self::resolve_cached(database, key).await? else {
            return Ok(None);
        };

        if api_key
            .expires
            .is_some_and(|expires| expires <= chrono::Utc::now().naive_utc())
        {
            return Ok(None);
        }

        Ok(Some(api_key))
    }

    pub fn allows_ip(&self, ip: std::net::IpAddr) -> bool {
        self.allowed_ips.is_empty()
            || self
                .allowed_ips
                .iter()
                .any(|allowed_ip| allowed_ip.contains(ip))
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
                FROM admin_api_keys
                WHERE {search}
                    AND admin_api_keys.deleted IS NULL AND (admin_api_keys.expires IS NULL OR admin_api_keys.expires > NOW())
                "#,
                search = super::search_sql(1, &["admin_api_keys.name"], &["admin_api_keys.uuid"]),
            ),
            "admin_api_keys.created, admin_api_keys.uuid",
        )
        .bind(search)
        .fetch(database, page, per_page)
        .await
    }

    pub async fn by_uuids(
        database: &crate::database::Database,
        uuids: &[uuid::Uuid],
    ) -> Result<Vec<Self>, crate::database::DatabaseError> {
        let rows = sqlx::query(sqlx::AssertSqlSafe(format!(
            r#"
            SELECT {}
            FROM admin_api_keys
            WHERE admin_api_keys.uuid = ANY($1) AND admin_api_keys.deleted IS NULL
            "#,
            Self::columns_sql(None)
        )))
        .bind(uuids)
        .fetch_all(database.read())
        .await?;

        rows.into_iter()
            .map(|row| Self::map(None, &row))
            .try_collect_vec()
    }

    pub async fn delete_expired(database: &crate::database::Database) -> Result<u64, sqlx::Error> {
        Ok(sqlx::query(
            r#"
            UPDATE admin_api_keys
            SET deleted = NOW(), key = encode(sha256(gen_random_uuid()::text::bytea), 'hex')
            WHERE admin_api_keys.deleted IS NULL AND admin_api_keys.expires IS NOT NULL AND admin_api_keys.expires < NOW()
            "#,
        )
        .execute(database.write())
        .await?
        .rows_affected())
    }

    pub async fn update_last_used(&self, database: &Arc<crate::database::Database>) {
        let uuid = self.uuid;
        let now = chrono::Utc::now().naive_utc();

        database
            .batch_action("update_admin_api_key", uuid, {
                let database = database.clone();

                async move {
                    sqlx::query(
                        "UPDATE admin_api_keys
                        SET last_used = $2
                        WHERE admin_api_keys.uuid = $1",
                    )
                    .bind(uuid)
                    .bind(now)
                    .execute(database.write())
                    .await?;

                    Ok(())
                }
            })
            .await;
    }

    pub async fn recreate(
        &mut self,
        database: &crate::database::Database,
    ) -> Result<String, crate::database::DatabaseError> {
        let new_key = Self::generate_key();

        sqlx::query(
            r#"
            UPDATE admin_api_keys
            SET key_start = $1, key = $2
            WHERE admin_api_keys.uuid = $3 AND admin_api_keys.deleted IS NULL
            "#,
        )
        .bind(&new_key[0..16])
        .bind(crate::crypt::token_digest(&new_key))
        .bind(self.uuid)
        .execute(database.write())
        .await?;

        self.key_start = new_key[0..16].into();

        Self::invalidate_cached(database, self.uuid).await;

        Ok(new_key)
    }
}

#[async_trait::async_trait]
impl IntoAdminApiObject for AdminApiKey {
    type AdminApiObject = AdminApiAdminApiKey;
    type ExtraArgs<'a> = &'a crate::storage::StorageUrlRetriever<'a>;

    async fn into_admin_api_object<'a>(
        self,
        state: &crate::State,
        storage_url_retriever: Self::ExtraArgs<'a>,
    ) -> Result<Self::AdminApiObject, crate::database::DatabaseError> {
        let api_object = AdminApiAdminApiKey::init_hooks(&self, state).await?;

        let creator = match self.creator {
            Some(creator) => match creator.fetch_optional_cached(&state.database).await? {
                Some(creator) => Some(
                    creator
                        .into_api_object(state, storage_url_retriever)
                        .await?,
                ),
                None => None,
            },
            None => None,
        };

        let api_object = finish_extendible!(
            AdminApiAdminApiKey {
                uuid: self.uuid,
                creator,
                name: self.name,
                key_start: self.key_start,
                allowed_ips: self.allowed_ips,
                enabled: self.enabled,
                admin_permissions: self.admin_permissions,
                server_permissions: self.server_permissions,
                unrestricted_admin: self.unrestricted_admin,
                last_used: self.last_used.map(|dt| dt.and_utc()),
                expires: self.expires.map(|dt| dt.and_utc()),
                created: self.created.and_utc(),
            },
            api_object,
            state
        )?;

        Ok(api_object)
    }
}

#[derive(ToSchema, Deserialize, Validate)]
pub struct CreateAdminApiKeyOptions {
    #[garde(skip)]
    pub creator_uuid: Option<uuid::Uuid>,

    #[garde(length(chars, min = 3, max = 31))]
    #[schema(min_length = 3, max_length = 31)]
    pub name: compact_str::CompactString,
    #[garde(skip)]
    #[schema(value_type = Vec<String>)]
    pub allowed_ips: Vec<sqlx::types::ipnetwork::IpNetwork>,

    #[garde(skip)]
    pub enabled: bool,

    #[garde(
        length(min = 1),
        custom(crate::permissions::validate_admin_permissions)
    )]
    #[schema(min_items = 1)]
    pub admin_permissions: Vec<compact_str::CompactString>,
    #[garde(custom(crate::permissions::validate_server_permissions))]
    pub server_permissions: Vec<compact_str::CompactString>,

    #[garde(skip)]
    pub unrestricted_admin: bool,

    #[garde(inner(custom(crate::utils::validate_time_in_future)))]
    pub expires: Option<chrono::DateTime<chrono::Utc>>,
}

#[async_trait::async_trait]
impl CreatableModel for AdminApiKey {
    type CreateOptions<'a> = CreateAdminApiKeyOptions;
    type CreateResult = (String, Self);

    fn get_create_handlers() -> &'static LazyLock<CreateListenerList<Self>> {
        static CREATE_LISTENERS: LazyLock<CreateListenerList<AdminApiKey>> =
            LazyLock::new(|| Arc::new(ModelHandlerList::default()));

        &CREATE_LISTENERS
    }

    async fn create_with_transaction(
        state: &crate::State,
        mut options: Self::CreateOptions<'_>,
        transaction: &mut sqlx::Transaction<'_, sqlx::Postgres>,
    ) -> Result<Self::CreateResult, crate::database::DatabaseError> {
        options.validate()?;

        let key = Self::generate_key();

        let mut query_builder = InsertQueryBuilder::new("admin_api_keys");

        Self::run_create_handlers(&mut options, &mut query_builder, state, transaction).await?;

        query_builder
            .set("creator_uuid", options.creator_uuid)
            .set("name", &options.name)
            .set("key_start", &key[0..16])
            .set("key", crate::crypt::token_digest(&key))
            .set("allowed_ips", &options.allowed_ips)
            .set("enabled", options.enabled)
            .set("admin_permissions", &options.admin_permissions)
            .set("server_permissions", &options.server_permissions)
            .set("unrestricted_admin", options.unrestricted_admin)
            .set("expires", options.expires.map(|d| d.naive_utc()));

        let row = query_builder
            .returning(&Self::columns_sql(None))
            .fetch_one(&mut **transaction)
            .await?;
        let admin_api_key = Self::map(None, &row)?;

        let mut result = (key, admin_api_key);

        Self::run_after_create_handlers(&mut result, &options, state, transaction).await?;

        Ok(result)
    }
}

#[derive(ToSchema, Serialize, Deserialize, Validate, Default)]
pub struct UpdateAdminApiKeyOptions {
    #[garde(length(chars, min = 3, max = 31))]
    #[schema(min_length = 3, max_length = 31)]
    pub name: Option<compact_str::CompactString>,
    #[garde(skip)]
    #[schema(value_type = Vec<String>)]
    pub allowed_ips: Option<Vec<sqlx::types::ipnetwork::IpNetwork>>,

    #[garde(skip)]
    pub enabled: Option<bool>,

    #[garde(inner(
        length(min = 1),
        custom(crate::permissions::validate_admin_permissions)
    ))]
    #[schema(min_items = 1)]
    pub admin_permissions: Option<Vec<compact_str::CompactString>>,
    #[garde(inner(custom(crate::permissions::validate_server_permissions)))]
    pub server_permissions: Option<Vec<compact_str::CompactString>>,

    #[garde(skip)]
    pub unrestricted_admin: Option<bool>,

    #[garde(inner(inner(custom(crate::utils::validate_time_in_future))))]
    #[serde(
        default,
        skip_serializing_if = "Option::is_none",
        with = "::serde_with::rust::double_option"
    )]
    pub expires: Option<Option<chrono::DateTime<chrono::Utc>>>,
}

#[async_trait::async_trait]
impl UpdatableModel for AdminApiKey {
    type UpdateOptions = UpdateAdminApiKeyOptions;

    fn get_update_handlers() -> &'static LazyLock<UpdateHandlerList<Self>> {
        static UPDATE_LISTENERS: LazyLock<UpdateHandlerList<AdminApiKey>> =
            LazyLock::new(|| Arc::new(ModelHandlerList::default()));

        &UPDATE_LISTENERS
    }

    async fn update(
        &mut self,
        state: &crate::State,
        options: Self::UpdateOptions,
    ) -> Result<(), crate::database::DatabaseError> {
        let scope_changed = options.allowed_ips.is_some()
            || options.enabled.is_some()
            || options.admin_permissions.is_some()
            || options.server_permissions.is_some()
            || options.unrestricted_admin.is_some()
            || options.expires.is_some();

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

        if scope_changed {
            super::node::Node::invalidate_permissions_everywhere(
                &state.database,
                super::node::PermissionsInvalidation {
                    revoke_credentials: vec![self.uuid],
                    ..Default::default()
                },
            );
        }

        Ok(())
    }

    async fn update_with_transaction(
        &mut self,
        state: &crate::State,
        mut options: Self::UpdateOptions,
        transaction: &mut sqlx::Transaction<'_, sqlx::Postgres>,
    ) -> Result<(), crate::database::DatabaseError> {
        options.validate()?;

        let mut query_builder = UpdateQueryBuilder::new("admin_api_keys");

        self.run_update_handlers(&mut options, &mut query_builder, state, transaction)
            .await?;

        query_builder
            .set("name", options.name.as_ref())
            .set("allowed_ips", options.allowed_ips.as_ref())
            .set("enabled", options.enabled)
            .set("admin_permissions", options.admin_permissions.as_ref())
            .set("server_permissions", options.server_permissions.as_ref())
            .set("unrestricted_admin", options.unrestricted_admin)
            .set(
                "expires",
                options
                    .expires
                    .as_ref()
                    .map(|e| e.as_ref().map(|d| d.naive_utc())),
            )
            .where_eq("uuid", self.uuid);

        query_builder.execute(&mut **transaction).await?;

        if let Some(name) = options.name {
            self.name = name;
        }
        if let Some(allowed_ips) = options.allowed_ips {
            self.allowed_ips = allowed_ips;
        }
        if let Some(enabled) = options.enabled {
            self.enabled = enabled;
        }
        if let Some(admin_permissions) = options.admin_permissions {
            self.admin_permissions = Arc::new(admin_permissions);
        }
        if let Some(server_permissions) = options.server_permissions {
            self.server_permissions = Arc::new(server_permissions);
        }
        if let Some(unrestricted_admin) = options.unrestricted_admin {
            self.unrestricted_admin = unrestricted_admin;
        }
        if let Some(expires) = options.expires {
            self.expires = expires.map(|d| d.naive_utc());
        }

        self.run_after_update_handlers(state, transaction).await?;

        Ok(())
    }
}

#[async_trait::async_trait]
impl ByUuid for AdminApiKey {
    async fn by_uuid(
        database: &crate::database::Database,
        uuid: uuid::Uuid,
    ) -> Result<Self, crate::database::DatabaseError> {
        let row = sqlx::query(sqlx::AssertSqlSafe(format!(
            r#"
            SELECT {}
            FROM admin_api_keys
            WHERE admin_api_keys.uuid = $1 AND admin_api_keys.deleted IS NULL AND (admin_api_keys.expires IS NULL OR admin_api_keys.expires > NOW())
            "#,
            Self::columns_sql(None)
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
            SELECT {}
            FROM admin_api_keys
            WHERE admin_api_keys.uuid = $1 AND admin_api_keys.deleted IS NULL AND (admin_api_keys.expires IS NULL OR admin_api_keys.expires > NOW())
            "#,
            Self::columns_sql(None)
        )))
        .bind(uuid)
        .fetch_one(&mut **transaction)
        .await?;

        Self::map(None, &row)
    }
}

#[async_trait::async_trait]
impl DeletableModel for AdminApiKey {
    type DeleteOptions = ();

    fn get_delete_handlers() -> &'static LazyLock<DeleteHandlerList<Self>> {
        static DELETE_LISTENERS: LazyLock<DeleteHandlerList<AdminApiKey>> =
            LazyLock::new(|| Arc::new(ModelHandlerList::default()));

        &DELETE_LISTENERS
    }

    async fn delete(
        &self,
        state: &crate::State,
        options: Self::DeleteOptions,
    ) -> Result<(), anyhow::Error> {
        let mut transaction = state.database.write().begin().await?;

        if let Err(err) = self
            .delete_with_transaction(state, options, &mut transaction)
            .await
        {
            transaction.rollback().await?;
            return Err(err);
        }

        transaction.commit().await?;

        super::invalidate_cache_keys(&state.database, &self.cache_invalidation_keys()).await;

        super::node::Node::invalidate_permissions_everywhere(
            &state.database,
            super::node::PermissionsInvalidation {
                revoke_credentials: vec![self.uuid],
                ..Default::default()
            },
        );

        Ok(())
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
            UPDATE admin_api_keys
            SET deleted = NOW(), key = encode(sha256(gen_random_uuid()::text::bytea), 'hex')
            WHERE admin_api_keys.uuid = $1 AND admin_api_keys.deleted IS NULL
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

#[derive(Serialize, Deserialize, Clone)]
pub struct AdminApiKeyRef {
    pub uuid: uuid::Uuid,
    pub name: compact_str::CompactString,
}

impl From<AdminApiKeyRef> for ApiAdminApiKeyRef {
    #[inline]
    fn from(admin_api_key: AdminApiKeyRef) -> Self {
        Self {
            uuid: admin_api_key.uuid,
            name: admin_api_key.name,
        }
    }
}

#[derive(ToSchema, Serialize)]
#[schema(title = "AdminApiKeyRef")]
pub struct ApiAdminApiKeyRef {
    pub uuid: uuid::Uuid,
    pub name: compact_str::CompactString,
}

#[schema_extension_derive::extendible]
#[init_args(AdminApiKey, crate::State)]
#[hook_args(crate::State)]
#[derive(ToSchema, Serialize)]
#[schema(title = "AdminAdminApiKey")]
pub struct AdminApiAdminApiKey {
    pub uuid: uuid::Uuid,
    pub creator: Option<super::user::ApiUser>,

    pub name: compact_str::CompactString,
    pub key_start: compact_str::CompactString,
    #[schema(value_type = Vec<String>)]
    pub allowed_ips: Vec<sqlx::types::ipnetwork::IpNetwork>,

    pub enabled: bool,

    pub admin_permissions: Arc<Vec<compact_str::CompactString>>,
    pub server_permissions: Arc<Vec<compact_str::CompactString>>,

    pub unrestricted_admin: bool,

    pub last_used: Option<chrono::DateTime<chrono::Utc>>,
    pub expires: Option<chrono::DateTime<chrono::Utc>>,
    pub created: chrono::DateTime<chrono::Utc>,
}
