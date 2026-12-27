use crate::{database::DatabaseError, prelude::IteratorExt};
use compact_str::CompactStringExt;
use futures_util::{StreamExt, TryStreamExt};
use garde::Validate;
use parking_lot::RwLock;
use serde::{Deserialize, Serialize, de::DeserializeOwned};
use sha2::Digest;
use sqlx::{
    Arguments, Postgres, QueryBuilder, Row,
    encode::IsNull,
    error::BoxDynError,
    postgres::{PgArgumentBuffer, PgArguments, PgRow, PgTypeInfo},
};
use std::{
    collections::{BTreeMap, HashSet},
    fmt::Write,
    marker::PhantomData,
    pin::Pin,
    sync::{Arc, LazyLock},
};
use utoipa::ToSchema;

pub mod admin_activity;
pub mod admin_api_key;
pub mod announcement;
pub mod backup_configuration;
pub mod database_agent_host;
pub mod database_agent_template;
pub mod database_host;
pub mod device;
pub mod egg_configuration;
pub mod egg_repository;
pub mod egg_repository_egg;
pub mod location;
pub mod location_database_agent_host;
pub mod location_database_host;
pub mod mount;
pub mod nest;
pub mod nest_egg;
pub mod nest_egg_device;
pub mod nest_egg_mount;
pub mod nest_egg_variable;
pub mod node;
pub mod node_allocation;
pub mod node_database_agent_host;
pub mod node_database_host;
pub mod node_device;
pub mod node_mount;
pub mod node_tunnel;
pub mod oauth_provider;
pub mod oauth_provider_mapping;
pub mod registration_email_verification;
pub mod role;
pub mod server;
pub mod server_activity;
pub mod server_allocation;
pub mod server_backup;
pub mod server_backup_group;
pub mod server_database;
pub mod server_database_instance;
pub mod server_device;
pub mod server_mount;
pub mod server_schedule;
pub mod server_schedule_step;
pub mod server_subuser;
pub mod server_tunnel;
pub mod server_variable;
pub mod system_backup_policy;
pub mod system_backup_policy_database_agent_host;
pub mod system_backup_policy_location;
pub mod system_backup_policy_node;
pub mod system_backup_policy_run;
pub mod system_backup_policy_run_target;
pub mod system_backup_policy_server;
pub mod team;
pub mod team_activity;
pub mod team_member;
pub mod team_preset;
pub mod user;
pub mod user_activity;
pub mod user_api_key;
pub mod user_command_snippet;
pub mod user_email_verification;
pub mod user_oauth_link;
pub mod user_password_reset;
pub mod user_recovery_code;
pub mod user_security_key;
pub mod user_server_group;
pub mod user_session;
pub mod user_ssh_key;
pub mod user_two_factor_code;

#[derive(ToSchema, Validate, Deserialize, Serialize)]
pub struct PaginationParams {
    #[garde(range(min = 1, max = 1_000_000))]
    #[schema(minimum = 1, maximum = 1_000_000)]
    #[serde(default = "Pagination::default_page")]
    pub page: i64,
    #[garde(range(min = 1, max = 100))]
    #[schema(minimum = 1, maximum = 100)]
    #[serde(default = "Pagination::default_per_page")]
    pub per_page: i64,
}

#[derive(ToSchema, Validate, Deserialize, Serialize)]
pub struct PaginationParamsWithSearch {
    #[garde(range(min = 1, max = 1_000_000))]
    #[schema(minimum = 1, maximum = 1_000_000)]
    #[serde(default = "Pagination::default_page")]
    pub page: i64,
    #[garde(range(min = 1, max = 100))]
    #[schema(minimum = 1, maximum = 100)]
    #[serde(default = "Pagination::default_per_page")]
    pub per_page: i64,
    #[garde(length(chars, min = 1, max = 128))]
    #[schema(min_length = 1, max_length = 128)]
    #[serde(
        default,
        deserialize_with = "crate::deserialize::deserialize_search_option"
    )]
    pub search: Option<compact_str::CompactString>,
}

#[derive(ToSchema, Deserialize, Serialize)]
pub struct Pagination<T: Serialize = serde_json::Value> {
    pub total: i64,
    pub per_page: i64,
    pub page: i64,

    pub data: Vec<T>,
}

impl Pagination {
    #[inline]
    pub const fn default_page() -> i64 {
        1
    }

    #[inline]
    pub const fn default_per_page() -> i64 {
        25
    }
}

impl<T: Serialize> Pagination<T> {
    pub async fn async_map<R: serde::Serialize, Fut: Future<Output = R>>(
        self,
        mapper: impl Fn(T) -> Fut,
    ) -> Pagination<R> {
        let mut results = Vec::new();
        results.reserve_exact(self.data.len());
        let mut result_stream =
            futures_util::stream::iter(self.data.into_iter().map(mapper)).buffered(25);

        while let Some(result) = result_stream.next().await {
            results.push(result);
        }

        Pagination {
            total: self.total,
            per_page: self.per_page,
            page: self.page,
            data: results,
        }
    }

    pub async fn try_async_map<R: serde::Serialize, E, Fut: Future<Output = Result<R, E>>>(
        self,
        mapper: impl Fn(T) -> Fut,
    ) -> Result<Pagination<R>, E> {
        let mut results = Vec::new();
        results.reserve_exact(self.data.len());
        let mut result_stream =
            futures_util::stream::iter(self.data.into_iter().map(mapper)).buffered(25);

        while let Some(result) = result_stream.try_next().await? {
            results.push(result);
        }

        Ok(Pagination {
            total: self.total,
            per_page: self.per_page,
            page: self.page,
            data: results,
        })
    }
}

/// Builds the `search` predicate group for a paginated list query. `param` is only ever reused,
/// never bound again, so adding this to a query never renumbers its other parameters.
///
/// A short id is the first four bytes of the uuid in hex, so the anchored prefix on
/// `uuid_columns` matches a pasted uuid and a pasted short id alike.
pub fn search_sql(
    param: u8,
    text_columns: &[&str],
    uuid_columns: &[&str],
) -> compact_str::CompactString {
    let mut clauses = Vec::with_capacity(text_columns.len() + uuid_columns.len() + 1);
    clauses.push(compact_str::format_compact!("${param}::text IS NULL"));

    for column in text_columns {
        clauses.push(compact_str::format_compact!(
            "{column} ILIKE '%' || ${param} || '%'"
        ));
    }

    for column in uuid_columns {
        clauses.push(uuid_search_sql(param, column));
    }

    compact_str::format_compact!("({})", clauses.join_compact(" OR "))
}

/// A single uuid disjunct of [`search_sql`], for the few list queries whose text predicates are
/// too bespoke to express as a column list and so still spell their search group out by hand.
pub fn uuid_search_sql(param: u8, column: &str) -> compact_str::CompactString {
    compact_str::format_compact!(
        "(length(${param}) >= 8 AND {column}::text LIKE lower(${param}) || '%')"
    )
}

pub type ModelExtensionList = parking_lot::RwLock<Vec<Box<dyn ModelExtension + Send + Sync>>>;
pub type ModelExtensionData = Vec<(compact_str::CompactString, Vec<u8>)>;
pub type ModelExtensionMapType = Box<dyn erased_serde::Serialize>;

pub trait ModelExtension {
    fn extension_name(&self) -> &'static str;

    fn extended_columns(&self, prefix: &str) -> BTreeMap<&'static str, compact_str::CompactString>;

    fn map_extended(
        &self,
        prefix: &str,
        row: &PgRow,
    ) -> Result<ModelExtensionMapType, crate::database::DatabaseError>;
}

pub trait SafeModelExtension: ModelExtension {
    type Value: Serialize + DeserializeOwned;

    fn name() -> &'static str;
}

#[derive(Clone, Copy, PartialEq, Eq)]
pub enum JoinKind {
    Inner,
    Left,
}

