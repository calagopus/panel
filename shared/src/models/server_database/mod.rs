use crate::{
    crypt::EncryptedString,
    models::{
        InsertQueryBuilder, UpdateQueryBuilder,
        database_host::{DatabaseTransaction, DatabaseType},
    },
    prelude::*,
};
use axum::http::StatusCode;
use garde::Validate;
use rand::{RngExt, distr::SampleString};
use serde::{Deserialize, Serialize};
use sqlx::{Row, postgres::PgRow};
use std::{
    collections::BTreeMap,
    sync::{Arc, LazyLock},
};
use utoipa::ToSchema;

mod explorer;
pub use explorer::{
    BROWSE_DEFAULT_ROWS, BROWSE_MAX_FILTERS, BROWSE_MAX_ROWS, BrowseFilter, BrowseOptions,
    CREATE_TABLE_MAX_COLUMNS, ColumnDefinition, DatabaseSchema, FilterOperator, MUTATE_MAX_ROWS,
    QUERY_ACTIVITY_LENGTH, QUERY_DEFAULT_ROWS, QUERY_MAX_LENGTH, QUERY_MAX_ROWS, QueryColumn,
    QueryResultSet, QueryValue, RowDelete, RowInsert, RowOperation, RowUpdate, RowValue,
    SCHEMA_MAX_TABLES, SchemaColumn, SchemaTable, TenantConnection,
};

#[derive(Serialize, Deserialize, Clone)]
pub struct ServerDatabase {
    pub uuid: uuid::Uuid,
    pub server: Fetchable<super::server::Server>,
    pub database_host: super::database_host::DatabaseHost,

    pub name: compact_str::CompactString,
    pub locked: bool,

    pub username: compact_str::CompactString,
    pub password: EncryptedString,

    pub created: chrono::NaiveDateTime,

    extension_data: super::ModelExtensionData,
}

impl BaseModel for ServerDatabase {
    const NAME: &'static str = "server_database";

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

        let mut columns = BTreeMap::from([
            (
                "server_databases.uuid",
                compact_str::format_compact!("{prefix}uuid"),
            ),
            (
                "server_databases.server_uuid",
                compact_str::format_compact!("{prefix}server_uuid"),
            ),
            (
                "server_databases.name",
                compact_str::format_compact!("{prefix}name"),
            ),
            (
                "server_databases.locked",
                compact_str::format_compact!("{prefix}locked"),
            ),
            (
                "server_databases.username",
                compact_str::format_compact!("{prefix}username"),
            ),
            (
                "server_databases.password",
                compact_str::format_compact!("{prefix}password"),
            ),
            (
                "server_databases.created",
                compact_str::format_compact!("{prefix}created"),
            ),
        ]);

        columns.extend(super::database_host::DatabaseHost::base_columns(Some(
            "database_host_",
        )));

