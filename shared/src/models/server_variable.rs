use crate::prelude::*;
use serde::{Deserialize, Serialize};
use sqlx::{Row, postgres::PgRow};
use std::{
    collections::{BTreeMap, HashMap, HashSet},
    future::Future,
    pin::Pin,
    sync::{Arc, LazyLock},
};

#[derive(Serialize, Deserialize)]
pub struct ServerVariable {
    pub variable: super::nest_egg_variable::NestEggVariable,

    pub value: String,

    pub created: chrono::NaiveDateTime,

    extension_data: super::ModelExtensionData,
}

impl BaseModel for ServerVariable {
    const NAME: &'static str = "server_variable";
    const TABLE: &'static str = "server_variables";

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
                "server_variables.value",
                compact_str::format_compact!("{prefix}value"),
            ),
            (
                "server_variables.created",
                compact_str::format_compact!("{prefix}created"),
            ),
        ]);

        columns.extend(super::nest_egg_variable::NestEggVariable::base_columns(
            Some("variable_"),
        ));

        columns
    }

    #[inline]
    fn map(prefix: Option<&str>, row: &PgRow) -> Result<Self, crate::database::DatabaseError> {
        let prefix = prefix.unwrap_or_default();

        let variable = super::nest_egg_variable::NestEggVariable::map(Some("variable_"), row)?;
        let value = row
            .try_get(compact_str::format_compact!("{prefix}value").as_str())
            .unwrap_or_else(|_| {
                variable
                    .default_value
                    .clone()
                    .unwrap_or_else(|| "".to_string())
            });

        Ok(Self {
            variable,
            value,
            created: row
                .try_get(compact_str::format_compact!("{prefix}created").as_str())
                .unwrap_or_else(|_| chrono::Utc::now().naive_utc()),
            extension_data: Self::map_extensions(prefix, row)?,
        })
    }
}

type RulesHandlerResult<'a> =
    Pin<Box<dyn Future<Output = Result<(), crate::database::DatabaseError>> + Send + 'a>>;
type RulesHandler = dyn for<'a> Fn(
        &'a crate::models::server::Server,
        &'a str,
        &'a mut Vec<compact_str::CompactString>,
    ) -> RulesHandlerResult<'a>
    + Send
    + Sync;
type RulesHandlerList = Arc<ModelHandlerList<Arc<RulesHandler>, Arc<RulesHandler>>>;

impl ServerVariable {
    pub async fn create(
        database: &crate::database::Database,
        server_uuid: uuid::Uuid,
        variable_uuid: uuid::Uuid,
        value: &str,
    ) -> Result<(), crate::database::DatabaseError> {
        sqlx::query(
            r#"
            INSERT INTO server_variables (server_uuid, variable_uuid, value)
            VALUES ($1, $2, $3)
            ON CONFLICT (server_uuid, variable_uuid) DO UPDATE SET value = EXCLUDED.value
            "#,
        )
        .bind(server_uuid)
        .bind(variable_uuid)
        .bind(value)
        .execute(database.write())
        .await?;

        Ok(())
    }

    pub async fn create_with_transaction(
        transaction: &mut sqlx::Transaction<'_, sqlx::Postgres>,
        server_uuid: uuid::Uuid,
        variable_uuid: uuid::Uuid,
        value: &str,
    ) -> Result<(), crate::database::DatabaseError> {
        sqlx::query(
            r#"
            INSERT INTO server_variables (server_uuid, variable_uuid, value)
            VALUES ($1, $2, $3)
            ON CONFLICT (server_uuid, variable_uuid) DO UPDATE SET value = EXCLUDED.value
            "#,
        )
        .bind(server_uuid)
        .bind(variable_uuid)
        .bind(value)
        .execute(&mut **transaction)
        .await?;

        Ok(())
    }