/// A model inlined into its parent through a to-one join, selected under `prefix`.
pub struct Relation {
    prefix: &'static str,
    kind: JoinKind,
    column: &'static str,
    references: &'static str,
    table: &'static str,
    alias: Option<&'static str>,
    write_columns: fn(&str, &str, &mut String),
    write_joins: fn(&str, bool, &mut String),
}

impl Relation {
    const fn new<M: BaseModel>(
        kind: JoinKind,
        prefix: &'static str,
        column: &'static str,
        references: &'static str,
    ) -> Self {
        assert!(
            !M::TABLE.is_empty(),
            "inlined models must set BaseModel::TABLE"
        );

        Self {
            prefix,
            kind,
            column,
            references,
            table: M::TABLE,
            alias: None,
            write_columns: M::write_columns,
            write_joins: M::write_joins,
        }
    }

    /// `JOIN {M::TABLE} ON {M::TABLE}.{references} = {parent}.{column}`. A `column` that is
    /// already qualified is used verbatim.
    pub const fn inner<M: BaseModel>(
        prefix: &'static str,
        column: &'static str,
        references: &'static str,
    ) -> Self {
        Self::new::<M>(JoinKind::Inner, prefix, column, references)
    }

    pub const fn left<M: BaseModel>(
        prefix: &'static str,
        column: &'static str,
        references: &'static str,
    ) -> Self {
        Self::new::<M>(JoinKind::Left, prefix, column, references)
    }

    /// Joins the table under `alias`, for a table the query already holds.
    pub const fn alias(mut self, alias: &'static str) -> Self {
        self.alias = Some(alias);
        self
    }

    fn alias_under(&self, parent_alias: &str, parent_table: &str) -> compact_str::CompactString {
        match self.alias {
            Some(alias) => alias.into(),
            None if parent_alias == parent_table => self.table.into(),
            None => compact_str::format_compact!("{parent_alias}_{}", self.table),
        }
    }
}

/// Rewrites every `{table}.` qualifier in a column expression to `{alias}.`.
fn requalify(sql: &mut String, expression: &str, table: &str, alias: &str) {
    let mut rest = expression;

    while let Some(index) = rest.find(table) {
        let (before, after) = (&rest[..index], &rest[index + table.len()..]);
        let bounded = !before
            .chars()
            .next_back()
            .is_some_and(|c| c.is_ascii_alphanumeric() || c == '_' || c == '.');

        sql.push_str(before);
        sql.push_str(if bounded && after.starts_with('.') {
            alias
        } else {
            table
        });
        rest = after;
    }

    sql.push_str(rest);
}

pub trait BaseModel: Serialize + DeserializeOwned {
    const NAME: &'static str;
    const TABLE: &'static str = "";
    const RELATIONS: &'static [Relation] = &[];

    fn get_extension_list() -> &'static ModelExtensionList;
    fn get_extension_data(&self) -> &ModelExtensionData;

    /// Registers a model extension. If an extension with the same name is already registered, this function will do nothing.
    fn register_model_extension(extension: impl ModelExtension + Send + Sync + 'static) {
        let mut extensions = Self::get_extension_list().write();

        if extensions
            .iter()
            .any(|e| e.extension_name() == extension.extension_name())
        {
            return;
        }

        extensions.push(Box::new(extension));
    }

    /// Parses a model extension from the model's extension data. If the extension is not found, or if the data cannot be deserialized, an error is returned.
    ///
    /// This can be costly depending on what is stored, so use sparingly.
    fn parse_model_extension<Extension: SafeModelExtension>(
        &self,
    ) -> Result<Extension::Value, crate::database::DatabaseError> {
        let data = self.get_extension_data();

        for (name, value) in data.iter() {
            if name.as_str() == Extension::name() {
                let deserialized =
                    rmp_serde::from_slice::<Extension::Value>(value).map_err(anyhow::Error::new)?;

                return Ok(deserialized);
            }
        }

        Err(crate::database::DatabaseError::Any(anyhow::anyhow!(
            "model extension not found"
        )))
    }

    fn base_columns(prefix: Option<&str>) -> BTreeMap<&'static str, compact_str::CompactString>;
    fn columns(prefix: Option<&str>) -> BTreeMap<&'static str, compact_str::CompactString> {
        let extensions = Self::get_extension_list().read();

        let mut columns = Self::base_columns(prefix);

        for extension in extensions.iter() {
            columns.extend(extension.extended_columns(prefix.unwrap_or_default()));
        }

        columns
    }

    #[inline]
    fn columns_sql(prefix: Option<&str>) -> compact_str::CompactString {
        let mut sql = String::new();
        Self::write_columns(Self::TABLE, prefix.unwrap_or_default(), &mut sql);

        sql.into()
    }

    /// The joins behind [`Self::RELATIONS`], placed after the `FROM`/`JOIN` that brings in
    /// [`Self::TABLE`].
    #[inline]
    fn joins_sql() -> compact_str::CompactString {
        let mut sql = String::new();
        Self::write_joins(Self::TABLE, false, &mut sql);

        sql.into()
    }

    #[doc(hidden)]
    fn write_columns(alias: &str, prefix: &str, sql: &mut String) {
        for (key, value) in Self::columns(Some(prefix)) {
            if !sql.is_empty() {
                sql.push_str(", ");
            }

            if alias == Self::TABLE {
                sql.push_str(key);
            } else {
                requalify(sql, key, Self::TABLE, alias);
            }

            let _ = write!(sql, " as {value}");
        }

        for relation in Self::RELATIONS {
            (relation.write_columns)(
                &relation.alias_under(alias, Self::TABLE),
                &compact_str::format_compact!("{prefix}{}", relation.prefix),
                sql,
            );
        }
    }

    #[doc(hidden)]
    fn write_joins(alias: &str, left: bool, sql: &mut String) {
        for relation in Self::RELATIONS {
            let relation_alias = relation.alias_under(alias, Self::TABLE);
            let left = left || relation.kind == JoinKind::Left;

            sql.push_str(if left { "\nLEFT JOIN " } else { "\nJOIN " });
            sql.push_str(relation.table);
            if relation_alias != relation.table {
                let _ = write!(sql, " AS {relation_alias}");
            }

            let _ = write!(sql, " ON {relation_alias}.{} = ", relation.references);
            if relation.column.contains('.') {
                sql.push_str(relation.column);
            } else {
                let _ = write!(sql, "{alias}.{}", relation.column);
            }

            (relation.write_joins)(&relation_alias, left, sql);
        }
    }

    fn map_extensions(
        prefix: &str,
        row: &PgRow,
    ) -> Result<ModelExtensionData, crate::database::DatabaseError> {
        let mut data = Vec::new();

        let extensions = Self::get_extension_list().read();
        for extension in extensions.iter() {
            let value = extension.map_extended(prefix, row)?;
            let serialized = rmp_serde::to_vec(&value).map_err(anyhow::Error::new)?;

            data.push((
                compact_str::CompactString::const_new(extension.extension_name()),
                serialized,
            ));
        }

        Ok(data)
    }

    fn map(prefix: Option<&str>, row: &PgRow) -> Result<Self, crate::database::DatabaseError>;

    fn cache_invalidation_keys(&self) -> Vec<compact_str::CompactString> {
        Vec::new()
    }
}

pub async fn invalidate_cache_keys(
    database: &crate::database::Database,
    keys: &[compact_str::CompactString],
) {
    if let Err(err) = database.cache.invalidate_many(keys).await {
        tracing::warn!(?keys, "failed to invalidate cache entries: {err:#?}");
    }
}

pub trait CreatedModelResult {
    fn created_cache_invalidation_keys(&self) -> Vec<compact_str::CompactString>;
}

impl<T: BaseModel> CreatedModelResult for T {
    fn created_cache_invalidation_keys(&self) -> Vec<compact_str::CompactString> {
        self.cache_invalidation_keys()
    }
}

impl<T: BaseModel> CreatedModelResult for (String, T) {
    fn created_cache_invalidation_keys(&self) -> Vec<compact_str::CompactString> {
        self.1.cache_invalidation_keys()
    }
}

