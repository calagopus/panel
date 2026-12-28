use crate::{
    crypt::{EncryptedString, PasswordHashString},
    models::{InsertQueryBuilder, UpdateQueryBuilder},
    prelude::*,
    storage::StorageUrlRetriever,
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
use webauthn_rs::prelude::CredentialID;

mod auth;
pub use auth::*;

pub mod avatar;
pub mod settings;

#[derive(Serialize, Deserialize, Clone)]
pub struct User {
    pub uuid: uuid::Uuid,
    pub role: Option<super::role::Role>,
    pub external_id: Option<compact_str::CompactString>,

    pub avatar: Option<String>,
    pub username: compact_str::CompactString,
    pub email: compact_str::CompactString,

    pub name_first: Option<compact_str::CompactString>,
    pub name_last: Option<compact_str::CompactString>,

    pub admin: bool,
    pub frozen: bool,
    pub suspended: bool,

    pub totp_enabled: bool,
    pub totp_last_used: Option<chrono::NaiveDateTime>,
    pub totp_secret: Option<EncryptedString>,
    pub email_two_factor_enabled: bool,
    pub has_security_key: bool,

    pub email_verified: bool,
    pub password_login_disabled: bool,

    pub language: compact_str::CompactString,

    pub has_password: bool,

    pub created: chrono::NaiveDateTime,

    extension_data: super::ModelExtensionData,
}

impl PreviewSample for User {
    fn preview_sample(settings: &crate::settings::AppSettings) -> Self {
        Self {
            uuid: uuid::Uuid::nil(),
            role: None,
            external_id: None,
            avatar: None,
            username: "alex".into(),
            email: "alex@example.com".into(),
            name_first: Some("Alex".into()),
            name_last: Some("Doe".into()),
            admin: false,
            frozen: false,
            suspended: false,
            totp_enabled: false,
            totp_last_used: None,
            totp_secret: None,
            email_two_factor_enabled: false,
            has_security_key: false,
            email_verified: true,
            password_login_disabled: false,
            language: settings.app.language.clone(),
            has_password: true,
            created: chrono::Utc::now().naive_utc(),
            extension_data: Vec::new(),
        }
    }
}

impl BaseModel for User {
    const NAME: &'static str = "user";
    const TABLE: &'static str = "users";
    const RELATIONS: &'static [super::Relation] = &[super::Relation::left::<super::role::Role>(
        "role_",
        "role_uuid",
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
            ("users.uuid", compact_str::format_compact!("{prefix}uuid")),
            (
                "users.external_id",
                compact_str::format_compact!("{prefix}external_id"),
            ),
            (
                "users.avatar",
                compact_str::format_compact!("{prefix}avatar"),
            ),
            (
                "users.username",
                compact_str::format_compact!("{prefix}username"),
            ),
            ("users.email", compact_str::format_compact!("{prefix}email")),
            (
                "users.name_first",
                compact_str::format_compact!("{prefix}name_first"),
            ),
            (
                "users.name_last",
                compact_str::format_compact!("{prefix}name_last"),
            ),
            ("users.admin", compact_str::format_compact!("{prefix}admin")),
            (
                "users.frozen",
                compact_str::format_compact!("{prefix}frozen"),
            ),
            (
                "users.suspended",
                compact_str::format_compact!("{prefix}suspended"),
            ),
            (
                "users.totp_enabled",
                compact_str::format_compact!("{prefix}totp_enabled"),
            ),
            (
                "users.totp_last_used",
                compact_str::format_compact!("{prefix}totp_last_used"),
            ),
            (
                "users.totp_secret",
                compact_str::format_compact!("{prefix}totp_secret"),
            ),
            (
                "users.email_two_factor_enabled",
                compact_str::format_compact!("{prefix}email_two_factor_enabled"),
            ),
            (
                "EXISTS (SELECT 1 FROM user_security_keys WHERE user_security_keys.user_uuid = users.uuid AND user_security_keys.passkey IS NOT NULL)",
                compact_str::format_compact!("{prefix}has_security_key"),
            ),
            (
                "users.email_verified",
                compact_str::format_compact!("{prefix}email_verified"),
            ),
            (
                "users.password_login_disabled",
                compact_str::format_compact!("{prefix}password_login_disabled"),
            ),
            (
                "users.language",
                compact_str::format_compact!("{prefix}language"),
            ),
            (
                "(users.password IS NOT NULL)",
                compact_str::format_compact!("{prefix}has_password"),
            ),
            (
                "users.created",
                compact_str::format_compact!("{prefix}created"),
            ),
        ])
    }

    #[inline]
    fn map(prefix: Option<&str>, row: &PgRow) -> Result<Self, crate::database::DatabaseError> {
        let prefix = prefix.unwrap_or_default();

        Ok(Self {
            uuid: row.try_get(compact_str::format_compact!("{prefix}uuid").as_str())?,
            role: if row
                .try_get::<Option<uuid::Uuid>, _>(
                    compact_str::format_compact!("{prefix}role_uuid").as_str(),
                )?
                .is_some()
            {
                Some(super::role::Role::map(
                    Some(&compact_str::format_compact!("{prefix}role_")),
                    row,
                )?)
            } else {
                None
            },
            external_id: row
                .try_get(compact_str::format_compact!("{prefix}external_id").as_str())?,
            avatar: row.try_get(compact_str::format_compact!("{prefix}avatar").as_str())?,
            username: row.try_get(compact_str::format_compact!("{prefix}username").as_str())?,
            email: row.try_get(compact_str::format_compact!("{prefix}email").as_str())?,
            name_first: row.try_get(compact_str::format_compact!("{prefix}name_first").as_str())?,
            name_last: row.try_get(compact_str::format_compact!("{prefix}name_last").as_str())?,
            admin: row.try_get(compact_str::format_compact!("{prefix}admin").as_str())?,
            frozen: row.try_get(compact_str::format_compact!("{prefix}frozen").as_str())?,
            suspended: row.try_get(compact_str::format_compact!("{prefix}suspended").as_str())?,
            totp_enabled: row
                .try_get(compact_str::format_compact!("{prefix}totp_enabled").as_str())?,
            totp_last_used: row
                .try_get(compact_str::format_compact!("{prefix}totp_last_used").as_str())?,
            totp_secret: row
                .try_get(compact_str::format_compact!("{prefix}totp_secret").as_str())?,
            email_two_factor_enabled: row.try_get(
                compact_str::format_compact!("{prefix}email_two_factor_enabled").as_str(),
            )?,
            has_security_key: row
                .try_get(compact_str::format_compact!("{prefix}has_security_key").as_str())?,
            email_verified: row
                .try_get(compact_str::format_compact!("{prefix}email_verified").as_str())?,
            password_login_disabled: row.try_get(
                compact_str::format_compact!("{prefix}password_login_disabled").as_str(),
            )?,
            language: row.try_get(compact_str::format_compact!("{prefix}language").as_str())?,
            has_password: row
                .try_get(compact_str::format_compact!("{prefix}has_password").as_str())?,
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

pub struct CreateAutomaticAdminOptions<'a> {
    pub username: &'a str,
    pub email: &'a str,
    pub name_first: Option<&'a str>,
    pub name_last: Option<&'a str>,
    pub password: &'a PasswordHashString,
    pub language: &'a str,
    pub email_verified: bool,
}

impl User {
    pub async fn create_account_created_token_with_transaction(
        &self,
        state: &crate::State,
        transaction: &mut sqlx::Transaction<'_, sqlx::Postgres>,
    ) -> Result<Option<String>, crate::database::DatabaseError> {
        let token = match super::user_password_reset::UserPasswordReset::create_with_transaction(
            transaction,
            self.uuid,
            true,
        )
        .await
        {
            Ok(token) => token,
            Err(err) => {
                tracing::warn!(
                    user = %self.uuid,
                    "failed to create user password reset token: {:#?}",
                    err
                );
                return Ok(None);
            }
        };

        super::user_activity::UserActivity::create_with_transaction(
            state,
            super::user_activity::CreateUserActivityOptions {
                user_uuid: self.uuid,
                impersonator_uuid: None,
                api_key_uuid: None,
                event: "email:account-created".into(),
                ip: None,
                data: serde_json::json!({}),
                created: None,
            },
            transaction,
        )
        .await?;

        Ok(Some(token))
    }

    pub async fn send_account_created_email(
        &self,
        state: &crate::State,
        token: &str,
    ) -> Result<(), crate::database::DatabaseError> {
        let app_url = state.settings.get_as(|s| s.app.url.clone()).await?;

        state
            .mail
            .send_template(
                state,
                "account_created",
                self,
                minijinja::context! {
                    user => minijinja::value::Serde(self),
                    reset_link => format!(
                        "{app_url}/auth/reset-password?token={}",
                        urlencoding::encode(token),
                    )
                },
            )
            .await;

        Ok(())
    }

    pub async fn create_automatic_admin(
        database: &crate::database::Database,
        username: &str,
        email: &str,
        name_first: Option<&str>,
        name_last: Option<&str>,
        password: &str,
        language: &str,
    ) -> Result<uuid::Uuid, crate::database::DatabaseError> {
        let password = PasswordHashString::hash(password, database.password_algorithm()).await?;
        let mut transaction = database.write().begin().await?;
        sqlx::query("SELECT pg_advisory_xact_lock(hashtext('auth/register'), 0)")
            .execute(&mut *transaction)
            .await?;
        let uuid = Self::create_automatic_admin_with_transaction(
            &mut transaction,
            CreateAutomaticAdminOptions {
                username,
                email,
                name_first,
                name_last,
                password: &password,
                language,
                email_verified: false,
            },
        )
        .await?;
        transaction.commit().await?;

        Ok(uuid)
    }

    /// Creates the automatically-administered first user in an existing transaction. The
    /// caller must hold the registration advisory lock so the empty-user check and insert are
    /// serialized. The caller can atomically consume a registration token and mark a verified
    /// email address.
    pub async fn create_automatic_admin_with_transaction(
        transaction: &mut sqlx::Transaction<'_, sqlx::Postgres>,
        options: CreateAutomaticAdminOptions<'_>,
    ) -> Result<uuid::Uuid, crate::database::DatabaseError> {
        let row = sqlx::query(
            r#"
            INSERT INTO users (username, email, name_first, name_last, password, language, admin, email_verified)
            VALUES ($1, $2, $3, $4, $5, $6, (SELECT COUNT(*) = 0 FROM users), $7)
            RETURNING users.uuid
            "#,
        )
        .bind(options.username)
        .bind(options.email)
        .bind(options.name_first)
        .bind(options.name_last)
        .bind(options.password)
        .bind(options.language)
        .bind(options.email_verified)
        .fetch_one(&mut **transaction)
        .await?;

        Ok(row.try_get("uuid")?)
    }

    pub async fn by_external_id(
        database: &crate::database::Database,
        external_id: &str,
    ) -> Result<Option<Self>, crate::database::DatabaseError> {
        let row = sqlx::query(sqlx::AssertSqlSafe(format!(
            r#"
            SELECT {}
            FROM users
            {joins}
            WHERE users.external_id = $1
            "#,
            Self::columns_sql(None),
            joins = Self::joins_sql()
        )))
        .bind(external_id)
        .fetch_optional(database.read())
        .await?;

        row.try_map(|row| Self::map(None, &row))
    }

    /// Returns the user and session associated with the given session string, if valid.
    ///
    /// Both rows are cached until they are written to.
    pub async fn by_session_cached(
        database: &crate::database::Database,
        session: &str,
    ) -> Result<Option<(Self, super::user_session::UserSession)>, anyhow::Error> {
        let Some(session) =
            super::user_session::UserSession::resolve_cached(database, session).await?
        else {
            return Ok(None);
        };

        Ok(Self::by_uuid_optional_cached(database, session.user_uuid)
            .await?
            .map(|user| (user, session)))
    }

    /// Returns the user and API key associated with the given API key string, if valid.
    ///
    /// Both rows are cached until they are written to.
    pub async fn by_api_key_cached(
        database: &crate::database::Database,
        key: &str,
    ) -> Result<Option<(Self, super::user_api_key::UserApiKey)>, anyhow::Error> {
        let Some(api_key) = super::user_api_key::UserApiKey::resolve_cached(database, key).await?
        else {
            return Ok(None);
        };

        if api_key
            .expires
            .is_some_and(|expires| expires <= chrono::Utc::now().naive_utc())
        {
            return Ok(None);
        }

        Ok(Self::by_uuid_optional_cached(database, api_key.user_uuid)
            .await?
            .map(|user| (user, api_key)))
    }

    pub async fn by_credential_id(
        database: &crate::database::Database,
        credential_id: &CredentialID,
    ) -> Result<
        Option<(Self, super::user_security_key::UserSecurityKey)>,
        crate::database::DatabaseError,
    > {
        let row = sqlx::query(sqlx::AssertSqlSafe(format!(
            r#"
            SELECT {}, {}
            FROM users
            {joins}
            JOIN user_security_keys ON user_security_keys.user_uuid = users.uuid
            WHERE user_security_keys.credential_id = $1
            "#,
            Self::columns_sql(None),
            super::user_security_key::UserSecurityKey::columns_sql(Some("security_key_")),
            joins = Self::joins_sql()
        )))
        .bind(credential_id.to_vec())
        .fetch_optional(database.read())
        .await?;

        row.try_map(|row| {
            Ok((
                Self::map(None, &row)?,
                super::user_security_key::UserSecurityKey::map(Some("security_key_"), &row)?,
            ))
        })
    }

    pub async fn by_email(
        database: &crate::database::Database,
        email: &str,
    ) -> Result<Option<Self>, crate::database::DatabaseError> {
        let row = sqlx::query(sqlx::AssertSqlSafe(format!(
            r#"
            SELECT {}
            FROM users
            {joins}
            WHERE lower(users.email) = lower($1)
            "#,
            Self::columns_sql(None),
            joins = Self::joins_sql()
        )))
        .bind(email)
        .fetch_optional(database.read())
        .await?;

        row.try_map(|row| Self::map(None, &row))
    }

    /// The account behind an invited email address, created on the spot when there is none yet
    /// and password login lets it be claimed.
    pub async fn by_email_or_create_invited(
        state: &crate::State,
        email: &str,
        transaction: &mut sqlx::Transaction<'_, sqlx::Postgres>,
    ) -> Result<(Self, bool), crate::database::DatabaseError> {
        let mut user_created = false;
        let user = match Self::by_email(&state.database, email).await? {
            Some(user) => {
                if !user.can_add_credentials(&*state.settings.get().await?)
                    && (user.has_password
                        || user.has_security_key
                        || super::user_oauth_link::UserOAuthLink::exists_usable_by_user_uuid(
                            &state.database,
                            user.uuid,
                        )
                        .await?)
                {
                    return Err(anyhow::Error::new(
                        crate::response::DisplayError::new(
                            "user has not verified their email yet, ask them to verify it first",
                        )
                        .with_status(StatusCode::CONFLICT),
                    )
                    .into());
                }

                user
            }
            None => {
                if !state
                    .settings
                    .get_as(|s| s.app.password_login_enabled)
                    .await?
                {
                    let message = if super::oauth_provider::OAuthProvider::exists_registrable(
                        &state.database,
                    )
                    .await?
                    {
                        "user not found, they must sign in before being added"
                    } else {
                        "user not found, an administrator must create their account"
                    };

                    return Err(anyhow::Error::new(
                        crate::response::DisplayError::new(message)
                            .with_status(StatusCode::NOT_FOUND),
                    )
                    .into());
                }

                let username = email
                    .split('@')
                    .next()
                    .unwrap_or("unknown")
                    .chars()
                    .filter(|c| c.is_alphanumeric() || *c == '_')
                    .take(10)
                    .collect::<compact_str::CompactString>();
                let username = compact_str::format_compact!(
                    "{username}_{}",
                    rand::distr::Alphanumeric.sample_string(&mut rand::rng(), 4)
                );

                let language = state.settings.get_as(|s| s.app.language.clone()).await?;

                let create_options = CreateUserOptions {
                    role_uuid: None,
                    external_id: None,
                    username: username.clone(),
                    email: email.into(),
                    name_first: None,
                    name_last: None,
                    password: None,
                    admin: false,
                    frozen: false,
                    suspended: false,
                    verify_email: false,
                    send_email: false,
                    language,
                };
                match Self::create_with_transaction(state, create_options, transaction).await {
                    Ok(user) => {
                        user_created = true;
                        user
                    }
                    Err(err) => {
                        tracing::error!(username = %username, email = %email, "failed to create invited user: {:?}", err);
                        return Err(err);
                    }
                }
            }
        };

        Ok((user, user_created))
    }

    pub async fn by_email_password(
        database: &crate::database::Database,
        email: &str,
        password: &str,
    ) -> Result<Option<Self>, crate::database::DatabaseError> {
        let row = sqlx::query(sqlx::AssertSqlSafe(format!(
            r#"
            SELECT {}, users.password AS password_hash
            FROM users
            {joins}
            WHERE lower(users.email) = lower($1)
            "#,
            Self::columns_sql(None),
            joins = Self::joins_sql()
        )))
        .bind(email)
        .fetch_optional(database.read())
        .await?;

        Self::verify_password_row(database, row, password).await
    }

    pub async fn by_username(
        database: &crate::database::Database,
        username: &str,
    ) -> Result<Option<Self>, crate::database::DatabaseError> {
        let row = sqlx::query(sqlx::AssertSqlSafe(format!(
            r#"
            SELECT {}
            FROM users
            {joins}
            WHERE lower(users.username) = lower($1)
            "#,
            Self::columns_sql(None),
            joins = Self::joins_sql()
        )))
        .bind(username)
        .fetch_optional(database.read())
        .await?;

        row.try_map(|row| Self::map(None, &row))
    }

    pub async fn by_username_password(
        database: &crate::database::Database,
        username: &str,
        password: &str,
    ) -> Result<Option<Self>, crate::database::DatabaseError> {
        let row = sqlx::query(sqlx::AssertSqlSafe(format!(
            r#"
            SELECT {}, users.password AS password_hash
            FROM users
            {joins}
            WHERE lower(users.username) = lower($1)
            "#,
            Self::columns_sql(None),
            joins = Self::joins_sql()
        )))
        .bind(username)
        .fetch_optional(database.read())
        .await?;

        Self::verify_password_row(database, row, password).await
    }

    async fn verify_password_row(
        database: &crate::database::Database,
        row: Option<PgRow>,
        password: &str,
    ) -> Result<Option<Self>, crate::database::DatabaseError> {
        let Some(row) = row else {
            PasswordHashString::verify_dummy(password, database.password_algorithm()).await?;

            return Ok(None);
        };

        let Some(hash) = row.try_get::<Option<PasswordHashString>, _>("password_hash")? else {
            PasswordHashString::verify_dummy(password, database.password_algorithm()).await?;

            return Ok(None);
        };

        if !hash.verify(password).await? {
            return Ok(None);
        }

        let user = Self::map(None, &row)?;
        user.rehash_password(database, password, &hash).await?;

        Ok(Some(user))
    }

    /// Seeds written before encryption at rest are the bare base32 value; an encrypted blob is
    /// binary and far longer than any base32 seed.
    fn totp_secret_is_legacy(secret: &EncryptedString) -> bool {
        let bytes = secret.as_ref();

        !bytes.is_empty()
            && bytes.len() <= 32
            && bytes
                .iter()
                .all(|b| matches!(b, b'A'..=b'Z' | b'2'..=b'7' | b'='))
    }

    pub async fn totp(
        &self,
        database: &crate::database::Database,
    ) -> Result<Option<totp_rs::Totp>, anyhow::Error> {
        let Some(secret) = &self.totp_secret else {
            return Ok(None);
        };

        let base32 = if Self::totp_secret_is_legacy(secret) {
            compact_str::CompactString::from_utf8_lossy(secret.as_ref())
        } else {
            secret.decrypt(database).await?
        };

        let secret = totp_rs::Secret::try_from_base32(base32)?;
        if secret.is_empty() {
            return Err(anyhow::anyhow!("totp secret is empty"));
        }

        Ok(Some(
            totp_rs::Builder::new()
                .with_algorithm(totp_rs::Algorithm::SHA1)
                .with_digits(6)
                .with_skew(1)
                .with_step_duration(30)
                .with_secret(secret)
                .build_noncompliant(),
        ))
    }

    /// Atomically records `step` as the last accepted TOTP step. Returns `false` when a code from
    /// this step or a later one was already accepted, so the caller must reject it as a replay.
    pub async fn consume_totp_step(
        &self,
        database: &crate::database::Database,
        step: u64,
    ) -> Result<bool, anyhow::Error> {
        let result = sqlx::query(
            r#"
            UPDATE users
            SET totp_last_used = NOW(), totp_last_step = $2
            WHERE users.uuid = $1 AND (users.totp_last_step IS NULL OR users.totp_last_step < $2)
            "#,
        )
        .bind(self.uuid)
        .bind(step as i64)
        .execute(database.write())
        .await?;

        Self::invalidate_cached(database, self.uuid).await;

        Ok(result.rows_affected() == 1)
    }

    /// Rewrites a legacy plaintext seed encrypted once a code has verified against it, so every
    /// active account converges on encryption at rest.
    pub async fn reencrypt_totp_secret(
        &self,
        database: &crate::database::Database,
    ) -> Result<(), anyhow::Error> {
        let Some(secret) = &self.totp_secret else {
            return Ok(());
        };
        if !Self::totp_secret_is_legacy(secret) {
            return Ok(());
        }

        let encrypted = EncryptedString::from_plaintext(secret.as_ref().to_vec(), database).await?;

        sqlx::query(
            r#"
            UPDATE users
            SET totp_secret = $2
            WHERE users.uuid = $1 AND users.totp_secret = $3
            "#,
        )
        .bind(self.uuid)
        .bind(encrypted)
        .bind(secret)
        .execute(database.write())
        .await?;

        Self::invalidate_cached(database, self.uuid).await;

        Ok(())
    }

    /// Rewrites a matching hash that was produced at a different cost or format (imports, older
    /// versions) so every active account converges on the current parameters.
    async fn rehash_password(
        &self,
        database: &crate::database::Database,
        password: &str,
        current_hash: &PasswordHashString,
    ) -> Result<(), crate::database::DatabaseError> {
        if !current_hash.needs_rehash(database.password_algorithm()) {
            return Ok(());
        }

        let new_hash = PasswordHashString::hash(password, database.password_algorithm()).await?;

        sqlx::query(
            r#"
            UPDATE users
            SET password = $2
            WHERE users.uuid = $1 AND users.password = $3
            "#,
        )
        .bind(self.uuid)
        .bind(new_hash)
        .bind(current_hash)
        .execute(database.write())
        .await?;

        Ok(())
    }

    pub async fn by_username_public_key(
        database: &crate::database::Database,
        username: &str,
        public_key: russh::keys::PublicKey,
    ) -> Result<Option<Self>, crate::database::DatabaseError> {
        let row = sqlx::query(sqlx::AssertSqlSafe(format!(
            r#"
            SELECT {}
            FROM users
            {joins}
            JOIN user_ssh_keys ON user_ssh_keys.user_uuid = users.uuid
            WHERE lower(users.username) = lower($1) AND user_ssh_keys.fingerprint = $2
            "#,
            Self::columns_sql(None),
            joins = Self::joins_sql()
        )))
        .bind(username)
        .bind(
            public_key
                .fingerprint(russh::keys::HashAlg::Sha256)
                .to_string(),
        )
        .fetch_optional(database.read())
        .await?;

        row.try_map(|row| Self::map(None, &row))
    }

    pub async fn by_role_uuid_with_pagination(
        database: &crate::database::Database,
        role_uuid: uuid::Uuid,
        page: i64,
        per_page: i64,
        search: Option<&str>,
    ) -> Result<super::Pagination<Self>, crate::database::DatabaseError> {
        super::PaginatedQueryBuilder::new(
            Self::columns_sql(None),
            format!(
                r#"
                FROM users
                {joins}
                WHERE users.role_uuid = $1 AND {search}
                "#,
                search = super::search_sql(2, &["users.username", "users.email"], &["users.uuid"]),
                joins = Self::joins_sql()
            ),
            "users.created, users.uuid",
        )
        .bind(role_uuid)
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
                FROM users
                {joins}
                WHERE {search}
                "#,
                search = super::search_sql(1, &["users.username", "users.email"], &["users.uuid"]),
                joins = Self::joins_sql()
            ),
            "users.created, users.uuid",
        )
        .bind(search)
        .fetch(database, page, per_page)
        .await
    }

    pub async fn count(database: &crate::database::Database) -> i64 {
        sqlx::query_scalar(
            r#"
            SELECT COUNT(*)
            FROM users
            "#,
        )
        .fetch_one(database.read())
        .await
        .unwrap_or(0)
    }

    pub async fn validate_password(
        &self,
        database: &crate::database::Database,
        password: &str,
    ) -> Result<bool, crate::database::DatabaseError> {
        let row = sqlx::query(
            r#"
            SELECT users.password
            FROM users
            WHERE users.uuid = $1
            "#,
        )
        .bind(self.uuid)
        .fetch_optional(database.read())
        .await?;

        let hash = match row {
            Some(row) => row.try_get::<Option<PasswordHashString>, _>("password")?,
            None => None,
        };

        let Some(hash) = hash else {
            PasswordHashString::verify_dummy(password, database.password_algorithm()).await?;

            return Ok(false);
        };

        if !hash.verify(password).await? {
            return Ok(false);
        }

        self.rehash_password(database, password, &hash).await?;

        Ok(true)
    }

    /// Update the User password, `None` will disallow password login
    pub async fn update_password(
        &mut self,
        database: &Arc<crate::database::Database>,
        password: Option<&str>,
    ) -> Result<(), crate::database::DatabaseError> {
        if let Some(password) = password {
            let password =
                PasswordHashString::hash(password, database.password_algorithm()).await?;

            sqlx::query(
                r#"
		            UPDATE users
		            SET password = $2
		            WHERE users.uuid = $1
		            "#,
            )
            .bind(self.uuid)
            .bind(password)
            .execute(database.write())
            .await?;

            self.has_password = true;
        } else {
            sqlx::query(
                r#"
		            UPDATE users
		            SET password = NULL
		            WHERE users.uuid = $1
		            "#,
            )
            .bind(self.uuid)
            .bind(password)
            .execute(database.write())
            .await?;

            self.has_password = false;
        }

        Self::invalidate_cached(database, self.uuid).await;
        super::node::Node::invalidate_permissions_everywhere(
            database,
            super::node::PermissionsInvalidation {
                revoke_users: vec![self.uuid],
                ..Default::default()
            },
        );

        Ok(())
    }

    /// Update the User password, `None` will disallow password login
    pub async fn update_password_with_transaction(
        &mut self,
        database: &crate::database::Database,
        transaction: &mut sqlx::Transaction<'_, sqlx::Postgres>,
        password: Option<&str>,
    ) -> Result<(), crate::database::DatabaseError> {
        if let Some(password) = password {
            let password =
                PasswordHashString::hash(password, database.password_algorithm()).await?;

            sqlx::query(
                r#"
		            UPDATE users
		            SET password = $2
		            WHERE users.uuid = $1
		            "#,
            )
            .bind(self.uuid)
            .bind(password)
            .execute(&mut **transaction)
            .await?;

            self.has_password = true;
        } else {
            sqlx::query(
                r#"
		            UPDATE users
		            SET password = NULL
		            WHERE users.uuid = $1
		            "#,
            )
            .bind(self.uuid)
            .bind(password)
            .execute(&mut **transaction)
            .await?;

            self.has_password = false;
        }

        Ok(())
    }

    pub fn require_two_factor(&self, settings: &crate::settings::AppSettings) -> bool {
        self.role
            .as_ref()
            .is_some_and(|role| role.require_two_factor)
            || match settings.app.two_factor_requirement {
                crate::settings::app::TwoFactorRequirement::Admins => self.admin,
                crate::settings::app::TwoFactorRequirement::AllUsers => true,
                crate::settings::app::TwoFactorRequirement::None => false,
            }
    }

    /// A stale `email_two_factor_enabled` is ignored once an admin turns the feature off, degrading to
    /// password only rather than locking the user out of a mailbox nobody can deliver to.
    fn email_two_factor_available(&self, settings: &crate::settings::AppSettings) -> bool {
        self.email_two_factor_enabled
            && settings.app.email_two_factor_enabled
            && !matches!(settings.mail_mode, crate::settings::MailMode::None)
    }

    pub fn has_two_factor_method(
        &self,
        method: crate::settings::app::TwoFactorMethod,
        settings: &crate::settings::AppSettings,
    ) -> bool {
        match method {
            crate::settings::app::TwoFactorMethod::Totp => self.totp_enabled,
            crate::settings::app::TwoFactorMethod::SecurityKey => {
                self.has_security_key && settings.webauthn.enabled
            }
            crate::settings::app::TwoFactorMethod::Email => {
                self.email_two_factor_available(settings)
            }
        }
    }

    /// Every factor the user has, regardless of whether an admin counts it towards the requirement.
    pub fn two_factor_methods(
        &self,
        settings: &crate::settings::AppSettings,
    ) -> Vec<crate::settings::app::TwoFactorMethod> {
        crate::settings::app::TwoFactorMethod::ALL
            .iter()
            .copied()
            .filter(|method| self.has_two_factor_method(*method, settings))
            .collect()
    }

    pub fn satisfies_two_factor(&self, settings: &crate::settings::AppSettings) -> bool {
        settings
            .app
            .two_factor_accepted_methods
            .iter()
            .any(|method| self.has_two_factor_method(*method, settings))
    }

    /// Every factor the user can prove at the login checkpoint, which excludes security keys: they
    /// have no checkpoint step, only a login of their own.
    pub fn checkpoint_two_factor_methods(
        &self,
        settings: &crate::settings::AppSettings,
    ) -> Vec<crate::settings::app::TwoFactorMethod> {
        let enforced = self.require_two_factor(settings) && self.satisfies_two_factor(settings);

        self.two_factor_methods(settings)
            .into_iter()
            .filter(|method| {
                matches!(
                    method,
                    crate::settings::app::TwoFactorMethod::Totp
                        | crate::settings::app::TwoFactorMethod::Email
                )
            })
            .filter(|method| !enforced || settings.app.two_factor_accepted_methods.contains(method))
            .collect()
    }

    /// Whether the user meets an enforced two-factor requirement solely through factors that cannot
    /// be proven at the login checkpoint, in which case handing them a session would let them past
    /// `check_account_gates` without ever presenting a second factor.
    pub fn two_factor_unprovable(&self, settings: &crate::settings::AppSettings) -> bool {
        self.require_two_factor(settings)
            && self.satisfies_two_factor(settings)
            && self.checkpoint_two_factor_methods(settings).is_empty()
    }

    /// Why the user may not reach any server through wings right now, whatever the credential.
    pub fn wings_access_denial(
        &self,
        settings: &crate::settings::AppSettings,
    ) -> Option<&'static str> {
        if self.suspended {
            Some("account is suspended")
        } else if self.require_two_factor(settings) && !self.satisfies_two_factor(settings) {
            Some("two-factor authentication required")
        } else if self.require_email_verification(settings) && !self.email_verified {
            Some("email verification required")
        } else {
            None
        }
    }

    pub fn can_login_with_password(&self, settings: &crate::settings::AppSettings) -> bool {
        settings.app.password_login_enabled && !self.password_login_disabled
    }

    pub fn require_email_verification(&self, settings: &crate::settings::AppSettings) -> bool {
        settings.app.email_verification_required
            && !matches!(settings.mail_mode, crate::settings::MailMode::None)
    }

    pub fn require_email_verification_for_credentials(
        &self,
        settings: &crate::settings::AppSettings,
    ) -> bool {
        (settings.app.email_verification_required
            || settings.app.email_verification_required_for_credentials)
            && !matches!(settings.mail_mode, crate::settings::MailMode::None)
            && !crate::utils::is_internal_email(&self.email)
    }

    /// Whether the user may add anything that signs in or acts as them. Until the email is
    /// verified the account may belong to someone who registered with another person's address.
    pub fn can_add_credentials(&self, settings: &crate::settings::AppSettings) -> bool {
        self.email_verified || !self.require_email_verification_for_credentials(settings)
    }

    pub async fn into_api_full_object(
        self,
        state: &crate::State,
        storage_url_retriever: &StorageUrlRetriever<'_>,
    ) -> Result<ApiFullUser, crate::database::DatabaseError> {
        let api_object = ApiFullUser::init_hooks(&self, state).await?;

        let settings = storage_url_retriever.get_settings();
        let require_two_factor = self.require_two_factor(settings);
        let two_factor_satisfied = self.satisfies_two_factor(settings);
        let two_factor_methods = self.two_factor_methods(settings);
        let require_email_verification = self.require_email_verification(settings);
        let require_email_verification_for_credentials =
            self.require_email_verification_for_credentials(settings);

        let role = if let Some(r) = self.role {
            Some(r.into_admin_api_object(state, ()).await?)
        } else {
            None
        };

        let api_object = finish_extendible!(
            ApiFullUser {
                uuid: self.uuid,
                username: self.username,
                role,
                avatar: self
                    .avatar
                    .as_ref()
                    .map(|a| storage_url_retriever.get_url(a)),
                email: self.email,
                name_first: self.name_first,
                name_last: self.name_last,
                admin: self.admin,
                frozen: self.frozen,
                suspended: self.suspended,
                totp_enabled: self.totp_enabled,
                totp_last_used: self.totp_last_used.map(|dt| dt.and_utc()),
                email_two_factor_enabled: self.email_two_factor_enabled,
                two_factor_methods,
                require_two_factor,
                two_factor_satisfied,
                email_verified: self.email_verified,
                require_email_verification,
                require_email_verification_for_credentials,
                password_login_disabled: self.password_login_disabled,
                language: self.language,
                has_password: self.has_password,
                created: self.created.and_utc(),
            },
            api_object,
            state
        )?;

        Ok(api_object)
    }
}

