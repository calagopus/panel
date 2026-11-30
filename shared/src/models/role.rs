use crate::{
    models::{InsertQueryBuilder, UpdateQueryBuilder},
    prelude::*,
};
use garde::Validate;
use serde::{Deserialize, Serialize};
use sqlx::{Row, postgres::PgRow};
use std::{
    collections::BTreeMap,
    sync::{Arc, LazyLock},
};
use utoipa::ToSchema;

#[derive(Serialize, Deserialize, Clone)]
pub struct Role {
    pub uuid: uuid::Uuid,

    pub name: compact_str::CompactString,
    pub description: Option<compact_str::CompactString>,

    pub require_two_factor: bool,

    pub admin_permissions: Arc<Vec<compact_str::CompactString>>,
    pub server_permissions: Arc<Vec<compact_str::CompactString>>,

    pub created: chrono::NaiveDateTime,

    extension_data: super::ModelExtensionData,
}

impl BaseModel for Role {
    const NAME: &'static str = "role";
    const TABLE: &'static str = "roles";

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
            ("roles.uuid", compact_str::format_compact!("{prefix}uuid")),
            ("roles.name", compact_str::format_compact!("{prefix}name")),
            (
                "roles.description",
                compact_str::format_compact!("{prefix}description"),
            ),
            (
                "roles.require_two_factor",
                compact_str::format_compact!("{prefix}require_two_factor"),
            ),
            (
                "roles.admin_permissions",
                compact_str::format_compact!("{prefix}admin_permissions"),
            ),
            (
                "roles.server_permissions",
                compact_str::format_compact!("{prefix}server_permissions"),
            ),
            (
                "roles.created",
                compact_str::format_compact!("{prefix}created"),
            ),
        ])
    }

    #[inline]
    fn map(prefix: Option<&str>, row: &PgRow) -> Result<Self, crate::database::DatabaseError> {
        let prefix = prefix.unwrap_or_default();

        Ok(Self {
            uuid: row.try_get(compact_str::format_compact!("{prefix}uuid").as_str())?,
            name: row.try_get(compact_str::format_compact!("{prefix}name").as_str())?,
            description: row
                .try_get(compact_str::format_compact!("{prefix}description").as_str())?,
            require_two_factor: row
                .try_get(compact_str::format_compact!("{prefix}require_two_factor").as_str())?,
            admin_permissions: Arc::new(
                row.try_get(compact_str::format_compact!("{prefix}admin_permissions").as_str())?,
            ),
            server_permissions: Arc::new(
                row.try_get(compact_str::format_compact!("{prefix}server_permissions").as_str())?,
            ),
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

impl Role {
    async fn user_uuids(
        &self,
        database: &crate::database::Database,
    ) -> Result<Vec<uuid::Uuid>, sqlx::Error> {
        sqlx::query_scalar(
            r#"
            SELECT users.uuid
            FROM users
            WHERE users.role_uuid = $1
            "#,
        )
        .bind(self.uuid)
        .fetch_all(database.read())
        .await
    }

    async fn invalidate_cached_with_users(
        &self,
        database: &crate::database::Database,
    ) -> Result<(), sqlx::Error> {
        Self::invalidate_cached(database, self.uuid).await;
        super::user::User::invalidate_cached_many(database, self.user_uuids(database).await?).await;

        Ok(())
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
                FROM roles
                WHERE {search}
                "#,
                search = super::search_sql(1, &["roles.name"], &["roles.uuid"]),
            ),
            "roles.created, roles.uuid",
        )
        .bind(search)
        .fetch(database, page, per_page)
        .await
    }
}

#[async_trait::async_trait]
impl IntoAdminApiObject for Role {
    type AdminApiObject = AdminApiRole;
    type ExtraArgs<'a> = ();

    async fn into_admin_api_object<'a>(
        self,
        state: &crate::State,
        _args: Self::ExtraArgs<'a>,
    ) -> Result<Self::AdminApiObject, crate::database::DatabaseError> {
        let api_object = AdminApiRole::init_hooks(&self, state).await?;

        let api_object = finish_extendible!(
            AdminApiRole {
                uuid: self.uuid,
                name: self.name,
                description: self.description,
                require_two_factor: self.require_two_factor,
                admin_permissions: self.admin_permissions,
                server_permissions: self.server_permissions,
                created: self.created.and_utc(),
            },
            api_object,
            state
        )?;

        Ok(api_object)
    }
}

