use crate::{
    models::{
        InsertQueryBuilder, UpdateQueryBuilder, nest_egg_variable::CreateNestEggVariableOptions,
    },
    prelude::*,
};
use futures_util::TryStreamExt;
use garde::Validate;
use indexmap::IndexMap;
use serde::{Deserialize, Serialize};
use sha2::Digest;
use sqlx::{Row, postgres::PgRow};
use std::{
    collections::{BTreeMap, HashSet},
    sync::{Arc, LazyLock},
};
use utoipa::ToSchema;

pub fn validate_startup_commands(
    startup_commands: &IndexMap<compact_str::CompactString, compact_str::CompactString>,
    _context: &(),
) -> Result<(), garde::Error> {
    if startup_commands.is_empty() {
        return Err(garde::Error::new(compact_str::format_compact!(
            "at least one startup command is required"
        )));
    }

    let mut seen_commands = HashSet::new();
    for command in startup_commands.values() {
        if command.trim().is_empty() {
            return Err(garde::Error::new(compact_str::format_compact!(
                "startup commands cannot be empty"
            )));
        }

        if !seen_commands.insert(command) {
            return Err(garde::Error::new(compact_str::format_compact!(
                "duplicate startup command: {}",
                command
            )));
        }
    }

    Ok(())
}

pub fn validate_docker_images(
    docker_images: &IndexMap<compact_str::CompactString, compact_str::CompactString>,
    _context: &(),
) -> Result<(), garde::Error> {
    let mut seen_images = HashSet::new();
    for image in docker_images.values() {
        if image.trim().is_empty() {
            return Err(garde::Error::new(compact_str::format_compact!(
                "docker images cannot be empty"
            )));
        }

        if !seen_images.insert(image) {
            return Err(garde::Error::new(compact_str::format_compact!(
                "duplicate docker image: {}",
                image
            )));
        }
    }

    Ok(())
}

fn true_fn() -> bool {
    true
}

#[derive(ToSchema, Serialize, Deserialize, Clone, Copy)]
#[serde(rename_all = "snake_case")]
pub enum ServerConfigurationFileParser {
    File,
    #[serde(alias = "yml")]
    Yaml,
    Properties,
    Ini,
    Json,
    Xml,
    Toml,
}

#[derive(ToSchema, Serialize, Deserialize, Clone)]
pub struct ProcessConfigurationFileReplacement {
    pub r#match: compact_str::CompactString,
    #[serde(default)]
    pub insert_new: bool,
    #[serde(default = "true_fn")]
    pub update_existing: bool,
    pub if_value: Option<compact_str::CompactString>,
    pub replace_with: serde_json::Value,
}

#[derive(ToSchema, Serialize, Deserialize, Clone)]
pub struct ProcessConfigurationFile {
    pub file: compact_str::CompactString,
    #[serde(default = "true_fn")]
    pub create_new: bool,
    #[schema(inline)]
    pub parser: ServerConfigurationFileParser,
    #[schema(inline)]
    pub replace: Vec<ProcessConfigurationFileReplacement>,
}

#[derive(ToSchema, Serialize, Clone)]
pub struct ProcessConfiguration {
    #[schema(inline)]
    pub startup: crate::models::nest_egg::NestEggConfigStartup,
    #[schema(inline)]
    pub stop: crate::models::nest_egg::NestEggConfigStop,
    #[schema(inline)]
    pub configs: Vec<ProcessConfigurationFile>,
}

#[derive(ToSchema, Serialize, Deserialize, Clone, Default)]
pub struct NestEggConfigStartup {
    #[serde(
        default,
        deserialize_with = "crate::deserialize::deserialize_array_or_not"
    )]
    pub done: Vec<compact_str::CompactString>,
    #[serde(default)]
    pub strip_ansi: bool,
}

#[derive(ToSchema, Serialize, Deserialize, Clone, Default)]
pub struct NestEggConfigStop {
    pub r#type: compact_str::CompactString,
    pub value: Option<compact_str::CompactString>,
}

#[derive(ToSchema, Serialize, Deserialize, Clone, Default, PartialEq)]
pub struct NestEggConfigCrashDetection {
    pub enabled: Option<bool>,
    pub detect_clean_exit_as_crash: Option<bool>,
    pub timeout: Option<u64>,
    pub clean_exit_codes: Option<Vec<i32>>,
}

impl NestEggConfigCrashDetection {
    pub fn is_unset(&self) -> bool {
        *self == Self::default()
    }
}

#[derive(ToSchema, Serialize, Deserialize, Clone)]
pub struct NestEggConfigScript {
    pub container: compact_str::CompactString,
    pub entrypoint: compact_str::CompactString,
    #[serde(
        alias = "script",
        deserialize_with = "crate::deserialize::deserialize_defaultable"
    )]
    pub content: String,
}

#[derive(ToSchema, Serialize, Deserialize, Clone)]
pub struct ExportedNestEggConfigsFilesFile {
    #[serde(default = "true_fn", alias = "create_file")]
    pub create_new: bool,
    #[schema(inline)]
    pub parser: ServerConfigurationFileParser,
    #[schema(inline)]
    pub replace: Vec<ProcessConfigurationFileReplacement>,
}

#[derive(ToSchema, Validate, Serialize, Deserialize, Clone)]
pub struct ExportedNestEggConfigs {
    #[garde(skip)]
    #[schema(inline)]
    #[serde(
        default,
        deserialize_with = "crate::deserialize::deserialize_nest_egg_config_files"
    )]
    pub files: IndexMap<compact_str::CompactString, ExportedNestEggConfigsFilesFile>,
    #[garde(skip)]
    #[schema(inline)]
    #[serde(
        default,
        deserialize_with = "crate::deserialize::deserialize_pre_stringified"
    )]
    pub startup: NestEggConfigStartup,
    #[garde(skip)]
    #[schema(inline)]
    #[serde(
        default,
        deserialize_with = "crate::deserialize::deserialize_nest_egg_config_stop"
    )]
    pub stop: NestEggConfigStop,
    #[garde(skip)]
    #[schema(inline)]
    #[serde(
        default,
        deserialize_with = "crate::deserialize::deserialize_defaultable",
        skip_serializing_if = "NestEggConfigCrashDetection::is_unset"
    )]
    pub crash_detection: NestEggConfigCrashDetection,
}

#[derive(ToSchema, Validate, Serialize, Deserialize, Clone)]
pub struct ExportedNestEggScripts {
    #[garde(skip)]
    #[schema(inline)]
    pub installation: NestEggConfigScript,
}