#[async_trait::async_trait]
impl IntoApiObject for User {
    type ApiObject = ApiUser;
    type ExtraArgs<'a> = &'a crate::storage::StorageUrlRetriever<'a>;

    async fn into_api_object<'a>(
        self,
        state: &crate::State,
        storage_url_retriever: Self::ExtraArgs<'a>,
    ) -> Result<Self::ApiObject, crate::database::DatabaseError> {
        let api_object = ApiUser::init_hooks(&self, state).await?;

        let api_object = finish_extendible!(
            ApiUser {
                uuid: self.uuid,
                username: self.username,
                avatar: self
                    .avatar
                    .as_ref()
                    .map(|a| storage_url_retriever.get_url(a)),
                totp_enabled: self.totp_enabled,
                created: self.created.and_utc(),
            },
            api_object,
            state
        )?;

        Ok(api_object)
    }
}

#[async_trait::async_trait]
impl IntoAdminApiObject for User {
    type AdminApiObject = AdminApiUser;
    type ExtraArgs<'a> = &'a crate::storage::StorageUrlRetriever<'a>;

    async fn into_admin_api_object<'a>(
        self,
        state: &crate::State,
        storage_url_retriever: Self::ExtraArgs<'a>,
    ) -> Result<Self::AdminApiObject, crate::database::DatabaseError> {
        let api_object = AdminApiUser::init_hooks(&self, state).await?;

        let settings = storage_url_retriever.get_settings();
        let require_two_factor = self.require_two_factor(settings);
        let two_factor_satisfied = self.satisfies_two_factor(settings);
        let two_factor_methods = self.two_factor_methods(settings);
        let require_email_verification = self.require_email_verification(settings);
        let require_email_verification_for_credentials =
            self.require_email_verification_for_credentials(settings);

        let role = if let Some(r) = self.role {
            Some(r.into_admin_api_object(state, ()).await?)
        } else {
            None
        };

        let api_object = finish_extendible!(
            AdminApiUser {
                uuid: self.uuid,
                external_id: self.external_id,
                username: self.username,
                role,
                avatar: self
                    .avatar
                    .as_ref()
                    .map(|a| storage_url_retriever.get_url(a)),
                email: self.email,
                name_first: self.name_first,
                name_last: self.name_last,
                admin: self.admin,
                frozen: self.frozen,
                suspended: self.suspended,
                totp_enabled: self.totp_enabled,
                totp_last_used: self.totp_last_used.map(|dt| dt.and_utc()),
                email_two_factor_enabled: self.email_two_factor_enabled,
                two_factor_methods,
                require_two_factor,
                two_factor_satisfied,
                email_verified: self.email_verified,
                require_email_verification,
                require_email_verification_for_credentials,
                password_login_disabled: self.password_login_disabled,
                language: self.language,
                has_password: self.has_password,
                created: self.created.and_utc(),
            },
            api_object,
            state
        )?;

        Ok(api_object)
    }
}

