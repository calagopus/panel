use crate::{
    models::{
        InsertQueryBuilder,
        user::{AuthMethod, GetAuthMethod, User},
    },
    prelude::*,
};
use axum_extra::extract::cookie::{Cookie, SameSite};
use compact_str::ToCompactString;
use garde::Validate;
use rand::{RngExt, distr::SampleString};
use serde::{Deserialize, Serialize};
use sha2::Digest;
use sqlx::{Row, postgres::PgRow, prelude::Type};
use std::{
    borrow::Cow,
    collections::BTreeMap,
    sync::{Arc, LazyLock},
};
use utoipa::ToSchema;

#[derive(
    Debug, ToSchema, Serialize, Deserialize, Type, PartialEq, Eq, PartialOrd, Ord, Clone, Copy,
)]
#[serde(rename_all = "snake_case")]
#[sqlx(
    type_name = "user_session_reauthentication_level",
    rename_all = "SCREAMING_SNAKE_CASE"
)]
pub enum UserSessionReauthenticationLevel {
    /// Any single factor the user can prove.
    Any,
    /// Every factor the user has enrolled, or a security key, which is multi-factor on its own.
    Full,
}

/// What a single request (or sign-in) proved.
#[derive(Default)]
pub struct ReauthenticationProof {
    pub password: bool,
    pub two_factor: bool,
    pub recovery_code: bool,
    pub security_key: bool,
    pub oauth: bool,
}

pub struct ReauthenticationFactors {
    pub password: bool,
    pub two_factor: Vec<crate::settings::app::TwoFactorMethod>,
    pub security_key: bool,
}

impl ReauthenticationFactors {
    pub fn new(user: &User, settings: &crate::settings::AppSettings) -> Self {
        Self {
            password: user.has_password && user.can_login_with_password(settings),
            two_factor: user.checkpoint_two_factor_methods(settings),
            security_key: user.has_two_factor_method(
                crate::settings::app::TwoFactorMethod::SecurityKey,
                settings,
            ),
        }
    }

    /// The provider round trip proves nothing the panel can verify itself, so it is only offered
    /// to users who have no other factor.
    pub fn oauth(&self) -> bool {
        !self.password && self.two_factor.is_empty() && !self.security_key
    }

    pub fn level(&self, proof: &ReauthenticationProof) -> Option<UserSessionReauthenticationLevel> {
        if proof.security_key {
            return Some(UserSessionReauthenticationLevel::Full);
        }

        if proof.oauth {
            return self
                .oauth()
                .then_some(UserSessionReauthenticationLevel::Full);
        }

        if !proof.password && !proof.two_factor {
            return None;
        }

        let password_met = !self.password || proof.password;
        let second_factor_met = if self.two_factor.is_empty() && !self.security_key {
            true
        } else {
            proof.two_factor || (proof.recovery_code && proof.password)
        };

        if password_met && second_factor_met {
            Some(UserSessionReauthenticationLevel::Full)
        } else {
            Some(UserSessionReauthenticationLevel::Any)
        }
    }
}

#[derive(Serialize, Deserialize, Clone)]
pub struct UserSession {
    pub uuid: uuid::Uuid,
    pub user_uuid: uuid::Uuid,

    pub ip: sqlx::types::ipnetwork::IpNetwork,
    pub user_agent: compact_str::CompactString,

    pub last_used: chrono::NaiveDateTime,
    pub created: chrono::NaiveDateTime,

    extension_data: super::ModelExtensionData,
}