#[derive(ToSchema, Validate, Serialize, Deserialize, Clone)]
pub struct ExportedNestEgg {
    #[garde(skip)]
    #[serde(default = "uuid::Uuid::new_v4")]
    pub uuid: uuid::Uuid,
    #[garde(length(chars, min = 1, max = 255))]
    #[schema(min_length = 1, max_length = 255)]
    pub name: compact_str::CompactString,
    #[garde(length(max = 1024))]
    #[schema(max_length = 1024)]
    #[serde(deserialize_with = "crate::deserialize::deserialize_string_option")]
    pub description: Option<compact_str::CompactString>,
    #[garde(length(chars, min = 2, max = 255))]
    #[schema(min_length = 2, max_length = 255)]
    pub author: compact_str::CompactString,

    #[garde(skip)]
    #[schema(inline)]
    pub config: ExportedNestEggConfigs,
    #[garde(skip)]
    #[schema(inline)]
    pub scripts: ExportedNestEggScripts,

    #[garde(custom(validate_startup_commands))]
    #[serde(
        deserialize_with = "crate::deserialize::deserialize_map_or_not",
        alias = "startup"
    )]
    pub startup_commands: IndexMap<compact_str::CompactString, compact_str::CompactString>,
    #[garde(skip)]
    #[serde(default)]
    pub force_outgoing_ip: bool,
    #[garde(skip)]
    #[serde(default)]
    pub separate_port: bool,

    #[garde(skip)]
    #[serde(
        default,
        deserialize_with = "crate::deserialize::deserialize_defaultable"
    )]
    pub features: Vec<compact_str::CompactString>,
    #[garde(custom(validate_docker_images))]
    pub docker_images: IndexMap<compact_str::CompactString, compact_str::CompactString>,
    #[garde(skip)]
    #[serde(
        default,
        deserialize_with = "crate::deserialize::deserialize_defaultable"
    )]
    pub file_denylist: Vec<compact_str::CompactString>,

    #[garde(skip)]
    #[schema(inline)]
    pub variables: Vec<super::nest_egg_variable::ExportedNestEggVariable>,
}

impl ExportedNestEgg {
    /// Hashes the egg definition itself, ignoring the uuid, which is regenerated whenever a
    /// repository file without one is parsed.
    pub fn content_hash(&self) -> compact_str::CompactString {
        let mut egg = self.clone();
        egg.uuid = uuid::Uuid::nil();

        let serialized = match serde_json::to_vec(&egg) {
            Ok(serialized) => serialized,
            Err(err) => {
                tracing::warn!("failed to serialize exported egg for hashing: {:?}", err);
                Vec::new()
            }
        };

        hex::encode(sha2::Sha256::digest(&serialized)).into()
    }

    pub async fn fetch(state: &crate::State, url: &reqwest::Url) -> Result<Self, anyhow::Error> {
        let response = crate::net::outbound_request(&state.env, reqwest::Method::GET, url.clone())?
            .send()
            .await?;

        if !response.status().is_success() {
            return Err(anyhow::anyhow!(
                "server responded with status {}",
                response.status()
            ));
        }

        let mut content = Vec::new();
        let mut stream = response.bytes_stream();

        while let Some(chunk) = stream.try_next().await? {
            if content.len() + chunk.len() > NestEgg::MAX_EXPORTED_SIZE {
                return Err(anyhow::anyhow!("egg is too large"));
            }

            content.extend_from_slice(&chunk);
        }

        let content = content.trim_ascii();

        Ok(if content.starts_with(b"{") {
            serde_json::from_slice(content)?
        } else {
            serde_saphyr::from_slice_with_options(
                content,
                crate::utils::yaml_deserialize_options(),
            )?
        })
    }
}

#[derive(Serialize, Deserialize, Clone)]
pub struct NestEgg {
    pub uuid: uuid::Uuid,
    pub nest: super::nest::Nest,
    pub egg_repository_egg: Option<Fetchable<super::egg_repository_egg::EggRepositoryEgg>>,
    pub egg_repository_egg_hash: Option<compact_str::CompactString>,

    pub name: compact_str::CompactString,
    pub description: Option<compact_str::CompactString>,
    pub author: compact_str::CompactString,

    pub config_files: Vec<ProcessConfigurationFile>,
    pub config_startup: NestEggConfigStartup,
    pub config_stop: NestEggConfigStop,
    pub config_script: NestEggConfigScript,
    pub config_crash_detection: NestEggConfigCrashDetection,

    pub startup_commands: IndexMap<compact_str::CompactString, compact_str::CompactString>,
    pub force_outgoing_ip: bool,
    pub separate_port: bool,

    pub features: Vec<compact_str::CompactString>,
    pub docker_images: IndexMap<compact_str::CompactString, compact_str::CompactString>,
    pub file_denylist: Vec<compact_str::CompactString>,

    pub created: chrono::NaiveDateTime,

    extension_data: super::ModelExtensionData,
}

impl PreviewSample for NestEgg {
    fn preview_sample(settings: &crate::settings::AppSettings) -> Self {
        Self {
            uuid: uuid::Uuid::nil(),
            nest: super::nest::Nest::preview_sample(settings),
            egg_repository_egg: None,
            egg_repository_egg_hash: None,
            name: "Paper".into(),
            description: None,
            author: "support@example.com".into(),
            config_files: Vec::new(),
            config_startup: NestEggConfigStartup::default(),
            config_stop: NestEggConfigStop::default(),
            config_script: NestEggConfigScript {
                container: "ghcr.io/example/installer:latest".into(),
                entrypoint: "bash".into(),
                content: String::new(),
            },
            config_crash_detection: NestEggConfigCrashDetection::default(),
            startup_commands: IndexMap::new(),
            force_outgoing_ip: false,
            separate_port: false,
            features: Vec::new(),
            docker_images: IndexMap::new(),
            file_denylist: Vec::new(),
            created: chrono::Utc::now().naive_utc(),
            extension_data: Vec::new(),
        }
    }
}