#[inline]
fn default_true() -> bool {
    true
}

#[derive(ToSchema, Deserialize, Validate)]
pub struct CreateUserOptions {
    #[garde(skip)]
    pub role_uuid: Option<uuid::Uuid>,

    #[garde(length(max = 255))]
    #[schema(max_length = 255)]
    pub external_id: Option<compact_str::CompactString>,

    #[garde(
        length(chars, min = 3, max = 48),
        pattern("^[a-zA-Z0-9_]([a-zA-Z0-9_.-]*[a-zA-Z0-9_])?$")
    )]
    #[schema(min_length = 3, max_length = 48)]
    #[schema(pattern = "^[a-zA-Z0-9_]([a-zA-Z0-9_.-]*[a-zA-Z0-9_])?$")]
    pub username: compact_str::CompactString,
    #[garde(email, length(max = 255))]
    #[schema(format = "email", max_length = 255)]
    pub email: compact_str::CompactString,
    #[garde(length(chars, min = 1, max = 255))]
    #[schema(min_length = 1, max_length = 255)]
    pub name_first: Option<compact_str::CompactString>,
    #[garde(length(chars, min = 1, max = 255))]
    #[schema(min_length = 1, max_length = 255)]
    pub name_last: Option<compact_str::CompactString>,
    #[garde(length(chars, min = 1, max = 512))]
    #[schema(min_length = 1, max_length = 512)]
    pub password: Option<String>,

    #[garde(skip)]
    pub admin: bool,
    #[garde(skip)]
    #[serde(default)]
    pub frozen: bool,
    #[garde(skip)]
    #[serde(default)]
    pub suspended: bool,
    #[garde(skip)]
    #[serde(default = "default_true")]
    pub verify_email: bool,
    #[garde(skip)]
    #[serde(default)]
    pub send_email: bool,

    #[garde(
        length(chars, min = 2, max = 15),
        custom(crate::utils::validate_language)
    )]
    #[schema(min_length = 2, max_length = 15)]
    pub language: compact_str::CompactString,
}