impl CreatedModelResult for () {
    fn created_cache_invalidation_keys(&self) -> Vec<compact_str::CompactString> {
        Vec::new()
    }
}

impl CreatedModelResult for String {
    fn created_cache_invalidation_keys(&self) -> Vec<compact_str::CompactString> {
        Vec::new()
    }
}

pub trait EventEmittingModel: BaseModel {
    type Event: Send + Sync + 'static;

    fn get_event_emitter() -> &'static crate::events::EventEmitter<Self::Event>;

    fn register_event_handler<
        F: Fn(crate::State, Arc<Self::Event>) -> Fut + Send + Sync + 'static,
        Fut: Future<Output = Result<(), anyhow::Error>> + Send + 'static,
    >(
        listener: F,
    ) -> crate::events::EventHandlerHandle {
        Self::get_event_emitter().register_event_handler(listener)
    }
}

type CreateHandlerResult<'a> =
    Pin<Box<dyn Future<Output = Result<(), crate::database::DatabaseError>> + Send + 'a>>;
type CreateHandler<M> = dyn for<'a> Fn(
        &'a mut <M as CreatableModel>::CreateOptions<'_>,
        &'a mut InsertQueryBuilder,
        &'a crate::State,
        &'a mut sqlx::Transaction<'_, sqlx::Postgres>,
    ) -> CreateHandlerResult<'a>
    + Send
    + Sync;
type CreateAfterHandler<M> = dyn for<'a> Fn(
        &'a mut <M as CreatableModel>::CreateResult,
        &'a <M as CreatableModel>::CreateOptions<'_>,
        &'a crate::State,
        &'a mut sqlx::Transaction<'_, sqlx::Postgres>,
    ) -> CreateHandlerResult<'a>
    + Send
    + Sync;
pub type CreateListenerList<M> =
    Arc<ModelHandlerList<Arc<CreateHandler<M>>, Arc<CreateAfterHandler<M>>>>;

#[async_trait::async_trait]
pub trait CreatableModel: BaseModel + Send + Sync + 'static {
    type CreateOptions<'a>: Send + Sync + Validate;
    type CreateResult: Send + CreatedModelResult;

    fn get_create_handlers() -> &'static LazyLock<CreateListenerList<Self>>;

    fn register_create_handler<
        F: for<'a> Fn(
                &'a mut Self::CreateOptions<'_>,
                &'a mut InsertQueryBuilder,
                &'a crate::State,
                &'a mut sqlx::Transaction<'_, sqlx::Postgres>,
            ) -> Pin<
                Box<dyn Future<Output = Result<(), crate::database::DatabaseError>> + Send + 'a>,
            > + Send
            + Sync
            + 'static,
    >(
        priority: ListenerPriority,
        callback: F,
    ) {
        let erased = Arc::new(callback) as Arc<CreateHandler<Self>>;

        Self::get_create_handlers().register_handler(priority, erased);
    }

    fn register_after_create_handler<
        F: for<'a> Fn(
                &'a mut Self::CreateResult,
                &'a Self::CreateOptions<'_>,
                &'a crate::State,
                &'a mut sqlx::Transaction<'_, sqlx::Postgres>,
            ) -> Pin<
                Box<dyn Future<Output = Result<(), crate::database::DatabaseError>> + Send + 'a>,
            > + Send
            + Sync
            + 'static,
    >(
        priority: ListenerPriority,
        callback: F,
    ) {
        let erased = Arc::new(callback) as Arc<CreateAfterHandler<Self>>;

        Self::get_create_handlers().register_after_handler(priority, erased);
    }

    async fn run_create_handlers(
        options: &mut Self::CreateOptions<'_>,
        query_builder: &mut InsertQueryBuilder,
        state: &crate::State,
        transaction: &mut sqlx::Transaction<'_, sqlx::Postgres>,
    ) -> Result<(), crate::database::DatabaseError> {
        let callbacks = Self::get_create_handlers()
            .before_handlers
            .read()
            .iter()
            .map(|l| l.callback.clone())
            .collect::<Vec<_>>();

        for callback in callbacks.iter() {
            (*callback)(options, query_builder, state, transaction).await?;
        }

        Ok(())
    }

    async fn run_after_create_handlers(
        result: &mut Self::CreateResult,
        options: &Self::CreateOptions<'_>,
        state: &crate::State,
        transaction: &mut sqlx::Transaction<'_, sqlx::Postgres>,
    ) -> Result<(), crate::database::DatabaseError> {
        let callbacks = Self::get_create_handlers()
            .after_handlers
            .read()
            .iter()
            .map(|l| l.callback.clone())
            .collect::<Vec<_>>();

        for callback in callbacks.iter() {
            (*callback)(result, options, state, transaction).await?;
        }

        Ok(())
    }

    async fn create_with_transaction(
        state: &crate::State,
        options: Self::CreateOptions<'_>,
        transaction: &mut sqlx::Transaction<'_, sqlx::Postgres>,
    ) -> Result<Self::CreateResult, crate::database::DatabaseError>;

    async fn create(
        state: &crate::State,
        options: Self::CreateOptions<'_>,
    ) -> Result<Self::CreateResult, crate::database::DatabaseError> {
        let mut transaction = state.database.write().begin().await?;

        let result = match Self::create_with_transaction(state, options, &mut transaction).await {
            Ok(result) => result,
            Err(err) => {
                transaction.rollback().await?;
                return Err(err);
            }
        };

        transaction.commit().await?;

        invalidate_cache_keys(&state.database, &result.created_cache_invalidation_keys()).await;

        Ok(result)
    }
}

type UpdateHandlerResult<'a> =
    Pin<Box<dyn Future<Output = Result<(), crate::database::DatabaseError>> + Send + 'a>>;
type UpdateHandler<M> = dyn for<'a> Fn(
        &'a mut M,
        &'a mut <M as UpdatableModel>::UpdateOptions,
        &'a mut UpdateQueryBuilder,
        &'a crate::State,
        &'a mut sqlx::Transaction<'_, sqlx::Postgres>,
    ) -> UpdateHandlerResult<'a>
    + Send
    + Sync;
type UpdateAfterHandler<M> = dyn for<'a> Fn(
        &'a mut M,
        &'a crate::State,
        &'a mut sqlx::Transaction<'_, sqlx::Postgres>,
    ) -> UpdateHandlerResult<'a>
    + Send
    + Sync;
pub type UpdateHandlerList<M> =
    Arc<ModelHandlerList<Arc<UpdateHandler<M>>, Arc<UpdateAfterHandler<M>>>>;