impl BaseModel for NestEgg {
    const NAME: &'static str = "nest_egg";
    const TABLE: &'static str = "nest_eggs";
    const RELATIONS: &'static [super::Relation] = &[super::Relation::inner::<super::nest::Nest>(
        "nest_",
        "nest_uuid",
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
                "nest_eggs.uuid",
                compact_str::format_compact!("{prefix}uuid"),
            ),
            (
                "nest_eggs.egg_repository_egg_uuid",
                compact_str::format_compact!("{prefix}egg_repository_egg_uuid"),
            ),
            (
                "nest_eggs.egg_repository_egg_hash",
                compact_str::format_compact!("{prefix}egg_repository_egg_hash"),
            ),
            (
                "nest_eggs.name",
                compact_str::format_compact!("{prefix}name"),
            ),
            (
                "nest_eggs.description",
                compact_str::format_compact!("{prefix}description"),
            ),
            (
                "nest_eggs.author",
                compact_str::format_compact!("{prefix}author"),
            ),
            (
                "nest_eggs.config_files",
                compact_str::format_compact!("{prefix}config_files"),
            ),
            (
                "nest_eggs.config_startup",
                compact_str::format_compact!("{prefix}config_startup"),
            ),
            (
                "nest_eggs.config_stop",
                compact_str::format_compact!("{prefix}config_stop"),
            ),
            (
                "nest_eggs.config_script",
                compact_str::format_compact!("{prefix}config_script"),
            ),
            (
                "nest_eggs.config_crash_detection",
                compact_str::format_compact!("{prefix}config_crash_detection"),
            ),
            (
                "nest_eggs.startup_commands",
                compact_str::format_compact!("{prefix}startup_commands"),
            ),
            (
                "nest_eggs.force_outgoing_ip",
                compact_str::format_compact!("{prefix}force_outgoing_ip"),
            ),
            (
                "nest_eggs.separate_port",
                compact_str::format_compact!("{prefix}separate_port"),
            ),
            (
                "nest_eggs.features",
                compact_str::format_compact!("{prefix}features"),
            ),
            (
                "nest_eggs.docker_images",
                compact_str::format_compact!("{prefix}docker_images"),
            ),
            (
                "nest_eggs.file_denylist",
                compact_str::format_compact!("{prefix}file_denylist"),
            ),
            (
                "nest_eggs.created",
                compact_str::format_compact!("{prefix}created"),
            ),
        ])
    }

    #[inline]
    fn map(prefix: Option<&str>, row: &PgRow) -> Result<Self, crate::database::DatabaseError> {
        let prefix = prefix.unwrap_or_default();

        Ok(Self {
            uuid: row.try_get(compact_str::format_compact!("{prefix}uuid").as_str())?,
            nest: super::nest::Nest::map(
                Some(&compact_str::format_compact!("{prefix}nest_")),
                row,
            )?,
            egg_repository_egg: row
                .try_get::<Option<uuid::Uuid>, _>(
                    compact_str::format_compact!("{prefix}egg_repository_egg_uuid").as_str(),
                )?
                .map(super::egg_repository_egg::EggRepositoryEgg::get_fetchable),
            egg_repository_egg_hash: row.try_get(
                compact_str::format_compact!("{prefix}egg_repository_egg_hash").as_str(),
            )?,
            name: row.try_get(compact_str::format_compact!("{prefix}name").as_str())?,
            description: row
                .try_get(compact_str::format_compact!("{prefix}description").as_str())?,
            author: row.try_get(compact_str::format_compact!("{prefix}author").as_str())?,
            config_files: row
                .try_get::<sqlx::types::Json<_>, _>(
                    compact_str::format_compact!("{prefix}config_files").as_str(),
                )?
                .0,
            config_startup: row
                .try_get::<sqlx::types::Json<_>, _>(
                    compact_str::format_compact!("{prefix}config_startup").as_str(),
                )?
                .0,
            config_stop: row
                .try_get::<sqlx::types::Json<_>, _>(
                    compact_str::format_compact!("{prefix}config_stop").as_str(),
                )?
                .0,
            config_script: row
                .try_get::<sqlx::types::Json<_>, _>(
                    compact_str::format_compact!("{prefix}config_script").as_str(),
                )?
                .0,
            config_crash_detection: row
                .try_get::<sqlx::types::Json<_>, _>(
                    compact_str::format_compact!("{prefix}config_crash_detection").as_str(),
                )?
                .0,
            startup_commands: row
                .try_get::<sqlx::types::Json<_>, _>(
                    compact_str::format_compact!("{prefix}startup_commands").as_str(),
                )?
                .0,
            force_outgoing_ip: row
                .try_get(compact_str::format_compact!("{prefix}force_outgoing_ip").as_str())?,
            separate_port: row
                .try_get(compact_str::format_compact!("{prefix}separate_port").as_str())?,
            features: row.try_get(compact_str::format_compact!("{prefix}features").as_str())?,
            docker_images: row
                .try_get::<sqlx::types::Json<_>, _>(
                    compact_str::format_compact!("{prefix}docker_images").as_str(),
                )?
                .0,
            file_denylist: row
                .try_get(compact_str::format_compact!("{prefix}file_denylist").as_str())?,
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

impl NestEgg {
    /// if any egg is larger than 1 MiB, something went horribly wrong in development
    pub const MAX_EXPORTED_SIZE: usize = 1024 * 1024;

    pub async fn import(
        state: &crate::State,
        nest_uuid: uuid::Uuid,
        egg_repository_egg: Option<&super::egg_repository_egg::EggRepositoryEgg>,
        exported_egg: ExportedNestEgg,
    ) -> Result<Self, crate::database::DatabaseError> {
        let egg = Self::create(
            state,
            CreateNestEggOptions {
                nest_uuid,
                egg_repository_egg_uuid: egg_repository_egg.map(|egg| egg.uuid),
                egg_repository_egg_hash: egg_repository_egg.map(|egg| {
                    egg.hash
                        .clone()
                        .unwrap_or_else(|| egg.exported_egg.content_hash())
                }),
                author: exported_egg.author,
                name: exported_egg.name,
                description: exported_egg.description,
                config_files: exported_egg
                    .config
                    .files
                    .into_iter()
                    .map(|(file, config)| ProcessConfigurationFile {
                        file,
                        create_new: config.create_new,
                        parser: config.parser,
                        replace: config.replace,
                    })
                    .collect(),
                config_startup: exported_egg.config.startup,
                config_stop: exported_egg.config.stop,
                config_script: exported_egg.scripts.installation,
                config_crash_detection: exported_egg.config.crash_detection,
                startup_commands: exported_egg.startup_commands,
                force_outgoing_ip: exported_egg.force_outgoing_ip,
                separate_port: exported_egg.separate_port,
                features: exported_egg.features,
                docker_images: exported_egg.docker_images,
                file_denylist: exported_egg.file_denylist,
            },
        )
        .await?;

        for mut variable in exported_egg.variables {
            if rule_validator::validate_rules(&variable.rules, &()).is_err() {
                continue;
            }

            if variable.description.as_ref().is_some_and(|d| d.is_empty()) {
                variable.description = None;
            }

            if let Err(err) = super::nest_egg_variable::NestEggVariable::create(
                state,
                CreateNestEggVariableOptions {
                    egg_uuid: egg.uuid,
                    name: variable.name,
                    name_translations: variable.name_translations,
                    description: variable.description,
                    description_translations: variable.description_translations,
                    order: variable.order,
                    env_variable: variable.env_variable,
                    default_value: variable.default_value,
                    user_viewable: variable.user_viewable,
                    user_editable: variable.user_editable,
                    secret: variable.secret,
                    rules: variable.rules,
                },
            )
            .await
            {
                tracing::warn!("error while importing nest egg variable: {:?}", err);
            }
        }

        Ok(egg)
    }

    /// `from_repository` records the imported definition's hash so a later repository sync can
    /// tell whether the egg has changed upstream and keeps the egg's local name; a file or url
    /// update leaves the hash unknown and takes the name from the file.
    pub async fn import_update(
        &self,
        database: &crate::database::Database,
        mut exported_egg: ExportedNestEgg,
        from_repository: bool,
    ) -> Result<(), crate::database::DatabaseError> {
        let exported_egg_hash = exported_egg.content_hash();

        let mut transaction = database.write().begin().await?;

        sqlx::query!(
            "UPDATE nest_eggs
            SET
                author = $2, name = $3, description = $4,
                config_files = $5, config_startup = $6, config_stop = $7,
                config_script = $8, startup_commands = $9::json,
                force_outgoing_ip = $10, separate_port = $11, features = $12,
                docker_images = $13::json, file_denylist = $14,
                egg_repository_egg_hash = $15, config_crash_detection = $16
            WHERE nest_eggs.uuid = $1",
            self.uuid,
            &exported_egg.author,
            if from_repository {
                &self.name
            } else {
                &exported_egg.name
            },
            exported_egg.description.as_deref(),
            serde_json::to_value(
                &exported_egg
                    .config
                    .files
                    .into_iter()
                    .map(|(file, config)| ProcessConfigurationFile {
                        file,
                        create_new: config.create_new,
                        parser: config.parser,
                        replace: config.replace,
                    })
                    .collect::<Vec<_>>(),
            )?,
            serde_json::to_value(&exported_egg.config.startup)?,
            serde_json::to_value(&exported_egg.config.stop)?,
            serde_json::to_value(&exported_egg.scripts.installation)?,
            serde_json::to_string(&exported_egg.startup_commands)? as String,
            exported_egg.force_outgoing_ip,
            exported_egg.separate_port,
            &exported_egg
                .features
                .into_iter()
                .map(|f| f.into())
                .collect::<Vec<_>>(),
            serde_json::to_string(&exported_egg.docker_images)? as String,
            &exported_egg
                .file_denylist
                .into_iter()
                .map(|f| f.into())
                .collect::<Vec<_>>(),
            from_repository.then(|| exported_egg_hash.as_str()),
            serde_json::to_value(&exported_egg.config.crash_detection)?,
        )
        .execute(&mut *transaction)
        .await?;

        let unused_variables = sqlx::query!(
            "SELECT nest_egg_variables.uuid
            FROM nest_egg_variables
            WHERE nest_egg_variables.egg_uuid = $1 AND nest_egg_variables.env_variable != ALL($2)",
            self.uuid,
            &exported_egg
                .variables
                .iter()
                .map(|v| v.env_variable.as_str())
                .collect::<Vec<_>>() as &[&str]
        )
        .fetch_all(&mut *transaction)
        .await?;

        for (i, variable) in exported_egg.variables.iter_mut().enumerate() {
            if rule_validator::validate_rules(&variable.rules, &()).is_err() {
                continue;
            }

            if variable.description.as_ref().is_some_and(|d| d.is_empty()) {
                variable.description = None;
            }

            sqlx::query!(
                "INSERT INTO nest_egg_variables (
                    egg_uuid, name, name_translations, description, description_translations, order_, env_variable,
                    default_value, user_viewable, user_editable, secret, rules
                )
                VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
                ON CONFLICT (egg_uuid, env_variable) DO UPDATE SET
                    name = EXCLUDED.name,
                    name_translations = EXCLUDED.name_translations,
                    description = EXCLUDED.description,
                    description_translations = EXCLUDED.description_translations,
                    order_ = EXCLUDED.order_,
                    default_value = EXCLUDED.default_value,
                    user_viewable = EXCLUDED.user_viewable,
                    user_editable = EXCLUDED.user_editable,
                    secret = EXCLUDED.secret,
                    rules = EXCLUDED.rules",
                self.uuid,
                &variable.name,
                serde_json::to_value(&variable.name_translations)?,
                variable.description.as_deref(),
                serde_json::to_value(&variable.description_translations)?,
                if variable.order == 0 {
                    i as i16 + 1
                } else {
                    variable.order
                },
                &variable.env_variable,
                variable.default_value.as_deref(),
                variable.user_viewable,
                variable.user_editable,
                variable.secret,
                &variable
                    .rules
                    .iter()
                    .map(|r| r.as_str())
                    .collect::<Vec<_>>() as &[&str]
            )
            .execute(&mut *transaction)
            .await?;
        }

        let order_base = exported_egg.variables.len() as i16
            + exported_egg
                .variables
                .iter()
                .map(|v| v.order)
                .max()
                .unwrap_or_default();

        sqlx::query!(
            "UPDATE nest_egg_variables
            SET order_ = $1 + array_position($2, nest_egg_variables.uuid)
            WHERE nest_egg_variables.uuid = ANY($2) AND nest_egg_variables.egg_uuid = $3",
            order_base as i32,
            &unused_variables
                .into_iter()
                .map(|v| v.uuid)
                .collect::<Vec<_>>(),
            self.uuid,
        )
        .execute(&mut *transaction)
        .await?;

        transaction.commit().await?;

        Self::invalidate_cached(database, self.uuid).await;

        Ok(())
    }

    pub async fn all(
        database: &crate::database::Database,
    ) -> Result<Vec<Self>, crate::database::DatabaseError> {
        let rows = sqlx::query(sqlx::AssertSqlSafe(format!(
            r#"
            SELECT {}
            FROM nest_eggs
            {joins}
            ORDER BY nest_eggs.created, nest_eggs.uuid
            "#,
            Self::columns_sql(None),
            joins = Self::joins_sql(),
        )))
        .fetch_all(database.read())
        .await?;

        rows.into_iter()
            .map(|row| Self::map(None, &row))
            .try_collect_vec()
    }

    pub async fn all_with_pagination(
        database: &crate::database::Database,
        nest_uuid: Option<uuid::Uuid>,
        page: i64,
        per_page: i64,
        search: Option<&str>,
    ) -> Result<super::Pagination<Self>, crate::database::DatabaseError> {
        super::PaginatedQueryBuilder::new(
            Self::columns_sql(None),
            format!(
                r#"
                FROM nest_eggs
                {joins}
                WHERE ($1::uuid IS NULL OR nest_eggs.nest_uuid = $1) AND {search}
                "#,
                joins = Self::joins_sql(),
                search = super::search_sql(2, &["nest_eggs.name"], &["nest_eggs.uuid"]),
            ),
            "nest_eggs.name, nest_eggs.created",
        )
        .bind(nest_uuid)
        .bind(search)
        .fetch(database, page, per_page)
        .await
    }

    pub async fn by_nest_uuid_with_pagination(
        database: &crate::database::Database,
        nest_uuid: uuid::Uuid,
        page: i64,
        per_page: i64,
        search: Option<&str>,
    ) -> Result<super::Pagination<Self>, crate::database::DatabaseError> {
        super::PaginatedQueryBuilder::new(
            Self::columns_sql(None),
            format!(
                r#"
                FROM nest_eggs
                {joins}
                WHERE nest_eggs.nest_uuid = $1 AND {search}
                "#,
                joins = Self::joins_sql(),
                search = super::search_sql(2, &["nest_eggs.name"], &["nest_eggs.uuid"]),
            ),
            "nest_eggs.created, nest_eggs.uuid",
        )
        .bind(nest_uuid)
        .bind(search)
        .fetch(database, page, per_page)
        .await
    }

    pub async fn by_user_with_pagination(
        database: &crate::database::Database,
        permissions: &super::user::PermissionManager,
        page: i64,
        per_page: i64,
        search: Option<&str>,
    ) -> Result<super::Pagination<Self>, crate::database::DatabaseError> {
        super::PaginatedQueryBuilder::new(
            "*",
            format!(
                r#"
                FROM (
                    SELECT DISTINCT ON (nest_eggs.uuid) {}
                    FROM servers
                    JOIN nest_eggs ON nest_eggs.uuid = servers.egg_uuid
                    {access_joins}
                    {joins}
                    WHERE ({accessible} OR $2)
                        AND {search}
                    ORDER BY nest_eggs.uuid
                ) AS eggs
                "#,
                Self::columns_sql(None),
                joins = Self::joins_sql(),
                access_joins = super::server::Server::ACCESS_JOINS_SQL,
                accessible = super::server::Server::ACCESSIBLE_SQL,
                search = super::search_sql(3, &["nest_eggs.name"], &["nest_eggs.uuid"]),
            ),
            "eggs.created, eggs.uuid",
        )
        .bind(permissions.user_uuid())
        .bind(permissions.has_admin_permission("servers.read").is_ok())
        .bind(search)
        .fetch(database, page, per_page)
        .await
    }

    pub async fn by_nest_uuid_uuid(
        database: &crate::database::Database,
        nest_uuid: uuid::Uuid,
        uuid: uuid::Uuid,
    ) -> Result<Option<Self>, crate::database::DatabaseError> {
        let row = sqlx::query(sqlx::AssertSqlSafe(format!(
            r#"
            SELECT {}
            FROM nest_eggs
            {joins}
            WHERE nest_eggs.nest_uuid = $1 AND nest_eggs.uuid = $2
            "#,
            Self::columns_sql(None),
            joins = Self::joins_sql(),
        )))
        .bind(nest_uuid)
        .bind(uuid)
        .fetch_optional(database.read())
        .await?;

        row.try_map(|row| Self::map(None, &row))
    }

    pub async fn by_nest_uuid_name(
        database: &crate::database::Database,
        nest_uuid: uuid::Uuid,
        name: &str,
    ) -> Result<Option<Self>, crate::database::DatabaseError> {
        let row = sqlx::query(sqlx::AssertSqlSafe(format!(
            r#"
            SELECT {}
            FROM nest_eggs
            {joins}
            WHERE nest_eggs.nest_uuid = $1 AND nest_eggs.name = $2
            "#,
            Self::columns_sql(None),
            joins = Self::joins_sql(),
        )))
        .bind(nest_uuid)
        .bind(name)
        .fetch_optional(database.read())
        .await?;

        row.try_map(|row| Self::map(None, &row))
    }

    pub async fn all_by_nest_uuid(
        database: &crate::database::Database,
        nest_uuid: uuid::Uuid,
    ) -> Result<Vec<Self>, crate::database::DatabaseError> {
        let rows = sqlx::query(sqlx::AssertSqlSafe(format!(
            r#"
            SELECT {}
            FROM nest_eggs
            {joins}
            WHERE nest_eggs.nest_uuid = $1
            "#,
            Self::columns_sql(None),
            joins = Self::joins_sql(),
        )))
        .bind(nest_uuid)
        .fetch_all(database.read())
        .await?;

        rows.into_iter()
            .map(|row| Self::map(None, &row))
            .try_collect_vec()
    }

    pub async fn count_by_nest_uuid(
        database: &crate::database::Database,
        nest_uuid: uuid::Uuid,
    ) -> Result<i64, sqlx::Error> {
        sqlx::query_scalar(
            r#"
            SELECT COUNT(*)
            FROM nest_eggs
            WHERE nest_eggs.nest_uuid = $1
            "#,
        )
        .bind(nest_uuid)
        .fetch_one(database.read())
        .await
    }

    #[inline]
    pub async fn into_exported(
        self,
        database: &crate::database::Database,
    ) -> Result<ExportedNestEgg, crate::database::DatabaseError> {
        Ok(ExportedNestEgg {
            uuid: self.uuid,
            author: self.author,
            name: self.name,
            description: self.description,
            config: ExportedNestEggConfigs {
                files: self
                    .config_files
                    .into_iter()
                    .map(|file| {
                        (
                            file.file,
                            ExportedNestEggConfigsFilesFile {
                                create_new: file.create_new,
                                parser: file.parser,
                                replace: file.replace,
                            },
                        )
                    })
                    .collect(),
                startup: self.config_startup,
                stop: self.config_stop,
                crash_detection: self.config_crash_detection,
            },
            scripts: ExportedNestEggScripts {
                installation: self.config_script,
            },
            startup_commands: self.startup_commands,
            force_outgoing_ip: self.force_outgoing_ip,
            separate_port: self.separate_port,
            features: self.features,
            docker_images: self.docker_images,
            file_denylist: self.file_denylist,
            variables: super::nest_egg_variable::NestEggVariable::all_by_egg_uuid(
                database, self.uuid,
            )
            .await?
            .into_iter()
            .map(|variable| variable.into_exported())
            .collect(),
        })
    }
}

#[async_trait::async_trait]
impl IntoAdminApiObject for NestEgg {
    type AdminApiObject = AdminApiNestEgg;
    type ExtraArgs<'a> = ();

    async fn into_admin_api_object<'a>(
        self,
        state: &crate::State,
        _args: Self::ExtraArgs<'a>,
    ) -> Result<Self::AdminApiObject, crate::database::DatabaseError> {
        let api_object = AdminApiNestEgg::init_hooks(&self, state).await?;

        let api_object = finish_extendible!(
            AdminApiNestEgg {
                uuid: self.uuid,
                egg_repository_egg: match self.egg_repository_egg {
                    Some(egg_repository_egg) => Some(
                        egg_repository_egg
                            .fetch_cached(&state.database)
                            .await?
                            .fetch_admin_ref_api_object(&state.database)
                            .await?,
                    ),
                    None => None,
                },
                egg_repository_egg_hash: self.egg_repository_egg_hash,
                name: self.name,
                description: self.description,
                author: self.author,
                config_files: self.config_files,
                config_startup: self.config_startup,
                config_stop: self.config_stop,
                config_script: self.config_script,
                config_crash_detection: self.config_crash_detection,
                startup_commands: self.startup_commands,
                force_outgoing_ip: self.force_outgoing_ip,
                separate_port: self.separate_port,
                features: self.features,
                docker_images: self.docker_images,
                file_denylist: self.file_denylist,
                created: self.created.and_utc(),
            },
            api_object,
            state
        )?;

        Ok(api_object)
    }
}

#[async_trait::async_trait]
impl IntoApiObject for NestEgg {
    type ApiObject = ApiNestEgg;
    type ExtraArgs<'a> = ();

    async fn into_api_object<'a>(
        self,
        state: &crate::State,
        _args: Self::ExtraArgs<'a>,
    ) -> Result<Self::ApiObject, crate::database::DatabaseError> {
        let api_object = ApiNestEgg::init_hooks(&self, state).await?;

        let api_object = finish_extendible!(
            ApiNestEgg {
                uuid: self.uuid,
                name: self.name,
                description: self.description,
                startup_commands: self.startup_commands,
                separate_port: self.separate_port,
                features: self.features,
                docker_images: self.docker_images,
                created: self.created.and_utc(),
            },
            api_object,
            state
        )?;

        Ok(api_object)
    }
}