    // Lets extensions modify the rules a variable is shown and validated with
    pub fn register_rules_handler<
        F: for<'a> Fn(
                &'a crate::models::server::Server,
                &'a str,
                &'a mut Vec<compact_str::CompactString>,
            ) -> Pin<
                Box<dyn Future<Output = Result<(), crate::database::DatabaseError>> + Send + 'a>,
            > + Send
            + Sync
            + 'static,
    >(
        priority: ListenerPriority,
        callback: F,
    ) {
        let erased = Arc::new(callback) as Arc<RulesHandler>;

        Self::get_rules_handlers().register_handler(priority, erased);
    }

    fn get_rules_handlers() -> &'static LazyLock<RulesHandlerList> {
        static HANDLERS: LazyLock<RulesHandlerList> = LazyLock::new(Default::default);

        &HANDLERS
    }

    pub async fn run_rules_handlers(
        server: &crate::models::server::Server,
        env_variable: &str,
        rules: &mut Vec<compact_str::CompactString>,
    ) -> Result<(), crate::database::DatabaseError> {
        let callbacks = Self::get_rules_handlers()
            .before_handlers
            .read()
            .iter()
            .map(|l| l.callback.clone())
            .collect::<Vec<_>>();

        for callback in callbacks.iter() {
            (*callback)(server, env_variable, rules).await?;
        }

        Ok(())
    }

    pub fn into_viewable(variables: Vec<Self>) -> Vec<Self> {
        let visible: HashSet<&str> = variables
            .iter()
            .filter(|variable| variable.variable.user_viewable)
            .map(|variable| variable.variable.env_variable.as_str())
            .collect();

        let mut resolved: HashMap<
            compact_str::CompactString,
            Option<Vec<compact_str::CompactString>>,
        > = match rule_validator::resolve_hidden_references(
            variables
                .iter()
                .map(|variable| {
                    (
                        variable.variable.env_variable.as_str(),
                        (variable.variable.rules.as_slice(), variable.value.as_str()),
                    )
                })
                .collect(),
            &visible,
        ) {
            Ok(resolved) => resolved
                .into_iter()
                .map(|(env_variable, rules)| (env_variable.into(), rules))
                .collect(),
            Err(_) => HashMap::new(),
        };

        variables
            .into_iter()
            .filter(|variable| variable.variable.user_viewable)
            .filter_map(
                |mut variable| match resolved.remove(&variable.variable.env_variable) {
                    Some(None) => None,
                    Some(Some(rules)) => {
                        variable.variable.rules = rules;
                        Some(variable)
                    }
                    None => Some(variable),
                },
            )
            .collect()
    }

    pub async fn all_by_server_uuid_egg_uuid(
        database: &crate::database::Database,
        server_uuid: uuid::Uuid,
        egg_uuid: uuid::Uuid,
    ) -> Result<Vec<Self>, crate::database::DatabaseError> {
        let rows = sqlx::query(sqlx::AssertSqlSafe(format!(
            r#"
            SELECT {}
            FROM nest_egg_variables
            LEFT JOIN server_variables ON server_variables.variable_uuid = nest_egg_variables.uuid AND server_variables.server_uuid = $1
            WHERE nest_egg_variables.egg_uuid = $2
            ORDER BY nest_egg_variables.order_, nest_egg_variables.created, nest_egg_variables.uuid
            "#,
            Self::columns_sql(None)
        )))
        .bind(server_uuid)
        .bind(egg_uuid)
        .fetch_all(database.read())
        .await?;

        rows.into_iter()
            .map(|row| Self::map(None, &row))
            .try_collect_vec()
    }
}

#[async_trait::async_trait]
impl IntoApiObject for ServerVariable {
    type ApiObject = ApiServerVariable;
    type ExtraArgs<'a> = ();

    async fn into_api_object<'a>(
        self,
        state: &crate::State,
        _args: Self::ExtraArgs<'a>,
    ) -> Result<Self::ApiObject, crate::database::DatabaseError> {
        let api_object = ApiServerVariable::init_hooks(&self, state).await?;

        let api_object = finish_extendible!(
            ApiServerVariable {
                name: self.variable.name,
                name_translations: self.variable.name_translations,
                description: self.variable.description,
                description_translations: self.variable.description_translations,
                env_variable: self.variable.env_variable,
                default_value: self.variable.default_value,
                value: self.value,
                is_editable: self.variable.user_editable,
                is_secret: self.variable.secret,
                rules: self.variable.rules,
                created: self.created.and_utc(),
            },
            api_object,
            state
        )?;

        Ok(api_object)
    }
}

#[schema_extension_derive::extendible]
#[init_args(ServerVariable, crate::State)]
#[hook_args(crate::State)]
#[derive(ToSchema, Serialize)]
#[schema(title = "ServerVariable")]
pub struct ApiServerVariable {
    pub name: compact_str::CompactString,
    pub name_translations: BTreeMap<compact_str::CompactString, compact_str::CompactString>,
    pub description: Option<compact_str::CompactString>,
    pub description_translations: BTreeMap<compact_str::CompactString, compact_str::CompactString>,

    pub env_variable: compact_str::CompactString,
    pub default_value: Option<String>,
    pub value: String,
    pub is_editable: bool,
    pub is_secret: bool,
    pub rules: Vec<compact_str::CompactString>,

    pub created: chrono::DateTime<chrono::Utc>,
}
