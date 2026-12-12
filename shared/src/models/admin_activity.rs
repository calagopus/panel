use crate::{State, models::InsertQueryBuilder, prelude::*};
use compact_str::ToCompactString;
use garde::Validate;
use serde::{Deserialize, Serialize};
use sqlx::{Row, postgres::PgRow};
use std::{
    collections::BTreeMap,
    sync::{Arc, LazyLock},
};
use utoipa::ToSchema;

pub type GetAdminActivityLogger = crate::extract::ConsumingExtension<AdminActivityLogger>;

#[derive(Clone)]
pub struct AdminActivityLogger {
    pub state: State,
    pub user_uuid: Option<uuid::Uuid>,
    pub impersonator_uuid: Option<uuid::Uuid>,
    pub api_key_uuid: Option<uuid::Uuid>,
    pub admin_api_key_uuid: Option<uuid::Uuid>,
    pub ip: std::net::IpAddr,
}

impl AdminActivityLogger {
    pub async fn log(&self, event: impl Into<compact_str::CompactString>, data: serde_json::Value) {
        let options = CreateAdminActivityOptions {
            user_uuid: self.user_uuid,
            impersonator_uuid: self.impersonator_uuid,
            api_key_uuid: self.api_key_uuid,
            admin_api_key_uuid: self.admin_api_key_uuid,
            event: event.into(),
            ip: Some(self.ip.into()),
            data,
            created: None,
        };
        if let Err(err) = AdminActivity::create(&self.state, options).await {
            tracing::warn!(
                user = ?self.user_uuid,
                admin_api_key = ?self.admin_api_key_uuid,
                "failed to log admin activity: {:#?}",
                err
            );
        }
    }
}

#[derive(Serialize, Deserialize)]
pub struct AdminActivity {
    pub user: Option<super::user::User>,
    pub impersonator: Option<Fetchable<super::user::User>>,
    pub api_key: Option<super::user_api_key::UserApiKeyRef>,
    pub admin_api_key: Option<super::admin_api_key::AdminApiKeyRef>,

    pub event: compact_str::CompactString,
    pub ip: Option<sqlx::types::ipnetwork::IpNetwork>,
    pub data: serde_json::Value,

    pub created: chrono::NaiveDateTime,

    extension_data: super::ModelExtensionData,
}

impl BaseModel for AdminActivity {
    const NAME: &'static str = "admin_activity";
    const TABLE: &'static str = "admin_activities";
    const RELATIONS: &'static [super::Relation] = &[super::Relation::left::<super::user::User>(
        "user_",
        "user_uuid",
        "uuid",
    )];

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
                "admin_activities.impersonator_uuid",
                compact_str::format_compact!("{prefix}impersonator_uuid"),
            ),
            (
                "admin_activities.api_key_uuid",
                compact_str::format_compact!("{prefix}api_key_uuid"),
            ),
            (
                "(SELECT user_api_keys.name FROM user_api_keys WHERE user_api_keys.uuid = admin_activities.api_key_uuid)",
                compact_str::format_compact!("{prefix}api_key_name"),
            ),
            (
                "admin_activities.admin_api_key_uuid",
                compact_str::format_compact!("{prefix}admin_api_key_uuid"),
            ),
            (
                "(SELECT admin_api_keys.name FROM admin_api_keys WHERE admin_api_keys.uuid = admin_activities.admin_api_key_uuid)",
                compact_str::format_compact!("{prefix}admin_api_key_name"),
            ),
            (
                "admin_activities.event",
                compact_str::format_compact!("{prefix}event"),
            ),
            (
                "admin_activities.ip",
                compact_str::format_compact!("{prefix}ip"),
            ),
            (
                "admin_activities.data",
                compact_str::format_compact!("{prefix}data"),
            ),
            (
                "admin_activities.created",
                compact_str::format_compact!("{prefix}created"),
            ),
        ])
    }

    #[inline]
    fn map(prefix: Option<&str>, row: &PgRow) -> Result<Self, crate::database::DatabaseError> {
        let prefix = prefix.unwrap_or_default();

        Ok(Self {
            user: if row
                .try_get::<Option<uuid::Uuid>, _>(
                    compact_str::format_compact!("{prefix}user_uuid").as_str(),
                )?
                .is_some()
            {
                Some(super::user::User::map(
                    Some(&compact_str::format_compact!("{prefix}user_")),
                    row,
                )?)
            } else {
                None
            },
            impersonator: super::user::User::get_fetchable_from_row(
                row,
                compact_str::format_compact!("{prefix}impersonator_uuid"),
            ),
            api_key: match row.try_get::<Option<uuid::Uuid>, _>(
                compact_str::format_compact!("{prefix}api_key_uuid").as_str(),
            )? {
                Some(uuid) => Some(super::user_api_key::UserApiKeyRef {
                    uuid,
                    name: row
                        .try_get(compact_str::format_compact!("{prefix}api_key_name").as_str())?,
                }),
                None => None,
            },
            admin_api_key: match row.try_get::<Option<uuid::Uuid>, _>(
                compact_str::format_compact!("{prefix}admin_api_key_uuid").as_str(),
            )? {
                Some(uuid) => Some(super::admin_api_key::AdminApiKeyRef {
                    uuid,
                    name: row.try_get(
                        compact_str::format_compact!("{prefix}admin_api_key_name").as_str(),
                    )?,
                }),
                None => None,
            },
            event: row.try_get(compact_str::format_compact!("{prefix}event").as_str())?,
            ip: row.try_get(compact_str::format_compact!("{prefix}ip").as_str())?,
            data: row.try_get(compact_str::format_compact!("{prefix}data").as_str())?,
            created: row.try_get(compact_str::format_compact!("{prefix}created").as_str())?,
            extension_data: Self::map_extensions(prefix, row)?,
        })
    }
}