#[async_trait::async_trait]
impl ByUuid for NestEgg {
    async fn by_uuid(
        database: &crate::database::Database,
        uuid: uuid::Uuid,
    ) -> Result<Self, crate::database::DatabaseError> {
        let row = sqlx::query(sqlx::AssertSqlSafe(format!(
            r#"
            SELECT {}
            FROM nest_eggs
            {joins}
            WHERE nest_eggs.uuid = $1
            "#,
            Self::columns_sql(None),
            joins = Self::joins_sql(),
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
            FROM nest_eggs
            {joins}
            WHERE nest_eggs.uuid = $1
            "#,
            Self::columns_sql(None),
            joins = Self::joins_sql(),
        )))
        .bind(uuid)
        .fetch_one(&mut **transaction)
        .await?;

        Self::map(None, &row)
    }
}

#[derive(ToSchema, Deserialize, Validate)]
pub struct CreateNestEggOptions {
    #[garde(skip)]
    pub nest_uuid: uuid::Uuid,
    #[garde(skip)]
    pub egg_repository_egg_uuid: Option<uuid::Uuid>,
    #[garde(skip)]
    #[serde(default)]
    pub egg_repository_egg_hash: Option<compact_str::CompactString>,
    #[garde(length(chars, min = 2, max = 255))]
    #[schema(min_length = 2, max_length = 255)]
    pub author: compact_str::CompactString,
    #[garde(length(chars, min = 1, max = 255))]
    #[schema(min_length = 1, max_length = 255)]
    pub name: compact_str::CompactString,
    #[garde(length(chars, min = 1, max = 1024))]
    #[schema(min_length = 1, max_length = 1024)]
    pub description: Option<compact_str::CompactString>,
    #[garde(skip)]
    #[schema(inline)]
    pub config_files: Vec<ProcessConfigurationFile>,
    #[garde(skip)]
    #[schema(inline)]
    pub config_startup: NestEggConfigStartup,
    #[garde(skip)]
    #[schema(inline)]
    pub config_stop: NestEggConfigStop,
    #[garde(skip)]
    #[schema(inline)]
    pub config_script: NestEggConfigScript,
    #[garde(skip)]
    #[schema(inline)]
    #[serde(default)]
    pub config_crash_detection: NestEggConfigCrashDetection,
    #[garde(custom(validate_startup_commands))]
    pub startup_commands: IndexMap<compact_str::CompactString, compact_str::CompactString>,
    #[garde(skip)]
    pub force_outgoing_ip: bool,
    #[garde(skip)]
    pub separate_port: bool,
    #[garde(skip)]
    pub features: Vec<compact_str::CompactString>,
    #[garde(custom(validate_docker_images))]
    pub docker_images: IndexMap<compact_str::CompactString, compact_str::CompactString>,
    #[garde(skip)]
    pub file_denylist: Vec<compact_str::CompactString>,
}