        columns
    }

    #[inline]
    fn map(prefix: Option<&str>, row: &PgRow) -> Result<Self, crate::database::DatabaseError> {
        let prefix = prefix.unwrap_or_default();

        Ok(Self {
            uuid: row.try_get(compact_str::format_compact!("{prefix}uuid").as_str())?,
            server: super::server::Server::get_fetchable(
                row.try_get(compact_str::format_compact!("{prefix}server_uuid").as_str())?,
            ),
            database_host: super::database_host::DatabaseHost::map(Some("database_host_"), row)?,
            name: row.try_get(compact_str::format_compact!("{prefix}name").as_str())?,
            locked: row.try_get(compact_str::format_compact!("{prefix}locked").as_str())?,
            username: row.try_get(compact_str::format_compact!("{prefix}username").as_str())?,
            password: row.try_get(compact_str::format_compact!("{prefix}password").as_str())?,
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

impl ServerDatabase {
    pub async fn by_server_uuid_uuid(
        database: &crate::database::Database,
        server_uuid: uuid::Uuid,
        uuid: uuid::Uuid,
    ) -> Result<Option<Self>, crate::database::DatabaseError> {
        let row = sqlx::query(sqlx::AssertSqlSafe(format!(
            r#"
            SELECT {}
            FROM server_databases
            JOIN database_hosts ON database_hosts.uuid = server_databases.database_host_uuid
            WHERE server_databases.server_uuid = $1 AND server_databases.uuid = $2
            "#,
            Self::columns_sql(None)
        )))
        .bind(server_uuid)
        .bind(uuid)
        .fetch_optional(database.read())
        .await?;

        row.try_map(|row| Self::map(None, &row))
    }

    pub async fn by_database_host_uuid_uuid(
        database: &crate::database::Database,
        database_host_uuid: uuid::Uuid,
        uuid: uuid::Uuid,
    ) -> Result<Option<Self>, crate::database::DatabaseError> {
        let row = sqlx::query(sqlx::AssertSqlSafe(format!(
            r#"
            SELECT {}
            FROM server_databases
            JOIN database_hosts ON database_hosts.uuid = server_databases.database_host_uuid
            WHERE server_databases.database_host_uuid = $1 AND server_databases.uuid = $2
            "#,
            Self::columns_sql(None)
        )))
        .bind(database_host_uuid)
        .bind(uuid)
        .fetch_optional(database.read())
        .await?;

        row.try_map(|row| Self::map(None, &row))
    }

    pub async fn by_name_or_username(
        database: &crate::database::Database,
        identifier: &str,
    ) -> Result<Option<Self>, crate::database::DatabaseError> {
        let row = sqlx::query(sqlx::AssertSqlSafe(format!(
            r#"
            SELECT {}
            FROM server_databases
            JOIN database_hosts ON database_hosts.uuid = server_databases.database_host_uuid
            WHERE server_databases.username = $1 OR server_databases.name = $1
            ORDER BY server_databases.username = $1 DESC
            LIMIT 1
            "#,
            Self::columns_sql(None)
        )))
        .bind(identifier)
        .fetch_optional(database.read())
        .await?;

        row.try_map(|row| Self::map(None, &row))
    }

    pub async fn by_database_host_uuid_with_pagination(
        database: &crate::database::Database,
        database_host_uuid: uuid::Uuid,
        page: i64,
        per_page: i64,
        search: Option<&str>,
    ) -> Result<super::Pagination<Self>, crate::database::DatabaseError> {
        super::PaginatedQueryBuilder::new(
            Self::columns_sql(None),
            format!(
                r#"
                FROM server_databases
                JOIN database_hosts ON database_hosts.uuid = server_databases.database_host_uuid
                WHERE server_databases.database_host_uuid = $1 AND {search}
                "#,
                search =
                    super::search_sql(2, &["server_databases.name"], &["server_databases.uuid"]),
            ),
            "server_databases.created, server_databases.uuid",
        )
        .bind(database_host_uuid)
        .bind(search)
        .fetch(database, page, per_page)
        .await
    }

    pub async fn by_server_uuid_with_pagination(
        database: &crate::database::Database,
        server_uuid: uuid::Uuid,
        page: i64,
        per_page: i64,
        search: Option<&str>,
    ) -> Result<super::Pagination<Self>, crate::database::DatabaseError> {
        super::PaginatedQueryBuilder::new(
            Self::columns_sql(None),
            format!(
                r#"
                FROM server_databases
                JOIN database_hosts ON database_hosts.uuid = server_databases.database_host_uuid
                WHERE server_databases.server_uuid = $1 AND {search}
                "#,
                search =
                    super::search_sql(2, &["server_databases.name"], &["server_databases.uuid"]),
            ),
            "server_databases.created, server_databases.uuid",
        )
        .bind(server_uuid)
        .bind(search)
        .fetch(database, page, per_page)
        .await
    }

    pub async fn all_by_server_uuid(
        database: &crate::database::Database,
        server_uuid: uuid::Uuid,
    ) -> Result<Vec<Self>, crate::database::DatabaseError> {
        let rows = sqlx::query(sqlx::AssertSqlSafe(format!(
            r#"
            SELECT {}
            FROM server_databases
            JOIN database_hosts ON database_hosts.uuid = server_databases.database_host_uuid
            WHERE server_databases.server_uuid = $1
            "#,
            Self::columns_sql(None)
        )))
        .bind(server_uuid)
        .fetch_all(database.read())
        .await?;

        rows.into_iter()
            .map(|row| Self::map(None, &row))
            .try_collect_vec()
    }

    pub async fn count_by_server_uuid(
        database: &crate::database::Database,
        server_uuid: uuid::Uuid,
    ) -> Result<i64, sqlx::Error> {
        sqlx::query_scalar(
            r#"
            SELECT COUNT(*)
            FROM server_databases
            WHERE server_databases.server_uuid = $1
            "#,
        )
        .bind(server_uuid)
        .fetch_one(database.read())
        .await
    }

    pub async fn all_by_database_host_uuid(
        database: &crate::database::Database,
        database_host_uuid: uuid::Uuid,
    ) -> Result<Vec<Self>, crate::database::DatabaseError> {
        let rows = sqlx::query(sqlx::AssertSqlSafe(format!(
            r#"
            SELECT {}
            FROM server_databases
            JOIN database_hosts ON database_hosts.uuid = server_databases.database_host_uuid
            WHERE server_databases.database_host_uuid = $1
            "#,
            Self::columns_sql(None)
        )))
        .bind(database_host_uuid)
        .fetch_all(database.read())
        .await?;

        rows.into_iter()
            .map(|row| Self::map(None, &row))
            .try_collect_vec()
    }

    pub async fn uuids_by_server_uuid_database_host_uuid(
        database: &crate::database::Database,
        server_uuid: uuid::Uuid,
        database_host_uuid: uuid::Uuid,
    ) -> Result<Vec<uuid::Uuid>, crate::database::DatabaseError> {
        Ok(sqlx::query_scalar!(
            r#"
            SELECT server_databases.uuid
            FROM server_databases
            WHERE server_databases.server_uuid = $1 AND server_databases.database_host_uuid = $2
            "#,
            server_uuid,
            database_host_uuid
        )
        .fetch_all(database.read())
        .await?)
    }

    pub async fn count_by_database_host_uuid(
        database: &crate::database::Database,
        database_host_uuid: uuid::Uuid,
    ) -> Result<i64, sqlx::Error> {
        sqlx::query_scalar(
            r#"
            SELECT COUNT(*)
            FROM server_databases
            WHERE server_databases.database_host_uuid = $1
            "#,
        )
        .bind(database_host_uuid)
        .fetch_one(database.read())
        .await
    }

    #[inline]
    pub fn generate_database_name(server_uuid: uuid::Uuid, name: &str) -> String {
        let server_id = format!("{:08x}", server_uuid.as_u128() >> 96);
        format!("s{}_{}", server_id, name)
    }

    #[inline]
    pub fn generate_username(server_uuid: uuid::Uuid) -> String {
        let server_id = format!("{:08x}", server_uuid.as_u128() >> 96);
        format!(
            "u{}_{}",
            server_id,
            rand::distr::Alphanumeric.sample_string(&mut rand::rng(), 10)
        )
    }

    #[inline]
    pub fn generate_password() -> String {
        const PASSWORD_SPECIAL_CHARS: &[u8] = b"!@#$%^&*()<>-_";

        let mut rng = rand::rng();
        let mut password = rand::distr::Alphanumeric
            .sample_string(&mut rng, 24)
            .into_bytes();

        for _ in 0..rng.random_range(1..=5) {
            let pos = rng.random_range(0..password.len());
            password[pos] =
                PASSWORD_SPECIAL_CHARS[rng.random_range(0..PASSWORD_SPECIAL_CHARS.len())];
        }

        String::from_utf8(password).unwrap()
    }

    pub async fn rotate_password(
        &mut self,
        database: &crate::database::Database,
    ) -> Result<String, anyhow::Error> {
        let new_password = Self::generate_password();

        match self.database_host.get_connection(database).await? {
            crate::models::database_host::DatabasePool::Mysql(pool) => {
                sqlx::query(sqlx::AssertSqlSafe(format!(
                    "ALTER USER '{}'@'%' IDENTIFIED BY '{}'",
                    self.username, new_password
                )))
                .execute(&pool)
                .await?;
            }
            crate::models::database_host::DatabasePool::Postgres(pool) => {
                sqlx::query(sqlx::AssertSqlSafe(format!(
                    "ALTER USER \"{}\" WITH PASSWORD '{}'",
                    self.username, new_password
                )))
                .execute(&pool)
                .await?;
            }
            crate::models::database_host::DatabasePool::Mongodb(client) => {
                let cmd = mongodb::bson::doc! {
                    "updateUser": self.username.to_string(),
                    "pwd": &new_password
                };
                client.database(&self.name).run_command(cmd).await?;
            }
        }

        let (new_password, encrypted_password) =
            EncryptedString::from_plaintext_with_input(new_password, database).await?;

        sqlx::query(
            r#"
            UPDATE server_databases
            SET password = $1
            WHERE server_databases.uuid = $2
            "#,
        )
        .bind(encrypted_password)
        .bind(self.uuid)
        .execute(database.write())
        .await?;

        Ok(new_password)
    }

    pub async fn get_size(
        &mut self,
        database: &crate::database::Database,
    ) -> Result<i64, crate::database::DatabaseError> {
        let sizes = self
            .database_host
            .get_database_sizes(database, std::slice::from_ref(&self.name))
            .await?;

        Ok(sizes.get(&self.name).copied().unwrap_or(0))
    }

    pub async fn recreate(
        &mut self,
        database: &crate::database::Database,
    ) -> Result<(), anyhow::Error> {
        let mut run_recreate = async || {
            match self.database_host.get_connection(database).await? {
                crate::models::database_host::DatabasePool::Mysql(pool) => {
                    sqlx::query(sqlx::AssertSqlSafe(format!(
                        "DROP DATABASE IF EXISTS `{}`",
                        self.name
                    )))
                    .execute(&pool)
                    .await?;
                    sqlx::query(sqlx::AssertSqlSafe(format!("CREATE DATABASE `{}` DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;", self.name)))
                        .execute(&pool)
                        .await?;
                }
                crate::models::database_host::DatabasePool::Postgres(pool) => {
                    sqlx::query(sqlx::AssertSqlSafe(format!(
                        "DROP DATABASE IF EXISTS \"{}\" WITH (FORCE)",
                        self.name
                    )))
                    .execute(&pool)
                    .await?;
                    sqlx::query(sqlx::AssertSqlSafe(format!(
                        "CREATE DATABASE \"{}\" WITH OWNER \"{}\" ENCODING 'UTF8'",
                        self.name, self.username
                    )))
                    .execute(&pool)
                    .await?;
                    sqlx::query(sqlx::AssertSqlSafe(format!(
                        "REVOKE ALL ON DATABASE \"{}\" FROM PUBLIC",
                        self.name
                    )))
                    .execute(&pool)
                    .await?;
                }
                crate::models::database_host::DatabasePool::Mongodb(client) => {
                    let db = client.database(&self.name);

                    let drop_user_cmd =
                        mongodb::bson::doc! { "dropUser": self.username.to_string() };
                    let _ = db.run_command(drop_user_cmd).await;

                    db.drop().await?;

                    let password = self.password.decrypt(database).await?;
                    let cmd = mongodb::bson::doc! {
                        "createUser": self.username.to_string(),
                        "pwd": password.into_string(),
                        "roles": [
                            { "role": "readWrite", "db": self.name.to_string() }
                        ]
                    };
                    db.run_command(cmd).await?;
                }
            }

            Ok::<(), anyhow::Error>(())
        };

        if let Err(err) = run_recreate().await {
            if err
                .downcast_ref::<sqlx::Error>()
                .and_then(|e| e.as_database_error())
                .is_some_and(|e| e.message().contains("is being accessed"))
            {
                return Err(crate::response::DisplayError::new(
                    "this database is being accessed, unable to recreate.",
                )
                .into());
            }

            return Err(err);
        }

        Ok(())
    }
}

impl ServerDatabase {
    pub async fn into_admin_server_api_object(
        self,
        state: &crate::State,
    ) -> Result<AdminApiServerServerDatabase, crate::database::DatabaseError> {
        let api_object = AdminApiServerServerDatabase::init_hooks(&self, state).await?;

        let details = self
            .database_host
            .credentials
            .parse_connection_details(&state.database)
            .await?;
        let host = self
            .database_host
            .public_host
            .clone()
            .unwrap_or(details.host);
        let port = self
            .database_host
            .public_port
            .unwrap_or(details.port as i32);

        let api_object = finish_extendible!(
            AdminApiServerServerDatabase {
                uuid: self.uuid,
                r#type: self.database_host.r#type,
                database_host: self.database_host.into_admin_api_object(state, ()).await?,
                host,
                port,
                name: self.name,
                is_locked: self.locked,
                username: self.username,
                password: self.password.decrypt(&state.database).await?,
                created: self.created.and_utc(),
            },
            api_object,
            state
        )?;

        Ok(api_object)
    }
}

#[async_trait::async_trait]
impl IntoAdminApiObject for ServerDatabase {
    type AdminApiObject = AdminApiServerDatabase;
    type ExtraArgs<'a> = &'a crate::storage::StorageUrlRetriever<'a>;

    async fn into_admin_api_object<'a>(
        self,
        state: &crate::State,
        storage_url_retriever: Self::ExtraArgs<'a>,
    ) -> Result<Self::AdminApiObject, crate::database::DatabaseError> {
        let api_object = AdminApiServerDatabase::init_hooks(&self, state).await?;

        let details = self
            .database_host
            .credentials
            .parse_connection_details(&state.database)
            .await?;

        let api_object = finish_extendible!(
            AdminApiServerDatabase {
                uuid: self.uuid,
                server: self
                    .server
                    .fetch_cached(&state.database)
                    .await?
                    .into_admin_api_object(state, storage_url_retriever)
                    .await?,
                r#type: self.database_host.r#type,
                host: self.database_host.public_host.unwrap_or(details.host),
                port: self
                    .database_host
                    .public_port
                    .unwrap_or(details.port as i32),
                name: self.name,
                is_locked: self.locked,
                username: self.username,
                password: self.password.decrypt(&state.database).await?,
                created: self.created.and_utc(),
            },
            api_object,
            state
        )?;

        Ok(api_object)
    }
}

#[async_trait::async_trait]
impl IntoApiObject for ServerDatabase {
    type ApiObject = ApiServerDatabase;
    type ExtraArgs<'a> = bool;

    async fn into_api_object<'a>(
        self,
        state: &crate::State,
        show_password: Self::ExtraArgs<'a>,
    ) -> Result<Self::ApiObject, crate::database::DatabaseError> {
        let api_object = ApiServerDatabase::init_hooks(&self, state).await?;

        let details = self
            .database_host
            .credentials
            .parse_connection_details(&state.database)
            .await?;

        let api_object = finish_extendible!(
            ApiServerDatabase {
                uuid: self.uuid,
                database_host_uuid: self.database_host.uuid,
                r#type: self.database_host.r#type,
                host: self.database_host.public_host.unwrap_or(details.host),
                port: self
                    .database_host
                    .public_port
                    .unwrap_or(details.port as i32),
                name: self.name,
                is_locked: self.locked,
                username: self.username,
                password: if show_password {
                    Some(self.password.decrypt(&state.database).await?)
                } else {
                    None
                },
                created: self.created.and_utc(),
            },
            api_object,
            state
        )?;

        Ok(api_object)
    }
}

#[async_trait::async_trait]
impl ByUuid for ServerDatabase {
    async fn by_uuid(
        database: &crate::database::Database,
        uuid: uuid::Uuid,
    ) -> Result<Self, crate::database::DatabaseError> {
        let row = sqlx::query(sqlx::AssertSqlSafe(format!(
            r#"
            SELECT {}
            FROM server_databases
            JOIN database_hosts ON database_hosts.uuid = server_databases.database_host_uuid
            WHERE server_databases.uuid = $1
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
            FROM server_databases
            JOIN database_hosts ON database_hosts.uuid = server_databases.database_host_uuid
            WHERE server_databases.uuid = $1
            "#,
            Self::columns_sql(None)
        )))
        .bind(uuid)
        .fetch_one(&mut **transaction)
        .await?;

        Self::map(None, &row)
    }
}

#[derive(Validate)]
pub struct CreateServerDatabaseOptions<'a> {
    #[garde(skip)]
    pub server: &'a super::server::Server,
    #[garde(skip)]
    pub database_host: &'a super::database_host::DatabaseHost,

    #[garde(length(chars, min = 3, max = 31), pattern("^[a-zA-Z0-9_]+$"))]
    pub name: compact_str::CompactString,
}