#[async_trait::async_trait]
impl ByUuid for Role {
    async fn by_uuid(
        database: &crate::database::Database,
        uuid: uuid::Uuid,
    ) -> Result<Self, crate::database::DatabaseError> {
        let row = sqlx::query(sqlx::AssertSqlSafe(format!(
            r#"
            SELECT {}
            FROM roles
            WHERE roles.uuid = $1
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
            FROM roles
            WHERE roles.uuid = $1
            "#,
            Self::columns_sql(None)
        )))
        .bind(uuid)
        .fetch_one(&mut **transaction)
        .await?;

        Self::map(None, &row)
    }
}

#[derive(ToSchema, Deserialize, Validate)]
pub struct CreateRoleOptions {
    #[garde(length(chars, min = 1, max = 255))]
    #[schema(min_length = 1, max_length = 255)]
    pub name: compact_str::CompactString,
    #[garde(length(chars, min = 1, max = 1024))]
    #[schema(min_length = 1, max_length = 1024)]
    pub description: Option<compact_str::CompactString>,
    #[garde(skip)]
    pub require_two_factor: bool,
    #[garde(custom(crate::permissions::validate_admin_permissions))]
    pub admin_permissions: Vec<compact_str::CompactString>,
    #[garde(custom(crate::permissions::validate_server_permissions))]
    pub server_permissions: Vec<compact_str::CompactString>,
}

#[async_trait::async_trait]
impl CreatableModel for Role {
    type CreateOptions<'a> = CreateRoleOptions;
    type CreateResult = Self;

    fn get_create_handlers() -> &'static LazyLock<CreateListenerList<Self>> {
        static CREATE_LISTENERS: LazyLock<CreateListenerList<Role>> =
            LazyLock::new(|| Arc::new(ModelHandlerList::default()));

        &CREATE_LISTENERS
    }

    async fn create_with_transaction(
        state: &crate::State,
        mut options: Self::CreateOptions<'_>,
        transaction: &mut sqlx::Transaction<'_, sqlx::Postgres>,
    ) -> Result<Self, crate::database::DatabaseError> {
        options.validate()?;

        let mut query_builder = InsertQueryBuilder::new("roles");

        Self::run_create_handlers(&mut options, &mut query_builder, state, transaction).await?;

        query_builder
            .set("name", &options.name)
            .set("description", &options.description)
            .set("require_two_factor", options.require_two_factor)
            .set("admin_permissions", &options.admin_permissions)
            .set("server_permissions", &options.server_permissions);

        let row = query_builder
            .returning(&Self::columns_sql(None))
            .fetch_one(&mut **transaction)
            .await?;
        let mut role = Self::map(None, &row)?;

        Self::run_after_create_handlers(&mut role, &options, state, transaction).await?;

        Ok(role)
    }
}

#[derive(ToSchema, Serialize, Deserialize, Validate, Clone, Default)]
pub struct UpdateRoleOptions {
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
    pub require_two_factor: Option<bool>,
    #[garde(inner(custom(crate::permissions::validate_admin_permissions)))]
    pub admin_permissions: Option<Vec<compact_str::CompactString>>,
    #[garde(inner(custom(crate::permissions::validate_server_permissions)))]
    pub server_permissions: Option<Vec<compact_str::CompactString>>,
}

#[async_trait::async_trait]
impl UpdatableModel for Role {
    type UpdateOptions = UpdateRoleOptions;

    fn get_update_handlers() -> &'static LazyLock<UpdateHandlerList<Self>> {
        static UPDATE_LISTENERS: LazyLock<UpdateHandlerList<Role>> =
            LazyLock::new(|| Arc::new(ModelHandlerList::default()));