#[async_trait::async_trait]
impl CreatableModel for NestEgg {
    type CreateOptions<'a> = CreateNestEggOptions;
    type CreateResult = Self;

    fn get_create_handlers() -> &'static LazyLock<CreateListenerList<Self>> {
        static CREATE_LISTENERS: LazyLock<CreateListenerList<NestEgg>> =
            LazyLock::new(|| Arc::new(ModelHandlerList::default()));

        &CREATE_LISTENERS
    }

    async fn create_with_transaction(
        state: &crate::State,
        mut options: Self::CreateOptions<'_>,
        transaction: &mut sqlx::Transaction<'_, sqlx::Postgres>,
    ) -> Result<Self, crate::database::DatabaseError> {
        options.validate()?;

        if let Some(egg_repository_egg_uuid) = options.egg_repository_egg_uuid {
            super::egg_repository_egg::EggRepositoryEgg::by_uuid_optional_cached(
                &state.database,
                egg_repository_egg_uuid,
            )
            .await?
            .ok_or(crate::database::InvalidRelationError("egg_repository_egg"))?;
        }

        let mut query_builder = InsertQueryBuilder::new("nest_eggs");

        Self::run_create_handlers(&mut options, &mut query_builder, state, transaction).await?;

        query_builder
            .set("nest_uuid", options.nest_uuid)
            .set("egg_repository_egg_uuid", options.egg_repository_egg_uuid)
            .set("egg_repository_egg_hash", &options.egg_repository_egg_hash)
            .set("author", &options.author)
            .set("name", &options.name)
            .set("description", &options.description)
            .set("config_files", serde_json::to_value(&options.config_files)?)
            .set(
                "config_startup",
                serde_json::to_value(&options.config_startup)?,
            )
            .set("config_stop", serde_json::to_value(&options.config_stop)?)
            .set(
                "config_script",
                serde_json::to_value(&options.config_script)?,
            )
            .set(
                "config_crash_detection",
                serde_json::to_value(&options.config_crash_detection)?,
            )
            .set("startup_commands", OrderedJson(&options.startup_commands))
            .set("force_outgoing_ip", options.force_outgoing_ip)
            .set("separate_port", options.separate_port)
            .set("features", &options.features)
            .set("docker_images", OrderedJson(&options.docker_images))
            .set("file_denylist", &options.file_denylist);

        let row = query_builder
            .returning("uuid")
            .fetch_one(&mut **transaction)
            .await?;
        let mut nest_egg =
            Self::by_uuid_with_transaction(transaction, row.try_get("uuid")?).await?;

        Self::run_after_create_handlers(&mut nest_egg, &options, state, transaction).await?;

        Ok(nest_egg)
    }
}