#[async_trait::async_trait]
impl CreatableModel for ServerDatabase {
    type CreateOptions<'a> = CreateServerDatabaseOptions<'a>;
    type CreateResult = Self;

    fn get_create_handlers() -> &'static LazyLock<CreateListenerList<Self>> {
        static CREATE_LISTENERS: LazyLock<CreateListenerList<ServerDatabase>> =
            LazyLock::new(|| Arc::new(ModelHandlerList::default()));

        &CREATE_LISTENERS
    }

    async fn create_with_transaction(
        state: &crate::State,
        mut options: Self::CreateOptions<'_>,
        transaction: &mut sqlx::Transaction<'_, sqlx::Postgres>,
    ) -> Result<Self, crate::database::DatabaseError> {
        options.validate()?;

        let name = Self::generate_database_name(options.server.uuid, &options.name);
        let username = Self::generate_username(options.server.uuid);
        let password = Self::generate_password();

        let name_conflict = || {
            crate::database::DatabaseError::from(anyhow::Error::new(
                crate::response::DisplayError::new("database with name already exists")
                    .with_status(StatusCode::CONFLICT),
            ))
        };

        if sqlx::query_scalar!(
            r#"
            SELECT EXISTS (
                SELECT 1
                FROM server_databases
                WHERE server_databases.server_uuid = $1 AND server_databases.name = $2
            ) AS "exists!"
            "#,
            options.server.uuid,
            &name
        )
        .fetch_one(&mut **transaction)
        .await?
        {
            return Err(name_conflict());
        }

        let db_transaction: DatabaseTransaction = match options
            .database_host
            .clone()
            .get_connection(&state.database)
            .await?
        {
            crate::models::database_host::DatabasePool::Mysql(pool) => {
                let mut transaction = pool.begin().await?;

                let drop_database = format!("DROP DATABASE IF EXISTS `{name}`");
                let drop_user = format!("DROP USER IF EXISTS '{username}'@'%'");

                sqlx::query(sqlx::AssertSqlSafe(format!(
                    "CREATE USER '{username}'@'%' IDENTIFIED BY '{password}'"
                )))
                .execute(&mut *transaction)
                .await?;
                if let Err(err) = sqlx::query(sqlx::AssertSqlSafe(format!("CREATE DATABASE `{name}` DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;")))
                    .execute(&mut *transaction)
                    .await
                {
                    transaction.rollback().await.ok();
                    sqlx::query(sqlx::AssertSqlSafe(drop_user))
                        .execute(&pool)
                        .await
                        .ok();

                    return Err(err.into());
                }
                if let Err(err) = sqlx::query(sqlx::AssertSqlSafe(format!(
                    "GRANT ALL PRIVILEGES ON `{}`.* TO '{username}'@'%' WITH GRANT OPTION",
                    name.replace('_', "\\_").replace('%', "\\%")
                )))
                .execute(&mut *transaction)
                .await
                {
                    transaction.rollback().await.ok();
                    let (_, _) = tokio::join!(
                        sqlx::query(sqlx::AssertSqlSafe(drop_database)).execute(&pool),
                        sqlx::query(sqlx::AssertSqlSafe(drop_user)).execute(&pool)
                    );

                    return Err(err.into());
                }

                DatabaseTransaction::Mysql(transaction, pool)
            }
            crate::models::database_host::DatabasePool::Postgres(pool) => {
                let transaction = pool.begin().await?;

                let drop_database = format!("DROP DATABASE IF EXISTS \"{name}\"");
                let drop_user = format!("DROP USER IF EXISTS \"{username}\"");

                sqlx::query(sqlx::AssertSqlSafe(format!(
                    "CREATE USER \"{username}\" WITH PASSWORD '{password}'"
                )))
                .execute(&pool)
                .await?;
                if let Err(err) = sqlx::query(sqlx::AssertSqlSafe(format!(
                    "CREATE DATABASE \"{name}\" WITH OWNER \"{username}\" ENCODING 'UTF8'"
                )))
                .execute(&pool)
                .await
                {
                    sqlx::query(sqlx::AssertSqlSafe(drop_user))
                        .execute(&pool)
                        .await
                        .ok();

                    return Err(err.into());
                }
                if let Err(err) = sqlx::query(sqlx::AssertSqlSafe(format!(
                    "REVOKE ALL ON DATABASE \"{name}\" FROM PUBLIC"
                )))
                .execute(&pool)
                .await
                {
                    sqlx::query(sqlx::AssertSqlSafe(drop_database))
                        .execute(&pool)
                        .await
                        .ok();
                    sqlx::query(sqlx::AssertSqlSafe(drop_user))
                        .execute(&pool)
                        .await
                        .ok();

                    return Err(err.into());
                }

                DatabaseTransaction::Postgres(transaction, pool)
            }
            crate::models::database_host::DatabasePool::Mongodb(client) => {
                if client
                    .list_database_names()
                    .filter(mongodb::bson::doc! { "name": &name })
                    .await?
                    .iter()
                    .any(|database| database == &name)
                {
                    return Err(name_conflict());
                }

                let db = client.database(&name);
                let cmd = mongodb::bson::doc! {
                    "createUser": &username,
                    "pwd": &password,
                    "roles": [
                        { "role": "readWrite", "db": &name }
                    ]
                };
                db.run_command(cmd).await?;

                DatabaseTransaction::Mongodb(client)
            }
        };

        let mut query_builder = InsertQueryBuilder::new("server_databases");

        let row = match async {
            Self::run_create_handlers(&mut options, &mut query_builder, state, transaction).await?;

            query_builder
                .set("server_uuid", options.server.uuid)
                .set("database_host_uuid", options.database_host.uuid)
                .set("name", &name)
                .set("username", &username)
                .set(
                    "password",
                    EncryptedString::from_plaintext(password, &state.database).await?,
                );

            Ok::<_, crate::database::DatabaseError>(
                query_builder
                    .returning("uuid")
                    .fetch_one(&mut **transaction)
                    .await?,
            )
        }
        .await
        {
            Ok(row) => row,
            Err(err) => {
                match db_transaction {
                    DatabaseTransaction::Mysql(db_tx, pool) => {
                        db_tx.rollback().await.ok();

                        let drop_database = format!("DROP DATABASE IF EXISTS `{name}`");
                        let drop_user = format!("DROP USER IF EXISTS '{username}'@'%'");

                        let (_, _) = tokio::join!(
                            sqlx::query(sqlx::AssertSqlSafe(drop_database)).execute(&pool),
                            sqlx::query(sqlx::AssertSqlSafe(drop_user)).execute(&pool)
                        );
                    }
                    DatabaseTransaction::Postgres(db_tx, pool) => {
                        db_tx.rollback().await.ok();

                        let drop_database = format!("DROP DATABASE IF EXISTS \"{name}\"");
                        let drop_user = format!("DROP USER IF EXISTS \"{username}\"");

                        sqlx::query(sqlx::AssertSqlSafe(drop_database))
                            .execute(&pool)
                            .await
                            .ok();
                        sqlx::query(sqlx::AssertSqlSafe(drop_user))
                            .execute(&pool)
                            .await
                            .ok();
                    }
                    DatabaseTransaction::Mongodb(client) => {
                        let _ = client
                            .database(&name)
                            .run_command(mongodb::bson::doc! { "dropUser": &username })
                            .await;
                    }
                }

                return Err(err);
            }
        };

        let uuid: uuid::Uuid = row.try_get("uuid")?;

        match match db_transaction {
            DatabaseTransaction::Mysql(db_tx, _) => db_tx.commit().await,
            DatabaseTransaction::Postgres(db_tx, _) => db_tx.commit().await,
            DatabaseTransaction::Mongodb(_) => Ok(()),
        } {
            Ok(_) => {}
            Err(err) => {
                sqlx::query(
                    r#"
                    DELETE FROM server_databases
                    WHERE server_databases.uuid = $1
                    "#,
                )
                .bind(uuid)
                .execute(&mut **transaction)
                .await
                .ok();

                return Err(err.into());
            }
        }

        let mut result = Self::by_uuid_with_transaction(transaction, uuid).await?;

        Self::run_after_create_handlers(&mut result, &options, state, transaction).await?;

        Ok(result)
    }
}