impl AdminActivity {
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
                FROM admin_activities
                {joins}
                LEFT JOIN admin_api_keys ON admin_api_keys.uuid = admin_activities.admin_api_key_uuid
                WHERE ($1 IS NULL OR admin_activities.event ILIKE '%' || $1 || '%' OR users.username ILIKE '%' || $1 || '%' OR admin_api_keys.name ILIKE '%' || $1 || '%')
                "#,
                joins = Self::joins_sql(),
            ),
            "admin_activities.created DESC, admin_activities.ctid DESC",
        )
        .bind(search)
        .fetch(database, page, per_page)
        .await
    }

    pub async fn by_user_uuid_with_pagination(
        database: &crate::database::Database,
        user_uuid: uuid::Uuid,
        page: i64,
        per_page: i64,
        search: Option<&str>,
    ) -> Result<super::Pagination<Self>, crate::database::DatabaseError> {
        super::PaginatedQueryBuilder::new(
            Self::columns_sql(None),
            format!(
                r#"
                FROM admin_activities
                {joins}
                WHERE admin_activities.user_uuid = $1 AND ($2 IS NULL OR admin_activities.event ILIKE '%' || $2 || '%' OR users.username ILIKE '%' || $2 || '%')
                "#,
                joins = Self::joins_sql(),
            ),
            "admin_activities.created DESC, admin_activities.ctid DESC",
        )
        .bind(user_uuid)
        .bind(search)
        .fetch(database, page, per_page)
        .await
    }

    pub async fn by_admin_api_key_uuid_with_pagination(
        database: &crate::database::Database,
        admin_api_key_uuid: uuid::Uuid,
        page: i64,
        per_page: i64,
        search: Option<&str>,
    ) -> Result<super::Pagination<Self>, crate::database::DatabaseError> {
        super::PaginatedQueryBuilder::new(
            Self::columns_sql(None),
            format!(
                r#"
                FROM admin_activities
                {joins}
                WHERE admin_activities.admin_api_key_uuid = $1 AND ($2 IS NULL OR admin_activities.event ILIKE '%' || $2 || '%')
                "#,
                joins = Self::joins_sql(),
            ),
            "admin_activities.created DESC, admin_activities.ctid DESC",
        )
        .bind(admin_api_key_uuid)
        .bind(search)
        .fetch(database, page, per_page)
        .await
    }

    pub async fn by_api_key_uuid_with_pagination(
        database: &crate::database::Database,
        api_key_uuid: uuid::Uuid,
        page: i64,
        per_page: i64,
        search: Option<&str>,
    ) -> Result<super::Pagination<Self>, crate::database::DatabaseError> {
        super::PaginatedQueryBuilder::new(
            Self::columns_sql(None),
            format!(
                r#"
                FROM admin_activities
                {joins}
                WHERE admin_activities.api_key_uuid = $1 AND ($2 IS NULL OR admin_activities.event ILIKE '%' || $2 || '%')
                "#,
                joins = Self::joins_sql(),
            ),
            "admin_activities.created DESC, admin_activities.ctid DESC",
        )
        .bind(api_key_uuid)
        .bind(search)
        .fetch(database, page, per_page)
        .await
    }

    pub async fn delete_older_than(
        database: &crate::database::Database,
        cutoff: chrono::DateTime<chrono::Utc>,
    ) -> Result<u64, crate::database::DatabaseError> {
        let result = sqlx::query(
            r#"
            DELETE FROM admin_activities
            WHERE admin_activities.created < $1
            "#,
        )
        .bind(cutoff.naive_utc())
        .execute(database.write())
        .await?;

        Ok(result.rows_affected())
    }

    pub async fn retain_latest_logs(
        database: &crate::database::Database,
        keep_count: i64,
    ) -> Result<u64, crate::database::DatabaseError> {
        let result = sqlx::query(
            r#"
            DELETE FROM admin_activities
            WHERE ctid IN (
                SELECT ctid 
                FROM admin_activities
                ORDER BY admin_activities.created DESC, admin_activities.ctid DESC
                OFFSET $1
            )
            "#,
        )
        .bind(keep_count)
        .execute(database.write())
        .await?;

        Ok(result.rows_affected())
    }
}