#[async_trait::async_trait]
pub trait UpdatableModel: BaseModel + Send + Sync + 'static {
    type UpdateOptions: Send + Sync + Default + ToSchema + DeserializeOwned + Serialize + Validate;

    fn get_update_handlers() -> &'static LazyLock<UpdateHandlerList<Self>>;

    fn register_update_handler<
        F: for<'a> Fn(
                &'a mut Self,
                &'a mut Self::UpdateOptions,
                &'a mut UpdateQueryBuilder,
                &'a crate::State,
                &'a mut sqlx::Transaction<'_, sqlx::Postgres>,
            ) -> Pin<
                Box<dyn Future<Output = Result<(), crate::database::DatabaseError>> + Send + 'a>,
            > + Send
            + Sync
            + 'static,
    >(
        priority: ListenerPriority,
        callback: F,
    ) {
        let erased = Arc::new(callback) as Arc<UpdateHandler<Self>>;

        Self::get_update_handlers().register_handler(priority, erased);
    }

    fn register_after_update_handler<
        F: for<'a> Fn(
                &'a mut Self,
                &'a crate::State,
                &'a mut sqlx::Transaction<'_, sqlx::Postgres>,
            ) -> Pin<
                Box<dyn Future<Output = Result<(), crate::database::DatabaseError>> + Send + 'a>,
            > + Send
            + Sync
            + 'static,
    >(
        priority: ListenerPriority,
        callback: F,
    ) {
        let erased = Arc::new(callback) as Arc<UpdateAfterHandler<Self>>;

        Self::get_update_handlers().register_after_handler(priority, erased);
    }

    async fn run_update_handlers(
        &mut self,
        options: &mut Self::UpdateOptions,
        query_builder: &mut UpdateQueryBuilder,
        state: &crate::State,
        transaction: &mut sqlx::Transaction<'_, sqlx::Postgres>,
    ) -> Result<(), crate::database::DatabaseError> {
        let callbacks = Self::get_update_handlers()
            .before_handlers
            .read()
            .iter()
            .map(|l| l.callback.clone())
            .collect::<Vec<_>>();

        for callback in callbacks.iter() {
            (*callback)(self, options, query_builder, state, transaction).await?;
        }

        Ok(())
    }

    async fn run_after_update_handlers(
        &mut self,
        state: &crate::State,
        transaction: &mut sqlx::Transaction<'_, sqlx::Postgres>,
    ) -> Result<(), crate::database::DatabaseError> {
        let callbacks = Self::get_update_handlers()
            .after_handlers
            .read()
            .iter()
            .map(|l| l.callback.clone())
            .collect::<Vec<_>>();

        for callback in callbacks.iter() {
            (*callback)(self, state, transaction).await?;
        }

        Ok(())
    }

    async fn update_with_transaction(
        &mut self,
        state: &crate::State,
        options: Self::UpdateOptions,
        transaction: &mut sqlx::Transaction<'_, sqlx::Postgres>,
    ) -> Result<(), crate::database::DatabaseError>;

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

        invalidate_cache_keys(&state.database, &self.cache_invalidation_keys()).await;

        Ok(())
    }
}

type DeleteHandlerResult<'a> = Pin<Box<dyn Future<Output = Result<(), anyhow::Error>> + Send + 'a>>;
type DeleteHandler<M> = dyn for<'a> Fn(
        &'a M,
        &'a <M as DeletableModel>::DeleteOptions,
        &'a crate::State,
        &'a mut sqlx::Transaction<'_, sqlx::Postgres>,
    ) -> DeleteHandlerResult<'a>
    + Send
    + Sync;
type DeleteAfterHandler<M> = dyn for<'a> Fn(
        &'a M,
        &'a <M as DeletableModel>::DeleteOptions,
        &'a crate::State,
        &'a mut sqlx::Transaction<'_, sqlx::Postgres>,
    ) -> DeleteHandlerResult<'a>
    + Send
    + Sync;
pub type DeleteHandlerList<M> =
    Arc<ModelHandlerList<Arc<DeleteHandler<M>>, Arc<DeleteAfterHandler<M>>>>;

#[async_trait::async_trait]
pub trait DeletableModel: BaseModel + Send + Sync + 'static {
    type DeleteOptions: Send + Sync + Default + Clone;

    fn get_delete_handlers() -> &'static LazyLock<DeleteHandlerList<Self>>;

    fn register_delete_handler<
        F: for<'a> Fn(
                &'a Self,
                &'a Self::DeleteOptions,
                &'a crate::State,
                &'a mut sqlx::Transaction<'_, sqlx::Postgres>,
            )
                -> Pin<Box<dyn Future<Output = Result<(), anyhow::Error>> + Send + 'a>>
            + Send
            + Sync
            + 'static,
    >(
        priority: ListenerPriority,
        callback: F,
    ) {
        let erased = Arc::new(callback) as Arc<DeleteHandler<Self>>;

        Self::get_delete_handlers().register_handler(priority, erased);
    }

    fn register_after_delete_handler<
        F: for<'a> Fn(
                &'a Self,
                &'a Self::DeleteOptions,
                &'a crate::State,
                &'a mut sqlx::Transaction<'_, sqlx::Postgres>,
            )
                -> Pin<Box<dyn Future<Output = Result<(), anyhow::Error>> + Send + 'a>>
            + Send
            + Sync
            + 'static,
    >(
        priority: ListenerPriority,
        callback: F,
    ) {
        let erased = Arc::new(callback) as Arc<DeleteAfterHandler<Self>>;

        Self::get_delete_handlers().register_after_handler(priority, erased);
    }

    async fn run_delete_handlers(
        &self,
        options: &Self::DeleteOptions,
        state: &crate::State,
        transaction: &mut sqlx::Transaction<'_, sqlx::Postgres>,
    ) -> Result<(), anyhow::Error> {
        let callbacks = Self::get_delete_handlers()
            .before_handlers
            .read()
            .iter()
            .map(|l| l.callback.clone())
            .collect::<Vec<_>>();

        for callback in callbacks.iter() {
            (*callback)(self, options, state, transaction).await?;
        }

        Ok(())
    }

    async fn run_after_delete_handlers(
        &self,
        options: &Self::DeleteOptions,
        state: &crate::State,
        transaction: &mut sqlx::Transaction<'_, sqlx::Postgres>,
    ) -> Result<(), anyhow::Error> {
        let callbacks = Self::get_delete_handlers()
            .after_handlers
            .read()
            .iter()
            .map(|l| l.callback.clone())
            .collect::<Vec<_>>();

        for callback in callbacks.iter() {
            (*callback)(self, options, state, transaction).await?;
        }

        Ok(())
    }

    async fn delete_with_transaction(
        &self,
        state: &crate::State,
        options: Self::DeleteOptions,
        transaction: &mut sqlx::Transaction<'_, sqlx::Postgres>,
    ) -> Result<(), anyhow::Error>;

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

        invalidate_cache_keys(&state.database, &self.cache_invalidation_keys()).await;

        Ok(())
    }
}

type DuplicateHandlerResult<'a> =
    Pin<Box<dyn Future<Output = Result<(), crate::database::DatabaseError>> + Send + 'a>>;
type DuplicateHandler<M> = dyn for<'a> Fn(
        &'a M,
        &'a <M as DuplicableModel>::DuplicateOptions<'_>,
        &'a crate::State,
        &'a mut sqlx::Transaction<'_, sqlx::Postgres>,
    ) -> DuplicateHandlerResult<'a>
    + Send
    + Sync;
type DuplicateAfterHandler<M> = dyn for<'a> Fn(
        &'a M,
        &'a mut <M as DuplicableModel>::DuplicateResult,
        &'a <M as DuplicableModel>::DuplicateOptions<'_>,
        &'a crate::State,
        &'a mut sqlx::Transaction<'_, sqlx::Postgres>,
    ) -> DuplicateHandlerResult<'a>
    + Send
    + Sync;
pub type DuplicateHandlerList<M> =
    Arc<ModelHandlerList<Arc<DuplicateHandler<M>>, Arc<DuplicateAfterHandler<M>>>>;