#[derive(ToSchema, Serialize, Deserialize, Validate, Clone, Default)]
pub struct UpdateNestEggOptions {
    #[garde(skip)]
    #[serde(
        default,
        skip_serializing_if = "Option::is_none",
        with = "::serde_with::rust::double_option"
    )]
    pub egg_repository_egg_uuid: Option<Option<uuid::Uuid>>,
    #[garde(length(chars, min = 2, max = 255))]
    #[schema(min_length = 2, max_length = 255)]
    pub author: Option<compact_str::CompactString>,
    #[garde(length(chars, min = 3, max = 255))]
    #[schema(min_length = 3, max_length = 255)]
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
    #[schema(inline)]
    pub config_files: Option<Vec<ProcessConfigurationFile>>,
    #[garde(skip)]
    #[schema(inline)]
    pub config_startup: Option<NestEggConfigStartup>,
    #[garde(skip)]
    #[schema(inline)]
    pub config_stop: Option<NestEggConfigStop>,
    #[garde(skip)]
    #[schema(inline)]
    pub config_script: Option<NestEggConfigScript>,
    #[garde(skip)]
    #[schema(inline)]
    pub config_crash_detection: Option<NestEggConfigCrashDetection>,
    #[garde(inner(custom(validate_startup_commands)))]
    pub startup_commands: Option<IndexMap<compact_str::CompactString, compact_str::CompactString>>,
    #[garde(skip)]
    pub force_outgoing_ip: Option<bool>,
    #[garde(skip)]
    pub separate_port: Option<bool>,
    #[garde(skip)]
    pub features: Option<Vec<compact_str::CompactString>>,
    #[garde(inner(custom(validate_docker_images)))]
    pub docker_images: Option<IndexMap<compact_str::CompactString, compact_str::CompactString>>,
    #[garde(skip)]
    pub file_denylist: Option<Vec<compact_str::CompactString>>,
}