#[async_trait::async_trait]
impl CreatableModel for User {
    type CreateOptions<'a> = CreateUserOptions;
    type CreateResult = Self;

    fn get_create_handlers() -> &'static LazyLock<CreateListenerList<Self>> {
        static CREATE_LISTENERS: LazyLock<CreateListenerList<User>> =
            LazyLock::new(|| Arc::new(ModelHandlerList::default()));

        &CREATE_LISTENERS
    }

    async fn create_with_transaction(
        state: &crate::State,
        mut options: Self::CreateOptions<'_>,
        transaction: &mut sqlx::Transaction<'_, sqlx::Postgres>,
    ) -> Result<Self, crate::database::DatabaseError> {
        options.validate()?;

        if let Some(role_uuid) = options.role_uuid {
            super::role::Role::by_uuid_optional_cached(&state.database, role_uuid)
                .await?
                .ok_or(crate::database::InvalidRelationError("role"))?;
        }

        let mut query_builder = InsertQueryBuilder::new("users");

        Self::run_create_handlers(&mut options, &mut query_builder, state, transaction).await?;

        query_builder
            .set("role_uuid", options.role_uuid)
            .set("external_id", options.external_id.as_deref())
            .set("username", &options.username)
            .set("email", &options.email)
            .set("name_first", options.name_first.as_deref())
            .set("name_last", options.name_last.as_deref());

        if let Some(password) = &options.password {
            query_builder.set(
                "password",
                PasswordHashString::hash(password, state.database.password_algorithm()).await?,
            );
        }

        query_builder
            .set("admin", options.admin)
            .set("frozen", options.frozen)
            .set("suspended", options.suspended)
            .set("email_verified", options.verify_email)
            .set("language", &options.language);

        let row = query_builder
            .returning("uuid")
            .fetch_one(&mut **transaction)
            .await?;
        let uuid: uuid::Uuid = row.get("uuid");

        let mut result = Self::by_uuid_with_transaction(transaction, uuid).await?;

        Self::run_after_create_handlers(&mut result, &options, state, transaction).await?;

        if options.send_email
            && let Some(token) = result
                .create_account_created_token_with_transaction(state, transaction)
                .await?
        {
            result.send_account_created_email(state, &token).await?;
        }

        Ok(result)
    }
}