#[async_trait::async_trait]
pub trait DuplicableModel: BaseModel + Send + Sync + 'static {
    type DuplicateOptions<'a>: Send + Sync + Validate;
    type DuplicateResult: Send + CreatedModelResult;

    fn get_duplicate_handlers() -> &'static LazyLock<DuplicateHandlerList<Self>>;

    fn register_duplicate_handler<
        F: for<'a> Fn(
                &'a Self,
                &'a Self::DuplicateOptions<'_>,
                &'a crate::State,
                &'a mut sqlx::Transaction<'_, sqlx::Postgres>,
            ) -> DuplicateHandlerResult<'a>
            + Send
            + Sync
            + 'static,
    >(
        priority: ListenerPriority,
        callback: F,
    ) {
        let erased = Arc::new(callback) as Arc<DuplicateHandler<Self>>;

        Self::get_duplicate_handlers().register_handler(priority, erased);
    }

    fn register_after_duplicate_handler<
        F: for<'a> Fn(
                &'a Self,
                &'a mut Self::DuplicateResult,
                &'a Self::DuplicateOptions<'_>,
                &'a crate::State,
                &'a mut sqlx::Transaction<'_, sqlx::Postgres>,
            ) -> DuplicateHandlerResult<'a>
            + Send
            + Sync
            + 'static,
    >(
        priority: ListenerPriority,
        callback: F,
    ) {
        let erased = Arc::new(callback) as Arc<DuplicateAfterHandler<Self>>;

        Self::get_duplicate_handlers().register_after_handler(priority, erased);
    }

    async fn run_duplicate_handlers(
        &self,
        options: &Self::DuplicateOptions<'_>,
        state: &crate::State,
        transaction: &mut sqlx::Transaction<'_, sqlx::Postgres>,
    ) -> Result<(), crate::database::DatabaseError> {
        let callbacks = Self::get_duplicate_handlers()
            .before_handlers
            .read()
            .iter()
            .map(|l| l.callback.clone())
            .collect::<Vec<_>>();

        for callback in callbacks.iter() {
            (*callback)(self, options, state, transaction).await?;
        }

        Ok(())
    }

    async fn run_after_duplicate_handlers(
        &self,
        duplicated: &mut Self::DuplicateResult,
        options: &Self::DuplicateOptions<'_>,
        state: &crate::State,
        transaction: &mut sqlx::Transaction<'_, sqlx::Postgres>,
    ) -> Result<(), crate::database::DatabaseError> {
        let callbacks = Self::get_duplicate_handlers()
            .after_handlers
            .read()
            .iter()
            .map(|l| l.callback.clone())
            .collect::<Vec<_>>();

        for callback in callbacks.iter() {
            (*callback)(self, duplicated, options, state, transaction).await?;
        }

        Ok(())
    }

    async fn duplicate_with_transaction(
        &self,
        state: &crate::State,
        options: Self::DuplicateOptions<'_>,
        transaction: &mut sqlx::Transaction<'_, sqlx::Postgres>,
    ) -> Result<Self::DuplicateResult, crate::database::DatabaseError>;

    async fn duplicate(
        &self,
        state: &crate::State,
        options: Self::DuplicateOptions<'_>,
    ) -> Result<Self::DuplicateResult, crate::database::DatabaseError> {
        let mut transaction = state.database.write().begin().await?;

        let duplicated = match self
            .duplicate_with_transaction(state, options, &mut transaction)
            .await
        {
            Ok(duplicated) => duplicated,
            Err(err) => {
                transaction.rollback().await?;
                return Err(err);
            }
        };

        transaction.commit().await?;

        invalidate_cache_keys(
            &state.database,
            &duplicated.created_cache_invalidation_keys(),
        )
        .await;

        Ok(duplicated)
    }
}

pub const BY_UUID_CACHE_TTL: u64 = 10;

#[async_trait::async_trait]
pub trait ByUuid: BaseModel {
    async fn by_uuid(
        database: &crate::database::Database,
        uuid: uuid::Uuid,
    ) -> Result<Self, DatabaseError>;

    async fn by_uuid_with_transaction(
        transaction: &mut sqlx::Transaction<'_, sqlx::Postgres>,
        uuid: uuid::Uuid,
    ) -> Result<Self, DatabaseError>;

    async fn by_uuid_cached(
        database: &crate::database::Database,
        uuid: uuid::Uuid,
    ) -> Result<Self, anyhow::Error> {
        database
            .cache
            .cached(
                &format!("{}::{uuid}", Self::NAME),
                BY_UUID_CACHE_TTL,
                || Self::by_uuid(database, uuid),
            )
            .await
    }

    async fn by_uuid_optional(
        database: &crate::database::Database,
        uuid: uuid::Uuid,
    ) -> Result<Option<Self>, DatabaseError> {
        match Self::by_uuid(database, uuid).await {
            Ok(res) => Ok(Some(res)),
            Err(DatabaseError::Sqlx(sqlx::Error::RowNotFound)) => Ok(None),
            Err(err) => Err(err),
        }
    }

    async fn by_uuid_optional_with_transaction(
        transaction: &mut sqlx::Transaction<'_, sqlx::Postgres>,
        uuid: uuid::Uuid,
    ) -> Result<Option<Self>, DatabaseError> {
        match Self::by_uuid_with_transaction(transaction, uuid).await {
            Ok(res) => Ok(Some(res)),
            Err(DatabaseError::Sqlx(sqlx::Error::RowNotFound)) => Ok(None),
            Err(err) => Err(err),
        }
    }

    async fn by_uuid_optional_cached(
        database: &crate::database::Database,
        uuid: uuid::Uuid,
    ) -> Result<Option<Self>, anyhow::Error> {
        match Self::by_uuid_cached(database, uuid).await {
            Ok(res) => Ok(Some(res)),
            Err(err)
                if err.chain().any(|err| {
                    matches!(
                        err.downcast_ref::<DatabaseError>(),
                        Some(DatabaseError::Sqlx(sqlx::Error::RowNotFound))
                    )
                }) =>
            {
                Ok(None)
            }
            Err(err) => Err(err),
        }
    }

    #[inline]
    fn get_fetchable(uuid: uuid::Uuid) -> Fetchable<Self> {
        Fetchable {
            uuid,
            _model: PhantomData,
        }
    }

    #[inline]
    fn get_fetchable_from_row(row: &PgRow, column: impl AsRef<str>) -> Option<Fetchable<Self>> {
        match row.try_get(column.as_ref()) {
            Ok(uuid) => Some(Fetchable {
                uuid,
                _model: PhantomData,
            }),
            Err(_) => None,
        }
    }

    async fn invalidate_cached(database: &crate::database::Database, uuid: uuid::Uuid) {
        let key = compact_str::format_compact!("{}::{uuid}", Self::NAME);

        invalidate_cache_keys(database, &[key]).await;
    }

    async fn invalidate_cached_many(
        database: &crate::database::Database,
        uuids: impl IntoIterator<Item = uuid::Uuid> + Send,
    ) {
        let keys = uuids
            .into_iter()
            .map(|uuid| compact_str::format_compact!("{}::{uuid}", Self::NAME))
            .collect::<Vec<_>>();

        invalidate_cache_keys(database, &keys).await;
    }
}

#[derive(Debug)]
struct UnresolvedIdentifier;

impl std::fmt::Display for UnresolvedIdentifier {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.write_str("identifier does not resolve to a row")
    }
}

impl std::error::Error for UnresolvedIdentifier {}

#[async_trait::async_trait]
pub trait ResolvableModel: ByUuid + Serialize + DeserializeOwned + Send + Sync {
    type Fingerprint: Serialize + Send;

    fn uuid(&self) -> uuid::Uuid;

    fn fingerprint(&self) -> Self::Fingerprint;

    async fn resolve(
        database: &crate::database::Database,
        identifier: &str,
    ) -> Result<Option<Self>, anyhow::Error>;

    async fn resolve_cached(
        database: &crate::database::Database,
        identifier: &str,
    ) -> Result<Option<Self>, anyhow::Error> {
        let key = format!(
            "{}::resolve::{}",
            Self::NAME,
            hex::encode(sha2::Sha256::digest(identifier.as_bytes()))
        );

        if let Some(resolution) = database.cache.resolution(&key).await {
            if let Some(row) = Self::by_uuid_optional_cached(database, resolution.uuid).await?
                && rmp_serde::to_vec(&row.fingerprint())? == *resolution.fingerprint
            {
                return Ok(Some(row));
            }

            database.cache.remove_resolution(&key).await;
        }

        let resolution = database
            .cache
            .resolve(&key, || async {
                let Some(row) = Self::resolve(database, identifier).await? else {
                    return Err(UnresolvedIdentifier.into());
                };

                database
                    .cache
                    .set(
                        &format!("{}::{}", Self::NAME, row.uuid()),
                        BY_UUID_CACHE_TTL,
                        &row,
                    )
                    .await?;

                Ok(crate::cache::Resolution {
                    uuid: row.uuid(),
                    fingerprint: Arc::new(rmp_serde::to_vec(&row.fingerprint())?),
                })
            })
            .await;

        match resolution {
            Ok(resolution) => Self::by_uuid_optional_cached(database, resolution.uuid).await,
            Err(err) if err.chain().any(|err| err.is::<UnresolvedIdentifier>()) => Ok(None),
            Err(err) => Err(err),
        }
    }
}