        &UPDATE_LISTENERS
    }

    async fn update(
        &mut self,
        state: &crate::State,
        options: Self::UpdateOptions,
    ) -> Result<(), crate::database::DatabaseError> {
        let access_changed = options
            .admin_permissions
            .as_ref()
            .is_some_and(|permissions| permissions != self.admin_permissions.as_ref())
            || options
                .server_permissions
                .as_ref()
                .is_some_and(|permissions| permissions != self.server_permissions.as_ref())
            || options
                .require_two_factor
                .is_some_and(|require_two_factor| require_two_factor != self.require_two_factor);

        let mut transaction = state.database.write().begin().await?;

        if let Err(err) = self
            .update_with_transaction(state, options, &mut transaction)
            .await
        {
            transaction.rollback().await?;
            return Err(err);
        }

        transaction.commit().await?;

        self.invalidate_cached_with_users(&state.database).await?;

        if access_changed {
            match self.user_uuids(&state.database).await {
                Ok(user_uuids) => super::node::Node::invalidate_permissions_everywhere(
                    &state.database,
                    super::node::PermissionsInvalidation {
                        users: user_uuids,
                        ..Default::default()
                    },
                ),
                Err(err) => {
                    tracing::error!(role = %self.uuid, "failed to invalidate permissions in wings: {:?}", err);
                }
            }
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

        let mut query_builder = UpdateQueryBuilder::new("roles");

        self.run_update_handlers(&mut options, &mut query_builder, state, transaction)
            .await?;

        query_builder
            .set("name", options.name.as_ref())
            .set(
                "description",
                options.description.as_ref().map(|d| d.as_ref()),
            )
            .set("require_two_factor", options.require_two_factor)
            .set("admin_permissions", options.admin_permissions.as_ref())
            .set("server_permissions", options.server_permissions.as_ref())
            .where_eq("uuid", self.uuid);

        query_builder.execute(&mut **transaction).await?;

        if let Some(name) = options.name {
            self.name = name;
        }
        if let Some(description) = options.description {
            self.description = description;
        }
        if let Some(require_two_factor) = options.require_two_factor {
            self.require_two_factor = require_two_factor;
        }
        if let Some(admin_permissions) = options.admin_permissions {
            self.admin_permissions = Arc::new(admin_permissions);
        }
        if let Some(server_permissions) = options.server_permissions {
            self.server_permissions = Arc::new(server_permissions);
        }

        self.run_after_update_handlers(state, transaction).await?;

        Ok(())
    }
}

#[async_trait::async_trait]
impl DeletableModel for Role {
    type DeleteOptions = ();

    fn get_delete_handlers() -> &'static LazyLock<DeleteHandlerList<Self>> {
        static DELETE_LISTENERS: LazyLock<DeleteHandlerList<Role>> =
            LazyLock::new(|| Arc::new(ModelHandlerList::default()));

        &DELETE_LISTENERS
    }

    async fn delete(
        &self,
        state: &crate::State,
        options: Self::DeleteOptions,
    ) -> Result<(), anyhow::Error> {
        let user_uuids = self.user_uuids(&state.database).await?;

        let mut transaction = state.database.write().begin().await?;

        if let Err(err) = self
            .delete_with_transaction(state, options, &mut transaction)
            .await
        {
            transaction.rollback().await?;
            return Err(err);
        }

        transaction.commit().await?;

        Self::invalidate_cached(&state.database, self.uuid).await;
        super::user::User::invalidate_cached_many(&state.database, user_uuids.iter().copied())
            .await;
        super::node::Node::invalidate_permissions_everywhere(
            &state.database,
            super::node::PermissionsInvalidation {
                users: user_uuids,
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
            DELETE FROM roles
            WHERE roles.uuid = $1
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
pub struct DuplicateRoleOptions {
    #[garde(length(chars, min = 1, max = 255))]
    pub name: compact_str::CompactString,
}

#[async_trait::async_trait]
impl DuplicableModel for Role {
    type DuplicateOptions<'a> = DuplicateRoleOptions;
    type DuplicateResult = Self;

    fn get_duplicate_handlers() -> &'static LazyLock<DuplicateHandlerList<Self>> {
        static DUPLICATE_LISTENERS: LazyLock<DuplicateHandlerList<Role>> =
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

        let mut query_builder = InsertQueryBuilder::new("roles");

        query_builder
            .set("name", &options.name)
            .set("description", &self.description)
            .set("require_two_factor", self.require_two_factor)
            .set("admin_permissions", self.admin_permissions.as_ref())
            .set("server_permissions", self.server_permissions.as_ref());

        let row = query_builder
            .returning(&Self::columns_sql(None))
            .fetch_one(&mut **transaction)
            .await?;
        let mut role = Self::map(None, &row)?;

        self.run_after_duplicate_handlers(&mut role, &options, state, transaction)
            .await?;

        Ok(role)
    }
}

#[schema_extension_derive::extendible]
#[init_args(Role, crate::State)]
#[hook_args(crate::State)]
#[derive(ToSchema, Serialize)]
#[schema(title = "Role")]
pub struct AdminApiRole {
    pub uuid: uuid::Uuid,

    pub name: compact_str::CompactString,
    pub description: Option<compact_str::CompactString>,

    pub require_two_factor: bool,

    pub admin_permissions: Arc<Vec<compact_str::CompactString>>,
    pub server_permissions: Arc<Vec<compact_str::CompactString>>,

    pub created: chrono::DateTime<chrono::Utc>,
}