#[derive(Default, ToSchema, Serialize, Deserialize, Validate)]
pub struct UpdateUserOptions {
    #[garde(skip)]
    #[serde(
        default,
        skip_serializing_if = "Option::is_none",
        with = "::serde_with::rust::double_option"
    )]
    pub role_uuid: Option<Option<uuid::Uuid>>,

    #[garde(length(chars, min = 1, max = 255))]
    #[schema(min_length = 1, max_length = 255)]
    #[serde(
        default,
        skip_serializing_if = "Option::is_none",
        with = "::serde_with::rust::double_option"
    )]
    pub external_id: Option<Option<compact_str::CompactString>>,

    #[garde(
        length(chars, min = 3, max = 48),
        pattern("^[a-zA-Z0-9_]([a-zA-Z0-9_.-]*[a-zA-Z0-9_])?$")
    )]
    #[schema(min_length = 3, max_length = 48)]
    #[schema(pattern = "^[a-zA-Z0-9_]([a-zA-Z0-9_.-]*[a-zA-Z0-9_])?$")]
    pub username: Option<compact_str::CompactString>,
    #[garde(email, length(max = 255))]
    #[schema(format = "email", max_length = 255)]
    pub email: Option<compact_str::CompactString>,
    #[garde(length(chars, min = 1, max = 255))]
    #[schema(min_length = 1, max_length = 255)]
    #[serde(
        default,
        skip_serializing_if = "Option::is_none",
        with = "::serde_with::rust::double_option"
    )]
    pub name_first: Option<Option<compact_str::CompactString>>,
    #[garde(length(chars, min = 1, max = 255))]
    #[schema(min_length = 1, max_length = 255)]
    #[serde(
        default,
        skip_serializing_if = "Option::is_none",
        with = "::serde_with::rust::double_option"
    )]
    pub name_last: Option<Option<compact_str::CompactString>>,
    #[garde(length(chars, min = 8, max = 512))]
    #[schema(min_length = 8, max_length = 512)]
    pub password: Option<Option<compact_str::CompactString>>,

    #[garde(skip)]
    pub admin: Option<bool>,
    #[garde(skip)]
    pub frozen: Option<bool>,
    #[garde(skip)]
    pub suspended: Option<bool>,

    #[garde(
        length(chars, min = 2, max = 15),
        inner(custom(crate::utils::validate_language))
    )]
    #[schema(min_length = 2, max_length = 15)]
    pub language: Option<compact_str::CompactString>,
}