#[derive(Default, Debug, Clone, Copy, PartialEq, Eq)]
pub enum ListenerPriority {
    Highest,
    High,
    #[default]
    Normal,
    Low,
    Lowest,
}

impl ListenerPriority {
    #[inline]
    fn rank(self) -> u8 {
        match self {
            Self::Highest => 5,
            Self::High => 4,
            Self::Normal => 3,
            Self::Low => 2,
            Self::Lowest => 1,
        }
    }
}

impl PartialOrd for ListenerPriority {
    fn partial_cmp(&self, other: &Self) -> Option<std::cmp::Ordering> {
        Some(self.cmp(other))
    }
}

impl Ord for ListenerPriority {
    fn cmp(&self, other: &Self) -> std::cmp::Ordering {
        let self_rank = self.rank();
        let other_rank = other.rank();

        other_rank.cmp(&self_rank)
    }
}

impl<F: Send + Sync, AfterF: Send + Sync> crate::events::DisconnectEventHandler
    for ModelHandlerList<F, AfterF>
{
    #[inline]
    fn disconnect(&self, id: uuid::Uuid) {
        self.before_handlers.write().retain(|l| l.uuid != id);
        self.after_handlers.write().retain(|l| l.uuid != id);
    }
}

pub struct ModelHandlerList<F: Send + Sync + 'static, AfterF: Send + Sync + 'static> {
    before_handlers: RwLock<Vec<ModelHandler<F>>>,
    after_handlers: RwLock<Vec<ModelHandler<AfterF>>>,
}

impl<F: Send + Sync + 'static, AfterF: Send + Sync + 'static> Default
    for ModelHandlerList<F, AfterF>
{
    fn default() -> Self {
        Self {
            before_handlers: RwLock::new(Vec::new()),
            after_handlers: RwLock::new(Vec::new()),
        }
    }
}

impl<F: Send + Sync + 'static, AfterF: Send + Sync + 'static> ModelHandlerList<F, AfterF> {
    pub fn is_empty(&self) -> bool {
        self.before_handlers.read().is_empty() && self.after_handlers.read().is_empty()
    }

    pub fn register_handler(
        self: &Arc<Self>,
        priority: ListenerPriority,
        callback: F,
    ) -> ModelHandlerHandle {
        let (listener, aborter) = ModelHandler::new(callback, priority, self.clone());

        let mut self_listeners = self.before_handlers.write();
        self_listeners.push(listener);
        self_listeners.sort_by_key(|a| a.priority);

        aborter
    }

    pub fn register_after_handler(
        self: &Arc<Self>,
        priority: ListenerPriority,
        callback: AfterF,
    ) -> ModelHandlerHandle {
        let (listener, aborter) = ModelHandler::new(callback, priority, self.clone());

        let mut self_listeners = self.after_handlers.write();
        self_listeners.push(listener);
        self_listeners.sort_by_key(|a| a.priority);

        aborter
    }
}

pub struct ModelHandler<F: Send + Sync + 'static> {
    uuid: uuid::Uuid,
    priority: ListenerPriority,

    pub callback: F,
}

impl<F: Send + Sync + 'static> ModelHandler<F> {
    pub(crate) fn new(
        callback: F,
        priority: ListenerPriority,
        list: Arc<dyn crate::events::DisconnectEventHandler + Send + Sync>,
    ) -> (Self, ModelHandlerHandle) {
        let handler = Self {
            uuid: uuid::Uuid::new_v4(),
            priority,
            callback,
        };
        let handle = ModelHandlerHandle {
            list_ref: list,
            id: handler.uuid,
        };
        (handler, handle)
    }
}

pub struct ModelHandlerHandle {
    list_ref: Arc<dyn crate::events::DisconnectEventHandler + Send + Sync>,
    id: uuid::Uuid,
}

impl ModelHandlerHandle {
    pub fn disconnect(&self) {
        self.list_ref.disconnect(self.id);
    }
}

#[derive(Serialize, Deserialize, Clone, Copy)]
pub struct Fetchable<M: ByUuid> {
    pub uuid: uuid::Uuid,
    #[serde(skip)]
    _model: PhantomData<M>,
}

impl<M: ByUuid + Send> Fetchable<M> {
    #[inline]
    pub async fn fetch(&self, database: &crate::database::Database) -> Result<M, DatabaseError> {
        M::by_uuid(database, self.uuid).await
    }

    #[inline]
    pub async fn fetch_cached(
        &self,
        database: &crate::database::Database,
    ) -> Result<M, anyhow::Error> {
        M::by_uuid_cached(database, self.uuid).await
    }

    #[inline]
    pub async fn fetch_optional(
        &self,
        database: &crate::database::Database,
    ) -> Result<Option<M>, DatabaseError> {
        M::by_uuid_optional(database, self.uuid).await
    }

    #[inline]
    pub async fn fetch_optional_cached(
        &self,
        database: &crate::database::Database,
    ) -> Result<Option<M>, anyhow::Error> {
        M::by_uuid_optional_cached(database, self.uuid).await
    }
}

impl<M: IntoAdminApiRefObject + Send> Fetchable<M> {
    #[inline]
    pub async fn fetch_admin_ref_cached(
        &self,
        database: &crate::database::Database,
    ) -> Result<M::AdminApiRefObject, anyhow::Error> {
        self.fetch_cached(database)
            .await
            .map(M::into_admin_ref_api_object)
    }
}

pub struct InsertQueryBuilder<'a> {
    table: &'a str,
    columns: Vec<&'a str>,
    expressions: Vec<String>,
    arguments: PgArguments,
    returning_clause: Option<&'a str>,
}

impl<'a> InsertQueryBuilder<'a> {
    pub fn new(table: &'a str) -> Self {
        Self {
            table,
            columns: Vec::new(),
            expressions: Vec::new(),
            arguments: PgArguments::default(),
            returning_clause: None,
        }
    }

    pub fn set<T: 'a + sqlx::Encode<'a, Postgres> + sqlx::Type<Postgres> + Send>(
        &mut self,
        column: &'a str,
        value: T,
    ) -> &mut Self {
        if self.columns.contains(&column) {
            return self;
        }

        if self.arguments.add(value).is_ok() {
            self.columns.push(column);
            let idx = self.arguments.len();
            self.expressions.push(format!("${}", idx));
        }

        self
    }

    pub fn set_expr<T: 'a + sqlx::Encode<'a, Postgres> + sqlx::Type<Postgres> + Send>(
        &mut self,
        column: &'a str,
        expression: &str,
        values: Vec<T>,
    ) -> &mut Self {
        if self.columns.contains(&column) {
            return self;
        }

        let start_len = self.arguments.len();

        for value in values {
            if self.arguments.add(value).is_err() {
                return self;
            }
        }

        let added_count = self.arguments.len() - start_len;
        let mut expr = String::with_capacity(expression.len());
        let mut rest = expression;

        while let Some(dollar) = rest.find('$') {
            expr.push_str(&rest[..=dollar]);
            rest = &rest[dollar + 1..];

            let digits = rest
                .find(|c: char| !c.is_ascii_digit())
                .unwrap_or(rest.len());
            match rest[..digits].parse::<usize>() {
                Ok(i) if (1..=added_count).contains(&i) => {
                    expr.push_str(&(start_len + i).to_string());
                }
                _ => expr.push_str(&rest[..digits]),
            }
            rest = &rest[digits..];
        }
        expr.push_str(rest);

        self.columns.push(column);
        self.expressions.push(expr);

        self
    }

    pub fn returning(mut self, clause: &'a str) -> Self {
        self.returning_clause = Some(clause);
        self
    }

    fn build_sql(&self) -> String {
        let columns_sql = self.columns.join(", ");
        let values_sql = self.expressions.join(", ");

        let mut sql = format!(
            "INSERT INTO {} ({}) VALUES ({})",
            self.table, columns_sql, values_sql
        );

        if let Some(clause) = self.returning_clause {
            sql.push_str(" RETURNING ");
            sql.push_str(clause);
        }

        sql
    }