#[async_trait::async_trait]
impl UpdatableModel for NestEgg {
    type UpdateOptions = UpdateNestEggOptions;

    fn get_update_handlers() -> &'static LazyLock<UpdateHandlerList<Self>> {
        static UPDATE_LISTENERS: LazyLock<UpdateHandlerList<NestEgg>> =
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

        let egg_repository_egg =
            if let Some(egg_repository_egg_uuid) = &options.egg_repository_egg_uuid {
                match egg_repository_egg_uuid {
                    Some(uuid) => {
                        super::egg_repository_egg::EggRepositoryEgg::by_uuid_optional_cached(
                            &state.database,
                            *uuid,
                        )
                        .await?
                        .ok_or(crate::database::InvalidRelationError("egg_repository_egg"))?;
                        Some(Some(
                            super::egg_repository_egg::EggRepositoryEgg::get_fetchable(*uuid),
                        ))
                    }
                    None => Some(None),
                }
            } else {
                None
            };

        let mut query_builder = UpdateQueryBuilder::new("nest_eggs");

        self.run_update_handlers(&mut options, &mut query_builder, state, transaction)
            .await?;

        query_builder
            .set(
                "egg_repository_egg_uuid",
                options.egg_repository_egg_uuid.as_ref().map(|o| o.as_ref()),
            )
            .set(
                "egg_repository_egg_hash",
                options
                    .egg_repository_egg_uuid
                    .as_ref()
                    .map(|_| None::<&str>),
            )
            .set("author", options.author.as_ref())
            .set("name", options.name.as_ref())
            .set(
                "description",
                options.description.as_ref().map(|d| d.as_ref()),
            )
            .set(
                "config_files",
                options
                    .config_files
                    .as_ref()
                    .map(serde_json::to_value)
                    .transpose()?,
            )
            .set(
                "config_startup",
                options
                    .config_startup
                    .as_ref()
                    .map(serde_json::to_value)
                    .transpose()?,
            )
            .set(
                "config_stop",
                options
                    .config_stop
                    .as_ref()
                    .map(serde_json::to_value)
                    .transpose()?,
            )
            .set(
                "config_script",
                options
                    .config_script
                    .as_ref()
                    .map(serde_json::to_value)
                    .transpose()?,
            )
            .set(
                "config_crash_detection",
                options
                    .config_crash_detection
                    .as_ref()
                    .map(serde_json::to_value)
                    .transpose()?,
            )
            .set(
                "startup_commands",
                options.startup_commands.as_ref().map(OrderedJson),
            )
            .set("force_outgoing_ip", options.force_outgoing_ip)
            .set("separate_port", options.separate_port)
            .set("features", options.features.as_ref())
            .set(
                "docker_images",
                options.docker_images.as_ref().map(OrderedJson),
            )
            .set("file_denylist", options.file_denylist.as_ref())
            .where_eq("uuid", self.uuid);

        query_builder.execute(&mut **transaction).await?;

        if let Some(egg_repository_egg) = egg_repository_egg {
            self.egg_repository_egg = egg_repository_egg;
            self.egg_repository_egg_hash = None;
        }
        if let Some(author) = options.author {
            self.author = author;
        }
        if let Some(name) = options.name {
            self.name = name;
        }
        if let Some(description) = options.description {
            self.description = description;
        }
        if let Some(config_files) = options.config_files {
            self.config_files = config_files;
        }
        if let Some(config_startup) = options.config_startup {
            self.config_startup = config_startup;
        }
        if let Some(config_stop) = options.config_stop {
            self.config_stop = config_stop;
        }
        if let Some(config_script) = options.config_script {
            self.config_script = config_script;
        }
        if let Some(config_crash_detection) = options.config_crash_detection {
            self.config_crash_detection = config_crash_detection;
        }
        if let Some(startup_commands) = options.startup_commands {
            self.startup_commands = startup_commands;
        }
        if let Some(force_outgoing_ip) = options.force_outgoing_ip {
            self.force_outgoing_ip = force_outgoing_ip;
        }
        if let Some(separate_port) = options.separate_port {
            self.separate_port = separate_port;
        }
        if let Some(features) = options.features {
            self.features = features;
        }
        if let Some(docker_images) = options.docker_images {
            self.docker_images = docker_images;
        }
        if let Some(file_denylist) = options.file_denylist {
            self.file_denylist = file_denylist;
        }

        self.run_after_update_handlers(state, transaction).await?;