#[async_trait::async_trait]
impl UpdatableModel for User {
    type UpdateOptions = UpdateUserOptions;

    fn get_update_handlers() -> &'static LazyLock<UpdateHandlerList<Self>> {
        static UPDATE_LISTENERS: LazyLock<UpdateHandlerList<User>> =
            LazyLock::new(|| Arc::new(ModelHandlerList::default()));

        &UPDATE_LISTENERS
    }

    async fn update(
        &mut self,
        state: &crate::State,
        options: Self::UpdateOptions,
    ) -> Result<(), crate::database::DatabaseError> {
        let credentials_changed = options.password.is_some();
        let access_changed = options
            .suspended
            .is_some_and(|suspended| suspended != self.suspended)
            || options.admin.is_some_and(|admin| admin != self.admin)
            || options
                .role_uuid
                .is_some_and(|role_uuid| role_uuid != self.role.as_ref().map(|role| role.uuid));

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

        super::node::Node::invalidate_permissions_everywhere(
            &state.database,
            super::node::PermissionsInvalidation {
                users: if access_changed && !credentials_changed {
                    vec![self.uuid]
                } else {
                    Vec::new()
                },
                revoke_users: if credentials_changed {
                    vec![self.uuid]
                } else {
                    Vec::new()
                },
                ..Default::default()
            },
        );

        Ok(())
    }

    async fn update_with_transaction(
        &mut self,
        state: &crate::State,
        mut options: Self::UpdateOptions,
        transaction: &mut sqlx::Transaction<'_, sqlx::Postgres>,
    ) -> Result<(), crate::database::DatabaseError> {
        options.validate()?;

        let role = if let Some(role_uuid) = options.role_uuid {
            if let Some(role_uuid) = role_uuid {
                Some(Some(
                    super::role::Role::by_uuid_optional_cached(&state.database, role_uuid)
                        .await?
                        .ok_or(crate::database::InvalidRelationError("role"))?,
                ))
            } else {
                Some(None)
            }
        } else {
            None
        };

        let mut query_builder = UpdateQueryBuilder::new("users");

        self.run_update_handlers(&mut options, &mut query_builder, state, transaction)
            .await?;

        query_builder
            .set("role_uuid", options.role_uuid.as_ref())
            .set("external_id", options.external_id.as_ref())
            .set("username", options.username.as_ref())
            .set("email", options.email.as_ref())
            .set("name_first", options.name_first.as_ref())
            .set("name_last", options.name_last.as_ref())
            .set("admin", options.admin)
            .set("frozen", options.frozen)
            .set("suspended", options.suspended)
            .set("language", options.language.as_ref())
            .where_eq("uuid", self.uuid);

        query_builder.execute(&mut **transaction).await?;

        if let Some(role) = role {
            self.role = role;
        }
        if let Some(external_id) = options.external_id {
            self.external_id = external_id;
        }
        if let Some(username) = options.username {
            self.username = username;
        }
        if let Some(email) = options.email {
            self.email = email;
        }
        if let Some(name_first) = options.name_first {
            self.name_first = name_first;
        }
        if let Some(name_last) = options.name_last {
            self.name_last = name_last;
        }
        if let Some(admin) = options.admin {
            self.admin = admin;
        }
        if let Some(frozen) = options.frozen {
            self.frozen = frozen;
        }
        if let Some(suspended) = options.suspended {
            self.suspended = suspended;
        }
        if let Some(language) = options.language {
            self.language = language;
        }

        if let Some(password) = options.password {
            self.update_password_with_transaction(
                &state.database,
                transaction,
                password.as_deref(),
            )
            .await?;
        }

        self.run_after_update_handlers(state, transaction).await?;

        Ok(())
    }
}