    pub async fn execute(
        self,
        executor: impl sqlx::Executor<'a, Database = Postgres>,
    ) -> Result<sqlx::postgres::PgQueryResult, sqlx::Error> {
        let sql = self.build_sql();
        sqlx::query_with(sqlx::AssertSqlSafe(sql), self.arguments)
            .execute(executor)
            .await
    }

    pub async fn fetch_one(
        self,
        executor: impl sqlx::Executor<'a, Database = Postgres>,
    ) -> Result<sqlx::postgres::PgRow, sqlx::Error> {
        let sql = self.build_sql();
        sqlx::query_with(sqlx::AssertSqlSafe(sql), self.arguments)
            .fetch_one(executor)
            .await
    }
}

/// Builds a paginated list query out of a select list, a `FROM ... WHERE ...` body and an
/// `ORDER BY` clause. The page is fetched without a window count, and the total is derived
/// from the page when possible; otherwise the body is counted in a second query on the same
/// connection, which lets Postgres skip the select list and drop unreferenced `LEFT JOIN`s.
///
/// `LIMIT`/`OFFSET` are appended as the next two parameters after the bound ones, so the
/// body must reference exactly the parameters bound through [`Self::bind`].
pub struct PaginatedQueryBuilder<'a> {
    select: compact_str::CompactString,
    body: compact_str::CompactString,
    order_by: &'a str,
    arguments: Result<PgArguments, BoxDynError>,
}

impl<'a> PaginatedQueryBuilder<'a> {
    pub fn new(
        select: impl Into<compact_str::CompactString>,
        body: impl Into<compact_str::CompactString>,
        order_by: &'a str,
    ) -> Self {
        Self {
            select: select.into(),
            body: body.into(),
            order_by,
            arguments: Ok(PgArguments::default()),
        }
    }

    pub fn bind<T: sqlx::Encode<'a, Postgres> + sqlx::Type<Postgres>>(mut self, value: T) -> Self {
        if let Ok(arguments) = &mut self.arguments
            && let Err(err) = arguments.add(value)
        {
            self.arguments = Err(err);
        }

        self
    }

    pub async fn fetch<M: BaseModel>(
        self,
        database: &crate::database::Database,
        page: i64,
        per_page: i64,
    ) -> Result<Pagination<M>, DatabaseError> {
        let mut arguments = self.arguments.map_err(sqlx::Error::Encode)?;
        let count_arguments = arguments.clone();
        let offset = (page.max(1) - 1).saturating_mul(per_page);

        let limit_param = arguments.len() + 1;
        arguments.add(per_page).map_err(sqlx::Error::Encode)?;
        arguments.add(offset).map_err(sqlx::Error::Encode)?;

        let mut connection = database.read().acquire().await?;

        let rows = sqlx::query_with(
            sqlx::AssertSqlSafe(format!(
                "SELECT {} {} ORDER BY {} LIMIT ${} OFFSET ${}",
                self.select,
                self.body,
                self.order_by,
                limit_param,
                limit_param + 1
            )),
            arguments,
        )
        .fetch_all(&mut *connection)
        .await?;

        let len = rows.len() as i64;
        let total = if len < per_page && (len > 0 || offset == 0) {
            offset + len
        } else {
            sqlx::query_scalar_with(
                sqlx::AssertSqlSafe(format!("SELECT COUNT(*) {}", self.body)),
                count_arguments,
            )
            .fetch_one(&mut *connection)
            .await?
        };

        Ok(Pagination {
            total,
            per_page,
            page,
            data: rows
                .into_iter()
                .map(|row| M::map(None, &row))
                .try_collect_vec()?,
        })
    }
}

pub struct UpdateQueryBuilder<'a> {
    builder: QueryBuilder<Postgres>,
    updated_fields: HashSet<&'a str>,
    has_set_fields: bool,
    has_where: bool,
}

impl<'a> UpdateQueryBuilder<'a> {
    pub fn new(table: &'a str) -> Self {
        let mut builder = QueryBuilder::new("UPDATE ");
        builder.push(table);
        builder.push(" SET ");

        Self {
            builder,
            updated_fields: HashSet::new(),
            has_set_fields: false,
            has_where: false,
        }
    }

    /// Adds a field to be updated, if `None`, will not add the field
    /// To set a field to null (`None`), you need a `Some(None)`
    pub fn set<T: 'a + sqlx::Encode<'a, Postgres> + sqlx::Type<Postgres> + Send>(
        &mut self,
        column: &'a str,
        value: Option<T>,
    ) -> &mut Self {
        let Some(value) = value else {
            return self;
        };

        if !self.updated_fields.insert(column) {
            return self;
        }

        if self.has_set_fields {
            self.builder.push(", ");
        }

        self.builder.push(column);
        self.builder.push(" = ");
        self.builder.push_bind(value);

        self.has_set_fields = true;
        self
    }

    pub fn where_eq<T: 'a + sqlx::Encode<'a, Postgres> + sqlx::Type<Postgres> + Send>(
        &mut self,
        column: &'a str,
        value: T,
    ) -> &mut Self {
        if self.has_where {
            self.builder.push(" AND ");
        } else {
            self.builder.push(" WHERE ");
            self.has_where = true;
        }

        self.builder.push(column);
        self.builder.push(" = ");
        self.builder.push_bind(value);
        self
    }

    pub async fn execute(
        mut self,
        executor: impl sqlx::Executor<'a, Database = Postgres>,
    ) -> Result<sqlx::any::AnyQueryResult, sqlx::Error> {
        if !self.has_set_fields {
            return Ok(sqlx::any::AnyQueryResult::default());
        }

        let query = self.builder.build();
        query.execute(executor).await.map(|r| r.into())
    }
}

/// SQLx helper type to preserve order of keys when encoding JSON. By default, SQLx encodes JSON using `serde_json::Value`, which does not preserve order of keys. This type allows you to encode any serializable type as JSON while preserving the order of keys.
pub struct OrderedJson<T>(pub T);

impl<T: Serialize> sqlx::Encode<'_, sqlx::Postgres> for OrderedJson<T> {
    fn encode_by_ref(&self, buf: &mut PgArgumentBuffer) -> Result<IsNull, BoxDynError> {
        serde_json::to_writer(&mut **buf, &self.0)?;
        Ok(IsNull::No)
    }
}

impl<T> sqlx::Type<sqlx::Postgres> for OrderedJson<T> {
    fn type_info() -> PgTypeInfo {
        // JSON, not JSONB, to preserve order of keys
        PgTypeInfo::with_oid(sqlx::postgres::types::Oid(114))
    }
}

/// A realistic stand-in for a model where no real row is available, such as email template previews.
pub trait PreviewSample {
    fn preview_sample(settings: &crate::settings::AppSettings) -> Self;
}

#[async_trait::async_trait]
pub trait IntoApiObject {
    type ApiObject: Send;
    type ExtraArgs<'a>: Send;

    async fn into_api_object<'a>(
        self,
        state: &crate::State,
        args: Self::ExtraArgs<'a>,
    ) -> Result<Self::ApiObject, DatabaseError>;
}

pub trait IntoApiRefObject: ByUuid {
    type ApiRefObject: Send;

    fn into_api_ref_object(self) -> Self::ApiRefObject;
}

pub trait IntoAdminApiRefObject: ByUuid {
    type AdminApiRefObject: Send;

    fn into_admin_ref_api_object(self) -> Self::AdminApiRefObject;
}

#[async_trait::async_trait]
pub trait IntoAdminApiObject {
    type AdminApiObject: Send;
    type ExtraArgs<'a>: Send;

    async fn into_admin_api_object<'a>(
        self,
        state: &crate::State,
        args: Self::ExtraArgs<'a>,
    ) -> Result<Self::AdminApiObject, DatabaseError>;
}

#[cfg(test)]
mod tests {
    use super::*;