#[derive(ToSchema, Serialize, Deserialize, Validate, Default)]
pub struct UpdateServerDatabaseOptions {
    #[garde(skip)]
    pub locked: Option<bool>,
}

#[async_trait::async_trait]
impl UpdatableModel for ServerDatabase {
    type UpdateOptions = UpdateServerDatabaseOptions;

    fn get_update_handlers() -> &'static LazyLock<UpdateHandlerList<Self>> {
        static UPDATE_LISTENERS: LazyLock<UpdateHandlerList<ServerDatabase>> =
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

        let mut query_builder = UpdateQueryBuilder::new("server_databases");

        self.run_update_handlers(&mut options, &mut query_builder, state, transaction)
            .await?;

        query_builder
            .set("locked", options.locked)
            .where_eq("uuid", self.uuid);

        query_builder.execute(&mut **transaction).await?;

        if let Some(locked) = options.locked {
            self.locked = locked;
        }

        self.run_after_update_handlers(state, transaction).await?;

        Ok(())
    }
}

#[derive(Clone, Default)]
pub struct DeleteServerDatabaseOptions {
    pub force: bool,
}

#[async_trait::async_trait]
impl DeletableModel for ServerDatabase {
    type DeleteOptions = DeleteServerDatabaseOptions;

    fn get_delete_handlers() -> &'static LazyLock<DeleteHandlerList<Self>> {
        static DELETE_LISTENERS: LazyLock<DeleteHandlerList<ServerDatabase>> =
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
            DELETE FROM server_databases
            WHERE server_databases.uuid = $1
            "#,
        )
        .bind(self.uuid)
        .execute(&mut **transaction)
        .await?;

        self.run_after_delete_handlers(&options, state, transaction)
            .await?;

        Ok(())
    }

    async fn delete(
        &self,
        state: &crate::State,
        options: Self::DeleteOptions,
    ) -> Result<(), anyhow::Error> {
        let database_name = self.name.clone();
        let database_username = self.username.clone();
        let mut database_host = self.database_host.clone();
        let self_clone = self.clone();
        let state_clone = state.clone();

        tokio::spawn(async move {
            let mut run_delete = async || {
                if database_name.contains(|c| ['"', '\'', '`'].contains(&c))
                    || database_username.contains(|c| ['"', '\'', '`'].contains(&c))
                {
                    return Err(anyhow::anyhow!(
                        "unable to delete database with escape characters"
                    ));
                }

                match database_host.get_connection(&state_clone.database).await? {
                    crate::models::database_host::DatabasePool::Mysql(pool) => {
                        let database = sqlx::query(sqlx::AssertSqlSafe(format!(
                            "DROP DATABASE IF EXISTS `{}`",
                            database_name
                        )))
                        .execute(&pool)
                        .await;
                        let user = sqlx::query(sqlx::AssertSqlSafe(format!(
                            "DROP USER IF EXISTS '{}'@'%'",
                            database_username
                        )))
                        .execute(&pool)
                        .await;

                        database?;
                        user?;
                    }
                    crate::models::database_host::DatabasePool::Postgres(pool) => {
                        let database = sqlx::query(sqlx::AssertSqlSafe(format!(
                            "DROP DATABASE IF EXISTS \"{}\" WITH (FORCE)",
                            database_name
                        )))
                        .execute(&pool)
                        .await;
                        let user = sqlx::query(sqlx::AssertSqlSafe(format!(
                            "DROP USER IF EXISTS \"{}\"",
                            database_username
                        )))
                        .execute(&pool)
                        .await;

                        database?;
                        user?;
                    }
                    crate::models::database_host::DatabasePool::Mongodb(client) => {
                        let db = client.database(&database_name);

                        let user = db
                            .run_command(
                                mongodb::bson::doc! { "dropUser": database_username.as_str() },
                            )
                            .await;
                        let database = db.drop().await;

                        user?;
                        database?;
                    }
                }

                Ok::<_, anyhow::Error>(())
            };

            if let Err(err) = run_delete().await
                && !options.force
            {
                if err
                    .downcast_ref::<sqlx::Error>()
                    .and_then(|e| e.as_database_error())
                    .is_some_and(|e| e.message().contains("is being accessed"))
                {
                    return Err(crate::response::DisplayError::new(
                        "this database is being accessed, unable to delete.",
                    )
                    .into());
                }

                return Err(err);
            }

            let mut transaction = state_clone.database.write().begin().await?;
            self_clone
                .delete_with_transaction(&state_clone, options, &mut transaction)
                .await?;
            transaction.commit().await?;

            super::invalidate_cache_keys(
                &state_clone.database,
                &self_clone.cache_invalidation_keys(),
            )
            .await;

            Ok(())
        })
        .await?
    }
}