#[async_trait::async_trait]
impl DeletableModel for User {
    type DeleteOptions = ();

    fn get_delete_handlers() -> &'static LazyLock<DeleteHandlerList<Self>> {
        static DELETE_LISTENERS: LazyLock<DeleteHandlerList<User>> =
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
            DELETE FROM users
            WHERE users.uuid = $1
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
        let mut transaction = state.database.write().begin().await?;
        self.delete_with_transaction(state, options, &mut transaction)
            .await?;
        transaction.commit().await?;

        Self::invalidate_cached(&state.database, self.uuid).await;
        super::node::Node::invalidate_permissions_everywhere(
            &state.database,
            super::node::PermissionsInvalidation {
                revoke_users: vec![self.uuid],
                ..Default::default()
            },
        );

        state.storage.remove(self.avatar.as_deref()).await?;

        Ok(())
    }
}

#[async_trait::async_trait]
impl ByUuid for User {
    async fn by_uuid(
        database: &crate::database::Database,
        uuid: uuid::Uuid,
    ) -> Result<Self, crate::database::DatabaseError> {
        let row = sqlx::query(sqlx::AssertSqlSafe(format!(
            r#"
            SELECT {}
            FROM users
            {joins}
            WHERE users.uuid = $1
            "#,
            Self::columns_sql(None),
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
            SELECT {}
            FROM users
            {joins}
            WHERE users.uuid = $1
            "#,
            Self::columns_sql(None),
            joins = Self::joins_sql()
        )))
        .bind(uuid)
        .fetch_one(&mut **transaction)
        .await?;

        Self::map(None, &row)
    }
}