    macro_rules! test_model {
        (
            $model:ident, $table:literal,
            columns: [$($expression:literal => $name:literal),* $(,)?],
            relations: $relations:expr,
            extensions: [$($extension:expr),* $(,)?] $(,)?
        ) => {
            #[derive(Serialize, Deserialize)]
            struct $model;

            impl BaseModel for $model {
                const NAME: &'static str = stringify!($model);
                const TABLE: &'static str = $table;
                const RELATIONS: &'static [Relation] = $relations;

                fn get_extension_list() -> &'static ModelExtensionList {
                    static EXTENSIONS: LazyLock<ModelExtensionList> = LazyLock::new(|| {
                        RwLock::new(vec![
                            $(Box::new($extension) as Box<dyn ModelExtension + Send + Sync>),*
                        ])
                    });

                    &EXTENSIONS
                }

                fn get_extension_data(&self) -> &ModelExtensionData {
                    static EXTENSION_DATA: ModelExtensionData = Vec::new();

                    &EXTENSION_DATA
                }

                fn base_columns(
                    prefix: Option<&str>,
                ) -> BTreeMap<&'static str, compact_str::CompactString> {
                    let prefix = prefix.unwrap_or_default();

                    BTreeMap::from([
                        $(($expression, compact_str::format_compact!("{prefix}{}", $name))),*
                    ])
                }

                fn map(_prefix: Option<&str>, _row: &PgRow) -> Result<Self, DatabaseError> {
                    unreachable!()
                }
            }
        };
    }

    struct AvatarExtension;

    impl ModelExtension for AvatarExtension {
        fn extension_name(&self) -> &'static str {
            "avatar"
        }

        fn extended_columns(
            &self,
            prefix: &str,
        ) -> BTreeMap<&'static str, compact_str::CompactString> {
            BTreeMap::from([(
                "users.avatar",
                compact_str::format_compact!("{prefix}avatar"),
            )])
        }

        fn map_extended(
            &self,
            _prefix: &str,
            _row: &PgRow,
        ) -> Result<ModelExtensionMapType, DatabaseError> {
            unreachable!()
        }
    }

    test_model!(
        TestNode, "nodes",
        columns: ["nodes.uuid" => "uuid", "nodes.name" => "name"],
        relations: &[
            Relation::left::<TestLocation>("loc_", "location_uuid", "uuid"),
            Relation::inner::<TestUser>("own_", "owner_uuid", "uuid").alias("owner"),
            Relation::inner::<TestRegion>("reg_", "locations.region_uuid", "uuid"),
        ],
        extensions: [],
    );
    test_model!(
        TestLocation, "locations",
        columns: ["locations.name" => "name"],
        relations: &[Relation::inner::<TestBackupConfiguration>(
            "cfg_",
            "backup_configuration_uuid",
            "uuid",
        )],
        extensions: [],
    );
    test_model!(
        TestBackupConfiguration, "backup_configurations",
        columns: ["backup_configurations.name" => "name"],
        relations: &[],
        extensions: [],
    );
    test_model!(
        TestUser, "users",
        columns: [
            "users.username" => "username",
            "(SELECT COUNT(*) FROM servers WHERE servers.owner_uuid = users.uuid)" => "server_count",
        ],
        relations: &[Relation::inner::<TestRole>("role_", "role_uuid", "uuid")],
        extensions: [AvatarExtension],
    );
    test_model!(
        TestRole, "roles",
        columns: ["roles.name" => "name"],
        relations: &[],
        extensions: [],
    );
    test_model!(
        TestRegion, "regions",
        columns: ["regions.name" => "name"],
        relations: &[],
        extensions: [],
    );

    fn requalified(expression: &str, table: &str, alias: &str) -> String {
        let mut sql = String::new();
        requalify(&mut sql, expression, table, alias);

        sql
    }

    fn output_aliases(columns_sql: &str) -> Vec<&str> {
        columns_sql
            .match_indices(" as ")
            .filter_map(|(index, needle)| {
                let rest = &columns_sql[index + needle.len()..];
                let end = rest
                    .find(|c: char| !c.is_ascii_alphanumeric() && c != '_')
                    .unwrap_or(rest.len());

                (rest[end..].is_empty() || rest[end..].starts_with(", ")).then(|| &rest[..end])
            })
            .collect()
    }

    // requalify
    #[test]
    fn requalify_rewrites_only_whole_table_qualifiers() {
        assert_eq!(requalified("nodes.uuid", "nodes", "n"), "n.uuid");
        assert_eq!(
            requalified("lower(nodes.name)", "nodes", "n"),
            "lower(n.name)"
        );
        assert_eq!(
            requalified("xnodes.a, my_nodes.b, schema.nodes.c", "nodes", "n"),
            "xnodes.a, my_nodes.b, schema.nodes.c"
        );
        assert_eq!(requalified("node.a, nodes.b", "node", "n"), "n.a, nodes.b");
        assert_eq!(
            requalified("(SELECT 1 FROM nodes WHERE nodes", "nodes", "n"),
            "(SELECT 1 FROM nodes WHERE nodes"
        );
        assert_eq!(
            requalified(
                "COALESCE(nodes.a, (SELECT MAX(x) FROM y WHERE y.id = nodes.id AND nodes.b))",
                "nodes",
                "n"
            ),
            "COALESCE(n.a, (SELECT MAX(x) FROM y WHERE y.id = n.id AND n.b))"
        );
    }

    // BaseModel::joins_sql
    #[test]
    fn joins_follow_relation_tree_with_aliases_and_inherited_left() {
        assert_eq!(
            TestNode::joins_sql(),
            concat!(
                "\nLEFT JOIN locations ON locations.uuid = nodes.location_uuid",
                "\nLEFT JOIN backup_configurations ON backup_configurations.uuid = locations.backup_configuration_uuid",
                "\nJOIN users AS owner ON owner.uuid = nodes.owner_uuid",
                "\nJOIN roles AS owner_roles ON owner_roles.uuid = owner.role_uuid",
                "\nJOIN regions ON regions.uuid = locations.region_uuid",
            )
        );
    }

    #[test]
    fn inner_child_stays_inner_without_left_ancestor() {
        assert_eq!(
            TestLocation::joins_sql(),
            "\nJOIN backup_configurations ON backup_configurations.uuid = locations.backup_configuration_uuid"
        );
        assert_eq!(TestRole::joins_sql(), "");
    }

    // BaseModel::columns_sql
    #[test]
    fn columns_are_prefixed_and_qualified_to_match_joins() {
        assert_eq!(
            TestNode::columns_sql(Some("n_")),
            [
                "nodes.name as n_name",
                "nodes.uuid as n_uuid",
                "locations.name as n_loc_name",
                "backup_configurations.name as n_loc_cfg_name",
                "(SELECT COUNT(*) FROM servers WHERE servers.owner_uuid = owner.uuid) as n_own_server_count",
                "owner.avatar as n_own_avatar",
                "owner.username as n_own_username",
                "owner_roles.name as n_own_role_name",
                "regions.name as n_reg_name",
            ]
            .join(", ")
        );
        assert_eq!(
            TestUser::columns_sql(None),
            "(SELECT COUNT(*) FROM servers WHERE servers.owner_uuid = users.uuid) as server_count, \
             users.avatar as avatar, users.username as username, roles.name as role_name"
        );
    }

    #[test]
    fn real_model_columns_have_unique_aliases_within_postgres_limit() {
        for (model, sql) in [
            ("Server", server::Server::columns_sql(None)),
            ("User", user::User::columns_sql(None)),
            ("TeamMember", team_member::TeamMember::columns_sql(None)),
            ("Node", node::Node::columns_sql(None)),
            (
                "ServerAllocation",
                server_allocation::ServerAllocation::columns_sql(None),
            ),
        ] {
            let aliases = output_aliases(&sql);
            assert!(!aliases.is_empty(), "{model}: no aliases parsed");

            let mut seen = HashSet::new();
            for alias in aliases {
                assert!(seen.insert(alias), "{model}: duplicate alias {alias}");
                assert!(alias.len() <= 63, "{model}: alias {alias} exceeds 63 bytes");
            }
        }
    }
}