        Ok(())
    }
}

#[async_trait::async_trait]
impl DeletableModel for NestEgg {
    type DeleteOptions = ();

    fn get_delete_handlers() -> &'static LazyLock<DeleteHandlerList<Self>> {
        static DELETE_LISTENERS: LazyLock<DeleteHandlerList<NestEgg>> =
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
            DELETE FROM nest_eggs
            WHERE nest_eggs.uuid = $1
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
pub struct DuplicateNestEggOptions {
    #[garde(skip)]
    pub nest_uuid: uuid::Uuid,
    #[garde(length(chars, min = 1, max = 255))]
    pub name: compact_str::CompactString,
}

#[async_trait::async_trait]
impl DuplicableModel for NestEgg {
    type DuplicateOptions<'a> = DuplicateNestEggOptions;
    type DuplicateResult = Self;

    fn get_duplicate_handlers() -> &'static LazyLock<DuplicateHandlerList<Self>> {
        static DUPLICATE_LISTENERS: LazyLock<DuplicateHandlerList<NestEgg>> =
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

        let mut query_builder = InsertQueryBuilder::new("nest_eggs");

        query_builder
            .set("nest_uuid", options.nest_uuid)
            .set("egg_repository_egg_uuid", None::<uuid::Uuid>)
            .set("author", &self.author)
            .set("name", &options.name)
            .set("description", &self.description)
            .set("config_files", serde_json::to_value(&self.config_files)?)
            .set(
                "config_startup",
                serde_json::to_value(&self.config_startup)?,
            )
            .set("config_stop", serde_json::to_value(&self.config_stop)?)
            .set("config_script", serde_json::to_value(&self.config_script)?)
            .set(
                "config_crash_detection",
                serde_json::to_value(&self.config_crash_detection)?,
            )
            .set("startup_commands", OrderedJson(&self.startup_commands))
            .set("force_outgoing_ip", self.force_outgoing_ip)
            .set("separate_port", self.separate_port)
            .set("features", &self.features)
            .set("docker_images", OrderedJson(&self.docker_images))
            .set("file_denylist", &self.file_denylist);

        let row = query_builder
            .returning("uuid")
            .fetch_one(&mut **transaction)
            .await?;
        let mut nest_egg =
            Self::by_uuid_with_transaction(transaction, row.try_get("uuid")?).await?;

        sqlx::query!(
            "INSERT INTO nest_egg_variables (
                egg_uuid, name, name_translations, description, description_translations,
                order_, env_variable, default_value, user_viewable, user_editable, secret, rules
            )
            SELECT
                $1, nest_egg_variables.name, nest_egg_variables.name_translations,
                nest_egg_variables.description, nest_egg_variables.description_translations,
                nest_egg_variables.order_, nest_egg_variables.env_variable,
                nest_egg_variables.default_value, nest_egg_variables.user_viewable,
                nest_egg_variables.user_editable, nest_egg_variables.secret, nest_egg_variables.rules
            FROM nest_egg_variables
            WHERE nest_egg_variables.egg_uuid = $2",
            nest_egg.uuid,
            self.uuid,
        )
        .execute(&mut **transaction)
        .await?;

        sqlx::query!(
            "INSERT INTO nest_egg_mounts (egg_uuid, mount_uuid)
            SELECT $1, nest_egg_mounts.mount_uuid
            FROM nest_egg_mounts
            WHERE nest_egg_mounts.egg_uuid = $2",
            nest_egg.uuid,
            self.uuid,
        )
        .execute(&mut **transaction)
        .await?;

        sqlx::query(
            "INSERT INTO nest_egg_devices (egg_uuid, device_uuid)
            SELECT $1, nest_egg_devices.device_uuid
            FROM nest_egg_devices
            WHERE nest_egg_devices.egg_uuid = $2",
        )
        .bind(nest_egg.uuid)
        .bind(self.uuid)
        .execute(&mut **transaction)
        .await?;

        self.run_after_duplicate_handlers(&mut nest_egg, &options, state, transaction)
            .await?;

        Ok(nest_egg)
    }
}

#[schema_extension_derive::extendible]
#[init_args(NestEgg, crate::State)]
#[hook_args(crate::State)]
#[derive(ToSchema, Serialize)]
#[schema(title = "AdminNestEgg")]
pub struct AdminApiNestEgg {
    pub uuid: uuid::Uuid,
    pub egg_repository_egg: Option<super::egg_repository_egg::AdminApiEggEggRepositoryEggRef>,
    pub egg_repository_egg_hash: Option<compact_str::CompactString>,

    pub name: compact_str::CompactString,
    pub description: Option<compact_str::CompactString>,
    pub author: compact_str::CompactString,

    #[schema(inline)]
    pub config_files: Vec<ProcessConfigurationFile>,
    #[schema(inline)]
    pub config_startup: NestEggConfigStartup,
    #[schema(inline)]
    pub config_stop: NestEggConfigStop,
    #[schema(inline)]
    pub config_script: NestEggConfigScript,
    #[schema(inline)]
    pub config_crash_detection: NestEggConfigCrashDetection,

    pub startup_commands: IndexMap<compact_str::CompactString, compact_str::CompactString>,
    pub force_outgoing_ip: bool,
    pub separate_port: bool,

    pub features: Vec<compact_str::CompactString>,
    pub docker_images: IndexMap<compact_str::CompactString, compact_str::CompactString>,
    pub file_denylist: Vec<compact_str::CompactString>,

    pub created: chrono::DateTime<chrono::Utc>,
}

#[derive(ToSchema, Serialize)]
#[schema(title = "AdminNestEggRef")]
pub struct AdminApiNestEggRef {
    pub uuid: uuid::Uuid,
    pub name: compact_str::CompactString,
}

impl IntoAdminApiRefObject for NestEgg {
    type AdminApiRefObject = AdminApiNestEggRef;

    #[inline]
    fn into_admin_ref_api_object(self) -> Self::AdminApiRefObject {
        AdminApiNestEggRef {
            uuid: self.uuid,
            name: self.name,
        }
    }
}

#[schema_extension_derive::extendible]
#[init_args(NestEgg, crate::State)]
#[hook_args(crate::State)]
#[derive(ToSchema, Serialize)]
#[schema(title = "NestEgg")]
pub struct ApiNestEgg {
    pub uuid: uuid::Uuid,

    pub name: compact_str::CompactString,
    pub description: Option<compact_str::CompactString>,

    pub startup_commands: IndexMap<compact_str::CompactString, compact_str::CompactString>,
    pub separate_port: bool,

    pub features: Vec<compact_str::CompactString>,
    pub docker_images: IndexMap<compact_str::CompactString, compact_str::CompactString>,

    pub created: chrono::DateTime<chrono::Utc>,
}