#[schema_extension_derive::extendible]
#[init_args(ServerDatabase, crate::State)]
#[hook_args(crate::State)]
#[derive(ToSchema, Serialize)]
#[schema(title = "AdminServerServerDatabase")]
pub struct AdminApiServerServerDatabase {
    pub uuid: uuid::Uuid,
    pub database_host: super::database_host::AdminApiDatabaseHost,

    pub r#type: DatabaseType,
    pub host: compact_str::CompactString,
    pub port: i32,

    pub name: compact_str::CompactString,
    pub is_locked: bool,

    pub username: compact_str::CompactString,
    pub password: compact_str::CompactString,

    pub created: chrono::DateTime<chrono::Utc>,
}

#[schema_extension_derive::extendible]
#[init_args(ServerDatabase, crate::State)]
#[hook_args(crate::State)]
#[derive(ToSchema, Serialize)]
#[schema(title = "AdminServerDatabase")]
pub struct AdminApiServerDatabase {
    pub uuid: uuid::Uuid,
    pub server: super::server::AdminApiServer,

    pub r#type: DatabaseType,
    pub host: compact_str::CompactString,
    pub port: i32,

    pub name: compact_str::CompactString,
    pub is_locked: bool,

    pub username: compact_str::CompactString,
    pub password: compact_str::CompactString,

    pub created: chrono::DateTime<chrono::Utc>,
}

#[schema_extension_derive::extendible]
#[init_args(ServerDatabase, crate::State)]
#[hook_args(crate::State)]
#[derive(ToSchema, Serialize)]
#[schema(title = "ServerDatabase")]
pub struct ApiServerDatabase {
    pub uuid: uuid::Uuid,
    pub database_host_uuid: uuid::Uuid,

    pub r#type: DatabaseType,
    pub host: compact_str::CompactString,
    pub port: i32,

    pub name: compact_str::CompactString,
    pub is_locked: bool,

    pub username: compact_str::CompactString,
    pub password: Option<compact_str::CompactString>,

    pub created: chrono::DateTime<chrono::Utc>,
}