#[schema_extension_derive::extendible]
#[init_args(User, crate::State)]
#[hook_args(crate::State)]
#[derive(ToSchema, Serialize)]
#[schema(title = "User")]
pub struct ApiUser {
    pub uuid: uuid::Uuid,

    pub username: compact_str::CompactString,
    pub avatar: Option<String>,

    pub totp_enabled: bool,

    pub created: chrono::DateTime<chrono::Utc>,
}

#[schema_extension_derive::extendible]
#[init_args(User, crate::State)]
#[hook_args(crate::State)]
#[derive(ToSchema, Serialize)]
#[schema(title = "FullUser")]
pub struct ApiFullUser {
    pub uuid: uuid::Uuid,

    pub username: compact_str::CompactString,
    pub role: Option<super::role::AdminApiRole>,
    pub avatar: Option<String>,
    pub email: compact_str::CompactString,

    pub name_first: Option<compact_str::CompactString>,
    pub name_last: Option<compact_str::CompactString>,

    pub admin: bool,
    pub frozen: bool,
    pub suspended: bool,

    pub totp_enabled: bool,
    pub totp_last_used: Option<chrono::DateTime<chrono::Utc>>,
    pub email_two_factor_enabled: bool,
    pub two_factor_methods: Vec<crate::settings::app::TwoFactorMethod>,
    pub require_two_factor: bool,
    pub two_factor_satisfied: bool,

    pub email_verified: bool,
    pub require_email_verification: bool,
    pub require_email_verification_for_credentials: bool,
    pub password_login_disabled: bool,

    pub language: compact_str::CompactString,

    pub has_password: bool,

    pub created: chrono::DateTime<chrono::Utc>,
}

#[schema_extension_derive::extendible]
#[init_args(User, crate::State)]
#[hook_args(crate::State)]
#[derive(ToSchema, Serialize)]
#[schema(title = "AdminUser")]
pub struct AdminApiUser {
    pub uuid: uuid::Uuid,
    pub external_id: Option<compact_str::CompactString>,

    pub username: compact_str::CompactString,
    pub role: Option<super::role::AdminApiRole>,
    pub avatar: Option<String>,
    pub email: compact_str::CompactString,

    pub name_first: Option<compact_str::CompactString>,
    pub name_last: Option<compact_str::CompactString>,

    pub admin: bool,
    pub frozen: bool,
    pub suspended: bool,

    pub totp_enabled: bool,
    pub totp_last_used: Option<chrono::DateTime<chrono::Utc>>,
    pub email_two_factor_enabled: bool,
    pub two_factor_methods: Vec<crate::settings::app::TwoFactorMethod>,
    pub require_two_factor: bool,
    pub two_factor_satisfied: bool,

    pub email_verified: bool,
    pub require_email_verification: bool,
    pub require_email_verification_for_credentials: bool,
    pub password_login_disabled: bool,

    pub language: compact_str::CompactString,

    pub has_password: bool,

    pub created: chrono::DateTime<chrono::Utc>,
}

#[derive(ToSchema, Serialize)]
#[schema(title = "AdminUserRef")]
pub struct AdminApiUserRef {
    pub uuid: uuid::Uuid,
    pub username: compact_str::CompactString,
}

impl IntoAdminApiRefObject for User {
    type AdminApiRefObject = AdminApiUserRef;

    #[inline]
    fn into_admin_ref_api_object(self) -> Self::AdminApiRefObject {
        AdminApiUserRef {
            uuid: self.uuid,
            username: self.username,
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::settings::{AppSettings, app::TwoFactorRequirement};

    fn requires_two_factor(
        panel: TwoFactorRequirement,
        admin: bool,
        role_requires: Option<bool>,
    ) -> bool {
        let mut settings = AppSettings::mock();
        settings.app.two_factor_requirement = panel;

        let mut user = User::preview_sample(&settings);
        user.admin = admin;
        user.role = role_requires.map(|require_two_factor| {
            serde_json::from_value(serde_json::json!({
                "uuid": uuid::Uuid::new_v4(),
                "name": "role",
                "description": null,
                "require_two_factor": require_two_factor,
                "admin_permissions": [],
                "server_permissions": [],
                "created": chrono::NaiveDateTime::default(),
                "extension_data": [],
            }))
            .unwrap()
        });

        user.require_two_factor(&settings)
    }

    // require_two_factor
    #[test]
    fn a_role_cannot_relax_the_panel_two_factor_requirement() {
        assert!(requires_two_factor(
            TwoFactorRequirement::AllUsers,
            false,
            Some(false)
        ));
        assert!(requires_two_factor(
            TwoFactorRequirement::Admins,
            true,
            Some(false)
        ));
    }

    #[test]
    fn a_role_can_require_two_factor_when_the_panel_does_not() {
        assert!(requires_two_factor(
            TwoFactorRequirement::None,
            false,
            Some(true)
        ));
        assert!(!requires_two_factor(
            TwoFactorRequirement::None,
            true,
            Some(false)
        ));
    }

    #[test]
    fn the_panel_requirement_applies_to_users_without_a_role() {
        assert!(requires_two_factor(
            TwoFactorRequirement::AllUsers,
            false,
            None
        ));
        assert!(requires_two_factor(
            TwoFactorRequirement::Admins,
            true,
            None
        ));
        assert!(!requires_two_factor(
            TwoFactorRequirement::Admins,
            false,
            None
        ));
    }
}