impl BaseModel for UserSession {
    const NAME: &'static str = "user_session";
    const TABLE: &'static str = "user_sessions";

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
                "user_sessions.uuid",
                compact_str::format_compact!("{prefix}uuid"),
            ),
            (
                "user_sessions.user_uuid",
                compact_str::format_compact!("{prefix}user_uuid"),
            ),
            (
                "user_sessions.ip",
                compact_str::format_compact!("{prefix}ip"),
            ),
            (
                "user_sessions.user_agent",
                compact_str::format_compact!("{prefix}user_agent"),
            ),
            (
                "user_sessions.last_used",
                compact_str::format_compact!("{prefix}last_used"),
            ),
            (
                "user_sessions.created",
                compact_str::format_compact!("{prefix}created"),
            ),
        ])
    }

    #[inline]
    fn map(prefix: Option<&str>, row: &PgRow) -> Result<Self, crate::database::DatabaseError> {
        let prefix = prefix.unwrap_or_default();

        Ok(Self {
            uuid: row.try_get(compact_str::format_compact!("{prefix}uuid").as_str())?,
            user_uuid: row.try_get(compact_str::format_compact!("{prefix}user_uuid").as_str())?,
            ip: row.try_get(compact_str::format_compact!("{prefix}ip").as_str())?,
            user_agent: row.try_get(compact_str::format_compact!("{prefix}user_agent").as_str())?,
            last_used: row.try_get(compact_str::format_compact!("{prefix}last_used").as_str())?,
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
impl ByUuid for UserSession {
    async fn by_uuid(
        database: &crate::database::Database,
        uuid: uuid::Uuid,
    ) -> Result<Self, crate::database::DatabaseError> {
        let row = sqlx::query(sqlx::AssertSqlSafe(format!(
            r#"
            SELECT {}
            FROM user_sessions
            WHERE user_sessions.uuid = $1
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
            FROM user_sessions
            WHERE user_sessions.uuid = $1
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
impl ResolvableModel for UserSession {
    type Fingerprint = ();

    fn uuid(&self) -> uuid::Uuid {
        self.uuid
    }

    fn fingerprint(&self) -> Self::Fingerprint {}

    async fn resolve(
        database: &crate::database::Database,
        identifier: &str,
    ) -> Result<Option<Self>, anyhow::Error> {
        let Some((key_id, key)) = identifier.split_once(':') else {
            return Ok(None);
        };

        let digest = crate::crypt::token_digest(key);

        let row = sqlx::query(sqlx::AssertSqlSafe(format!(
            r#"
            SELECT {}
            FROM user_sessions
            WHERE user_sessions.key_id = $1 AND user_sessions.key = $2
            "#,
            Self::columns_sql(None)
        )))
        .bind(key_id)
        .bind(&digest)
        .fetch_optional(database.read())
        .await?;

        if let Some(row) = row {
            return Ok(Some(Self::map(None, &row)?));
        }

        let Some(row) = sqlx::query(sqlx::AssertSqlSafe(format!(
            r#"
            WITH user_sessions AS MATERIALIZED (
                SELECT * FROM user_sessions WHERE key_id = $1
            )
            SELECT {}, user_sessions.key AS key_hash
            FROM user_sessions
            WHERE user_sessions.key = crypt($2, user_sessions.key)
            "#,
            Self::columns_sql(None)
        )))
        .bind(key_id)
        .bind(key)
        .fetch_optional(database.read())
        .await?
        else {
            return Ok(None);
        };

        sqlx::query(
            r#"
            UPDATE user_sessions
            SET key = $2
            WHERE user_sessions.uuid = $1 AND user_sessions.key = $3
            "#,
        )
        .bind(row.try_get::<uuid::Uuid, _>("uuid")?)
        .bind(&digest)
        .bind(row.try_get::<String, _>("key_hash")?)
        .execute(database.write())
        .await?;

        Ok(Some(Self::map(None, &row)?))
    }
}

impl UserSession {
    /// The total len of the session cookie,
    ///
    /// key_id (16) + separator (1) + key (64)
    pub const COOKIE_LEN: usize = 16 + 1 + 64;

    pub async fn by_user_uuid_uuid(
        database: &crate::database::Database,
        user_uuid: uuid::Uuid,
        uuid: uuid::Uuid,
    ) -> Result<Option<Self>, crate::database::DatabaseError> {
        let row = sqlx::query(sqlx::AssertSqlSafe(format!(
            r#"
            SELECT {}
            FROM user_sessions
            WHERE user_sessions.user_uuid = $1 AND user_sessions.uuid = $2
            "#,
            Self::columns_sql(None)
        )))
        .bind(user_uuid)
        .bind(uuid)
        .fetch_optional(database.read())
        .await?;

        row.try_map(|row| Self::map(None, &row))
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
                FROM user_sessions
                WHERE user_sessions.user_uuid = $1 AND {search}
                "#,
                search =
                    super::search_sql(2, &["user_sessions.user_agent"], &["user_sessions.uuid"]),
            ),
            "user_sessions.created DESC, user_sessions.uuid",
        )
        .bind(user_uuid)
        .bind(search)
        .fetch(database, page, per_page)
        .await
    }

    pub async fn delete_by_user_uuid_except(
        database: &crate::database::Database,
        user_uuid: uuid::Uuid,
        except: Option<uuid::Uuid>,
    ) -> Result<u64, sqlx::Error> {
        let rows = sqlx::query(
            r#"
            DELETE FROM user_sessions
            WHERE user_sessions.user_uuid = $1 AND ($2 IS NULL OR user_sessions.uuid != $2)
            RETURNING user_sessions.uuid
            "#,
        )
        .bind(user_uuid)
        .bind(except)
        .fetch_all(database.write())
        .await?;

        let uuids = rows
            .iter()
            .map(|row| row.try_get("uuid"))
            .collect::<Result<Vec<_>, _>>()?;
        Self::invalidate_cached_many(database, uuids).await;

        Ok(rows.len() as u64)
    }

    pub async fn delete_unused(
        database: &crate::database::Database,
        duration_seconds: i64,
    ) -> Result<u64, sqlx::Error> {
        Ok(sqlx::query(
            r#"
            DELETE FROM user_sessions
            WHERE user_sessions.last_used < $1
            "#,
        )
        .bind(chrono::Utc::now().naive_utc() - chrono::Duration::seconds(duration_seconds))
        .execute(database.write())
        .await?
        .rows_affected())
    }

    /// Never lowers a level that is still within the window, so proving a single factor cannot
    /// trade a full reauthentication for a fresh but weaker one.
    pub async fn reauthenticate(
        database: &crate::database::Database,
        uuid: uuid::Uuid,
        level: UserSessionReauthenticationLevel,
        window_seconds: u64,
    ) -> Result<(), crate::database::DatabaseError> {
        sqlx::query(
            r#"
            UPDATE user_sessions
            SET reauthenticated = NOW(), reauthentication_level = $2
            WHERE user_sessions.uuid = $1 AND NOT COALESCE(
                user_sessions.reauthentication_level > $2
                AND user_sessions.reauthenticated > NOW() - make_interval(secs => $3),
                false
            )
            "#,
        )
        .bind(uuid)
        .bind(level)
        .bind(window_seconds as f64)
        .execute(database.write())
        .await?;

        Ok(())
    }

    /// The current reauthentication level and when it lapses, if the session has one.
    pub async fn reauthentication(
        database: &crate::database::Database,
        uuid: uuid::Uuid,
        window_seconds: u64,
    ) -> Result<
        Option<(UserSessionReauthenticationLevel, chrono::NaiveDateTime)>,
        crate::database::DatabaseError,
    > {
        let row: Option<(
            Option<UserSessionReauthenticationLevel>,
            Option<chrono::NaiveDateTime>,
        )> = sqlx::query_as(
            r#"
            SELECT user_sessions.reauthentication_level,
                user_sessions.reauthenticated + make_interval(secs => $2)
            FROM user_sessions
            WHERE user_sessions.uuid = $1
                AND user_sessions.reauthenticated > NOW() - make_interval(secs => $2)
            "#,
        )
        .bind(uuid)
        .bind(window_seconds as f64)
        .fetch_optional(database.write())
        .await?;

        Ok(match row {
            Some((Some(level), Some(expires))) => Some((level, expires)),
            _ => None,
        })
    }

    pub async fn reauthentication_level(
        database: &crate::database::Database,
        uuid: uuid::Uuid,
        window_seconds: u64,
    ) -> Result<Option<UserSessionReauthenticationLevel>, crate::database::DatabaseError> {
        Ok(Self::reauthentication(database, uuid, window_seconds)
            .await?
            .map(|(level, _)| level))
    }

    /// Drops the session's reauthentication early. Returns whether it had one.
    pub async fn end_reauthentication(
        database: &crate::database::Database,
        uuid: uuid::Uuid,
    ) -> Result<bool, crate::database::DatabaseError> {
        let result = sqlx::query(
            r#"
            UPDATE user_sessions
            SET reauthenticated = NULL, reauthentication_level = NULL
            WHERE user_sessions.uuid = $1 AND user_sessions.reauthenticated IS NOT NULL
            "#,
        )
        .bind(uuid)
        .execute(database.write())
        .await?;

        Ok(result.rows_affected() == 1)
    }

    /// Atomically uses up a reauthentication of at least `level`, so it authorizes one action.
    pub async fn consume_reauthentication(
        database: &crate::database::Database,
        uuid: uuid::Uuid,
        level: UserSessionReauthenticationLevel,
        window_seconds: u64,
    ) -> Result<bool, crate::database::DatabaseError> {
        let mut transaction = database.write().begin().await?;
        let consumed = Self::consume_reauthentication_with_transaction(
            &mut transaction,
            uuid,
            level,
            window_seconds,
        )
        .await?;
        transaction.commit().await?;

        Ok(consumed)
    }

    pub async fn consume_reauthentication_with_transaction(
        transaction: &mut sqlx::Transaction<'_, sqlx::Postgres>,
        uuid: uuid::Uuid,
        level: UserSessionReauthenticationLevel,
        window_seconds: u64,
    ) -> Result<bool, crate::database::DatabaseError> {
        let result = sqlx::query(
            r#"
            UPDATE user_sessions
            SET reauthenticated = NULL, reauthentication_level = NULL
            WHERE user_sessions.uuid = $1
                AND user_sessions.reauthentication_level >= $2
                AND user_sessions.reauthenticated > NOW() - make_interval(secs => $3)
            "#,
        )
        .bind(uuid)
        .bind(level)
        .bind(window_seconds as f64)
        .execute(&mut **transaction)
        .await?;

        Ok(result.rows_affected() == 1)
    }

    pub async fn update_last_used(
        &self,
        database: &Arc<crate::database::Database>,
        ip: impl Into<sqlx::types::ipnetwork::IpNetwork>,
        user_agent: &str,
    ) {
        let uuid = self.uuid;
        let now = chrono::Utc::now().naive_utc();
        let user_agent = crate::utils::slice_up_to(user_agent, 255).to_string();
        let ip = ip.into();

        database
            .batch_action("update_user_session", uuid, {
                let database = database.clone();

                async move {
                    sqlx::query!(
                        "UPDATE user_sessions
                        SET ip = $2, user_agent = $3, last_used = $4
                        WHERE user_sessions.uuid = $1",
                        uuid,
                        ip,
                        user_agent,
                        now
                    )
                    .execute(database.write())
                    .await?;

                    Ok(())
                }
            })
            .await;
    }

    /// Sends the notification for an already-created session. This is separate from session
    /// persistence so callers with an outer transaction can notify only after it commits.
    pub async fn send_created_email(
        state: &crate::State,
        user: &User,
        ip: sqlx::types::ipnetwork::IpNetwork,
        user_agent: &str,
    ) -> Result<(), crate::database::DatabaseError> {
        let settings = state.settings.get().await?;

        state
            .mail
            .send_template(
                state,
                "session_created",
                user,
                minijinja::context! {
                    user => minijinja::value::Serde(user),
                    ip => minijinja::value::Serde(ip.ip().to_compact_string()),
                    user_agent => minijinja::value::Serde(user_agent),
                    sessions_link => format!("{}/account/sessions", settings.app.url),
                },
            )
            .await;

        Ok(())
    }

    pub async fn get_cookie<'a>(
        state: &crate::State,
        request_host: Option<&str>,
        key: impl Into<Cow<'a, str>>,
    ) -> Result<Cookie<'a>, anyhow::Error> {
        let settings = state.settings.get().await?;

        Ok(Cookie::build((settings.app.session_cookie.clone(), key))
            .http_only(true)
            .same_site(SameSite::Lax)
            .secure(
                settings
                    .app
                    .url_for_host(request_host)
                    .starts_with("https://"),
            )
            .path("/")
            .expires(
                time::OffsetDateTime::now_utc()
                    + time::Duration::seconds(settings.app.session_duration_seconds as i64),
            )
            .build())
    }
}

#[async_trait::async_trait]
impl IntoApiObject for UserSession {
    type ApiObject = ApiUserSession;
    type ExtraArgs<'a> = &'a GetAuthMethod;

    async fn into_api_object<'a>(
        self,
        state: &crate::State,
        auth: Self::ExtraArgs<'a>,
    ) -> Result<Self::ApiObject, crate::database::DatabaseError> {
        let api_object = ApiUserSession::init_hooks(&self, state).await?;

        let api_object = finish_extendible!(
            ApiUserSession {
                uuid: self.uuid,
                ip: self.ip.ip().to_compact_string(),
                user_agent: self.user_agent,
                is_using: match &***auth {
                    AuthMethod::Session(session) => session.uuid == self.uuid,
                    _ => false,
                },
                last_used: self.last_used.and_utc(),
                created: self.created.and_utc(),
            },
            api_object,
            state
        )?;

        Ok(api_object)
    }
}

#[derive(ToSchema, Deserialize, Validate)]
pub struct CreateUserSessionOptions {
    #[garde(skip)]
    pub user_uuid: uuid::Uuid,
    #[garde(skip)]
    #[schema(value_type = String)]
    pub ip: sqlx::types::ipnetwork::IpNetwork,
    #[garde(length(chars, min = 1, max = 1024))]
    #[schema(min_length = 1, max_length = 1024)]
    pub user_agent: compact_str::CompactString,
    #[garde(skip)]
    pub reauthentication_level: Option<UserSessionReauthenticationLevel>,
    /// Whether to send the session-created notification. Callers using an outer transaction
    /// should disable this and send the notification only after that transaction commits.
    #[garde(skip)]
    pub send_email: bool,
}

#[async_trait::async_trait]
impl CreatableModel for UserSession {
    type CreateOptions<'a> = CreateUserSessionOptions;
    type CreateResult = String;

    fn get_create_handlers() -> &'static LazyLock<CreateListenerList<Self>> {
        static CREATE_LISTENERS: LazyLock<CreateListenerList<UserSession>> =
            LazyLock::new(|| Arc::new(ModelHandlerList::default()));

        &CREATE_LISTENERS
    }

    async fn create_with_transaction(
        state: &crate::State,
        mut options: Self::CreateOptions<'_>,
        transaction: &mut sqlx::Transaction<'_, sqlx::Postgres>,
    ) -> Result<Self::CreateResult, crate::database::DatabaseError> {
        options.validate()?;

        let mut query_builder = InsertQueryBuilder::new("user_sessions");

        Self::run_create_handlers(&mut options, &mut query_builder, state, transaction).await?;

        let key_id = rand::distr::Alphanumeric.sample_string(&mut rand::rng(), 16);

        let mut hash = sha2::Sha256::new();
        hash.update(chrono::Utc::now().timestamp().to_le_bytes());
        hash.update(options.user_uuid.to_bytes_le());
        hash.update(rand::rng().random::<[u8; 32]>());
        let hash = hex::encode(hash.finalize());

        query_builder
            .set("user_uuid", options.user_uuid)
            .set("key_id", key_id.clone())
            .set("key", crate::crypt::token_digest(&hash))
            .set("ip", options.ip)
            .set("user_agent", &options.user_agent);

        if let Some(reauthentication_level) = options.reauthentication_level {
            query_builder
                .set("reauthenticated", chrono::Utc::now().naive_utc())
                .set("reauthentication_level", reauthentication_level);
        }

        query_builder.execute(&mut **transaction).await?;

        let mut result = format!("{key_id}:{hash}");

        Self::run_after_create_handlers(&mut result, &options, state, transaction).await?;

        if options.send_email {
            match User::by_uuid_with_transaction(transaction, options.user_uuid).await {
                Ok(user) => {
                    Self::send_created_email(state, &user, options.ip, &options.user_agent).await?;
                }
                Err(err) => {
                    tracing::warn!(
                        user = %options.user_uuid,
                        "failed to fetch user for session created email: {:#?}",
                        err
                    );
                }
            }
        }

        Ok(result)
    }
}

#[async_trait::async_trait]
impl DeletableModel for UserSession {
    type DeleteOptions = ();

    fn get_delete_handlers() -> &'static LazyLock<DeleteHandlerList<Self>> {
        static DELETE_LISTENERS: LazyLock<DeleteHandlerList<UserSession>> =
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
            DELETE FROM user_sessions
            WHERE user_sessions.uuid = $1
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
#[init_args(UserSession, crate::State)]
#[hook_args(crate::State)]
#[derive(ToSchema, Serialize, Deserialize)]
#[schema(title = "UserSession")]
pub struct ApiUserSession {
    pub uuid: uuid::Uuid,

    pub ip: compact_str::CompactString,
    pub user_agent: compact_str::CompactString,

    pub is_using: bool,

    pub last_used: chrono::DateTime<chrono::Utc>,
    pub created: chrono::DateTime<chrono::Utc>,
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::settings::app::TwoFactorMethod;

    const ANY: Option<UserSessionReauthenticationLevel> =
        Some(UserSessionReauthenticationLevel::Any);
    const FULL: Option<UserSessionReauthenticationLevel> =
        Some(UserSessionReauthenticationLevel::Full);

    fn factors(
        password: bool,
        two_factor: &[TwoFactorMethod],
        security_key: bool,
    ) -> ReauthenticationFactors {
        ReauthenticationFactors {
            password,
            two_factor: two_factor.to_vec(),
            security_key,
        }
    }

    // ReauthenticationFactors::oauth
    #[test]
    fn oauth_is_only_offered_without_any_other_factor() {
        assert!(factors(false, &[], false).oauth());
        assert!(!factors(true, &[], false).oauth());
        assert!(!factors(false, &[TwoFactorMethod::Totp], false).oauth());
        assert!(!factors(false, &[TwoFactorMethod::Email], false).oauth());
        assert!(!factors(false, &[], true).oauth());
    }

    // ReauthenticationFactors::level
    #[test]
    fn a_security_key_is_always_full() {
        let proof = ReauthenticationProof {
            security_key: true,
            ..Default::default()
        };

        assert_eq!(factors(false, &[], true).level(&proof), FULL);
        assert_eq!(factors(true, &[], true).level(&proof), FULL);
        assert_eq!(
            factors(true, &[TwoFactorMethod::Totp], true).level(&proof),
            FULL
        );
    }

    #[test]
    fn oauth_is_full_only_without_any_other_factor() {
        let proof = ReauthenticationProof {
            oauth: true,
            ..Default::default()
        };

        assert_eq!(factors(false, &[], false).level(&proof), FULL);
        assert_eq!(factors(true, &[], false).level(&proof), None);
        assert_eq!(
            factors(false, &[TwoFactorMethod::Totp], false).level(&proof),
            None
        );
        assert_eq!(factors(false, &[], true).level(&proof), None);
    }

    #[test]
    fn nothing_proven_is_no_level() {
        let proof = ReauthenticationProof::default();

        assert_eq!(factors(true, &[], false).level(&proof), None);
        assert_eq!(
            factors(true, &[TwoFactorMethod::Totp], false).level(&proof),
            None
        );
    }

    #[test]
    fn a_recovery_code_alone_is_no_level() {
        let proof = ReauthenticationProof {
            recovery_code: true,
            ..Default::default()
        };

        assert_eq!(
            factors(true, &[TwoFactorMethod::Totp], false).level(&proof),
            None
        );
    }

    #[test]
    fn a_password_is_full_for_a_password_only_user() {
        let proof = ReauthenticationProof {
            password: true,
            ..Default::default()
        };

        assert_eq!(factors(true, &[], false).level(&proof), FULL);
    }

    #[test]
    fn a_single_factor_is_any_when_two_are_enrolled() {
        let factors = factors(true, &[TwoFactorMethod::Totp], false);

        assert_eq!(
            factors.level(&ReauthenticationProof {
                password: true,
                ..Default::default()
            }),
            ANY
        );
        assert_eq!(
            factors.level(&ReauthenticationProof {
                two_factor: true,
                ..Default::default()
            }),
            ANY
        );
    }

    #[test]
    fn a_password_and_second_factor_are_full() {
        let factors = factors(true, &[TwoFactorMethod::Totp], false);

        assert_eq!(
            factors.level(&ReauthenticationProof {
                password: true,
                two_factor: true,
                ..Default::default()
            }),
            FULL
        );
        assert_eq!(
            factors.level(&ReauthenticationProof {
                password: true,
                recovery_code: true,
                ..Default::default()
            }),
            FULL
        );
    }

    #[test]
    fn a_password_is_any_for_a_security_key_holder() {
        let proof = ReauthenticationProof {
            password: true,
            ..Default::default()
        };

        assert_eq!(factors(true, &[], true).level(&proof), ANY);
    }

    #[test]
    fn a_code_is_full_without_a_password() {
        let proof = ReauthenticationProof {
            two_factor: true,
            ..Default::default()
        };

        assert_eq!(
            factors(false, &[TwoFactorMethod::Totp], false).level(&proof),
            FULL
        );
    }

    #[test]
    fn a_password_and_emailed_code_are_full() {
        let proof = ReauthenticationProof {
            password: true,
            two_factor: true,
            ..Default::default()
        };

        assert_eq!(
            factors(true, &[TwoFactorMethod::Email], false).level(&proof),
            FULL
        );
    }
}