#[async_trait::async_trait]
impl IntoAdminApiObject for AdminActivity {
    type AdminApiObject = AdminApiAdminActivity;
    type ExtraArgs<'a> = &'a crate::storage::StorageUrlRetriever<'a>;

    async fn into_admin_api_object<'a>(
        self,
        state: &crate::State,
        storage_url_retriever: Self::ExtraArgs<'a>,
    ) -> Result<Self::AdminApiObject, crate::database::DatabaseError> {
        let api_object = AdminApiAdminActivity::init_hooks(&self, state).await?;

        let user = if let Some(user) = self.user {
            Some(user.into_api_object(state, storage_url_retriever).await?)
        } else {
            None
        };

        let impersonator = if let Some(impersonator) = self.impersonator {
            Some(
                impersonator
                    .fetch_cached(&state.database)
                    .await?
                    .into_api_object(state, storage_url_retriever)
                    .await?,
            )
        } else {
            None
        };

        let api_object = finish_extendible!(
            AdminApiAdminActivity {
                user,
                impersonator,
                event: self.event,
                ip: self.ip.map(|ip| ip.ip().to_compact_string()),
                data: self.data,
                api_key: self.api_key.map(Into::into),
                admin_api_key: self.admin_api_key.map(Into::into),
                created: self.created.and_utc(),
            },
            api_object,
            state
        )?;

        Ok(api_object)
    }
}

#[derive(ToSchema, Deserialize, Validate)]
pub struct CreateAdminActivityOptions {
    #[garde(skip)]
    pub user_uuid: Option<uuid::Uuid>,
    #[garde(skip)]
    pub impersonator_uuid: Option<uuid::Uuid>,
    #[garde(skip)]
    pub api_key_uuid: Option<uuid::Uuid>,
    #[garde(skip)]
    pub admin_api_key_uuid: Option<uuid::Uuid>,
    #[garde(length(chars, min = 1, max = 255))]
    #[schema(min_length = 1, max_length = 255)]
    pub event: compact_str::CompactString,
    #[garde(skip)]
    #[schema(value_type = Option<String>)]
    pub ip: Option<sqlx::types::ipnetwork::IpNetwork>,
    #[garde(skip)]
    pub data: serde_json::Value,
    #[garde(skip)]
    pub created: Option<chrono::NaiveDateTime>,
}

#[async_trait::async_trait]
impl CreatableModel for AdminActivity {
    type CreateOptions<'a> = CreateAdminActivityOptions;
    type CreateResult = ();

    fn get_create_handlers() -> &'static LazyLock<CreateListenerList<Self>> {
        static CREATE_LISTENERS: LazyLock<CreateListenerList<AdminActivity>> =
            LazyLock::new(|| Arc::new(ModelHandlerList::default()));

        &CREATE_LISTENERS
    }

    async fn create_with_transaction(
        state: &crate::State,
        mut options: Self::CreateOptions<'_>,
        transaction: &mut sqlx::Transaction<'_, sqlx::Postgres>,
    ) -> Result<Self::CreateResult, crate::database::DatabaseError> {
        options.validate()?;

        let mut query_builder = InsertQueryBuilder::new("admin_activities");

        Self::run_create_handlers(&mut options, &mut query_builder, state, transaction).await?;

        query_builder
            .set("user_uuid", options.user_uuid)
            .set("impersonator_uuid", options.impersonator_uuid)
            .set("api_key_uuid", options.api_key_uuid)
            .set("admin_api_key_uuid", options.admin_api_key_uuid)
            .set("event", &options.event)
            .set("ip", options.ip)
            .set("data", &options.data);

        if let Some(created) = options.created {
            query_builder.set("created", created);
        }

        query_builder.execute(&mut **transaction).await?;

        let mut result = ();

        Self::run_after_create_handlers(&mut result, &options, state, transaction).await?;

        Ok(result)
    }
}

#[schema_extension_derive::extendible]
#[init_args(AdminActivity, crate::State)]
#[hook_args(crate::State)]
#[derive(ToSchema, Serialize)]
#[schema(title = "AdminAdminActivity")]
pub struct AdminApiAdminActivity {
    pub user: Option<super::user::ApiUser>,
    pub impersonator: Option<super::user::ApiUser>,

    pub event: compact_str::CompactString,
    pub ip: Option<compact_str::CompactString>,
    pub data: serde_json::Value,

    pub api_key: Option<super::user_api_key::ApiUserApiKeyRef>,
    pub admin_api_key: Option<super::admin_api_key::ApiAdminApiKeyRef>,

    pub created: chrono::DateTime<chrono::Utc>,
}
