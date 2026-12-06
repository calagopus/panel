use base64::Engine;
use parking_lot::Mutex;
use sha2::Digest;
use sqlx::postgres::PgPoolOptions;
use std::{collections::HashMap, fmt::Display, pin::Pin, sync::Arc};

pub static BASE64_ENGINE: base64::engine::GeneralPurpose = base64::engine::GeneralPurpose::new(
    &base64::alphabet::STANDARD,
    base64::engine::GeneralPurposeConfig::new()
        .with_decode_allow_trailing_bits(true)
        .with_decode_padding_mode(base64::engine::DecodePaddingMode::Indifferent),
);

type BatchFuture = Pin<Box<dyn Future<Output = Result<(), anyhow::Error>> + Send>>;

pub struct Database {
    pub cache: Arc<crate::cache::Cache>,

    write: sqlx::PgPool,
    read: Option<sqlx::PgPool>,

    encryption_key: Arc<crate::crypt::EncryptionKey>,
    password_algorithm: crate::crypt::PasswordAlgorithm,
    decryption_cache: Option<moka::future::Cache<[u8; 32], Arc<Vec<u8>>>>,
    batch_actions: Arc<Mutex<HashMap<(&'static str, uuid::Uuid), BatchFuture>>>,
}

async fn connect_pool(label: &str, url: &str, max_connections: u32) -> sqlx::PgPool {
    crate::retry::startup_connect(label, || {
        PgPoolOptions::new()
            .min_connections(10)
            .max_connections(max_connections)
            .test_before_acquire(false)
            .connect(url)
    })
    .await
}

impl Database {
    pub async fn new(env: &crate::env::Env, cache: Arc<crate::cache::Cache>) -> Self {
        let start = std::time::Instant::now();

        let write_pool_size = env.database_write_pool_size.map(std::num::NonZeroU32::get);
        let read_pool_size = env
            .database_read_pool_size
            .map_or(50, std::num::NonZeroU32::get);

        let instance = Self {
            cache,

            write: match &env.database_url_primary {
                Some(url) => {
                    connect_pool("primary database", url, write_pool_size.unwrap_or(20)).await
                }
                None => {
                    connect_pool("database", &env.database_url, write_pool_size.unwrap_or(50)).await
                }
            },
            read: if env.database_url_primary.is_some() {
                Some(connect_pool("read database", &env.database_url, read_pool_size).await)
            } else {
                None
            },

            encryption_key: {
                let secret = env.app_encryption_key.clone();

                Arc::new(
                    tokio::task::spawn_blocking(move || crate::crypt::EncryptionKey::new(&secret))
                        .await
                        .expect("encryption key derivation panicked")
                        .expect("failed to derive the encryption key"),
                )
            },
            password_algorithm: env.app_password_algorithm,
            decryption_cache: env.app_use_decryption_cache.then(|| {
                moka::future::Cache::builder()
                    .max_capacity(16384)
                    .time_to_live(std::time::Duration::from_secs(30))
                    .build()
            }),
            batch_actions: Arc::new(Mutex::new(HashMap::new())),
        };

        let version = instance
            .version()
            .await
            .unwrap_or_else(|_| "unknown".into());

        tracing::info!(
            "database connected (postgres@{}, {}ms)",
            version,
            start.elapsed().as_millis()
        );

        tokio::spawn({
            let batch_actions = instance.batch_actions.clone();

            async move {
                let mut interval = tokio::time::interval(std::time::Duration::from_secs(5));
                interval.set_missed_tick_behavior(tokio::time::MissedTickBehavior::Skip);

                loop {
                    interval.tick().await;

                    let actions = batch_actions.lock().drain().collect::<Vec<_>>();

                    for (key, action) in actions {
                        tracing::debug!("executing batch action for {}:{}", key.0, key.1);
                        if let Err(err) = action.await {
                            tracing::error!(
                                "error executing batch action for {}:{} - {:?}",
                                key.0,
                                key.1,
                                err
                            );
                            sentry_anyhow::capture_anyhow(&err);
                        }
                    }
                }
            }
        });

        instance
    }

    pub async fn flush_batch_actions(&self) {
        let actions = self.batch_actions.lock().drain().collect::<Vec<_>>();

        for (key, action) in actions {
            tracing::debug!("executing batch action for {}:{}", key.0, key.1);
            if let Err(err) = action.await {
                tracing::error!(
                    "error executing batch action for {}:{} - {:?}",
                    key.0,
                    key.1,
                    err
                );
                sentry_anyhow::capture_anyhow(&err);
            }
        }
    }

    pub async fn version(&self) -> Result<compact_str::CompactString, sqlx::Error> {
        let version: (compact_str::CompactString,) =
            sqlx::query_as("SELECT split_part(version(), ' ', 2)")
                .fetch_one(self.read())
                .await?;

        Ok(version.0)
    }

    pub async fn size(&self) -> Result<u64, sqlx::Error> {
        let size: (i64,) = sqlx::query_as("SELECT pg_database_size(current_database())")
            .fetch_one(self.read())
            .await?;

        Ok(size.0 as u64)
    }

    #[inline]
    pub fn encryption_key(&self) -> &crate::crypt::EncryptionKey {
        &self.encryption_key
    }

    #[inline]
    pub fn password_algorithm(&self) -> crate::crypt::PasswordAlgorithm {
        self.password_algorithm
    }

    #[inline]
    pub fn write(&self) -> &sqlx::PgPool {
        &self.write
    }

    #[inline]
    pub fn read(&self) -> &sqlx::PgPool {
        self.read.as_ref().unwrap_or(&self.write)
    }

    pub async fn encrypt(
        &self,
        data: impl AsRef<[u8]> + Send + 'static,
    ) -> Result<Vec<u8>, anyhow::Error> {
        self.encryption_key.encrypt(data.as_ref())
    }

    pub async fn encrypt_with_input<P: AsRef<[u8]> + Send + 'static>(
        &self,
        data: P,
    ) -> Result<(P, Vec<u8>), anyhow::Error> {
        self.encryption_key
            .encrypt(data.as_ref())
            .map(|bytes| (data, bytes))
    }

    pub async fn encrypt_base64(
        &self,
        data: impl AsRef<[u8]> + Send + 'static,
    ) -> Result<compact_str::CompactString, anyhow::Error> {
        let encrypted = self.encrypt(data).await?;
        Ok(BASE64_ENGINE.encode(&encrypted).into())
    }

    #[inline]
    pub fn blocking_encrypt(&self, data: impl AsRef<[u8]>) -> Result<Vec<u8>, anyhow::Error> {
        self.encryption_key.encrypt(data.as_ref())
    }

    #[inline]
    pub fn blocking_encrypt_base64(
        &self,
        data: impl AsRef<[u8]>,
    ) -> Result<compact_str::CompactString, anyhow::Error> {
        let encrypted = self.blocking_encrypt(data)?;
        Ok(BASE64_ENGINE.encode(&encrypted).into())
    }

    pub async fn decrypt(
        &self,
        data: impl AsRef<[u8]> + Send + 'static,
    ) -> Result<compact_str::CompactString, anyhow::Error> {
        let decrypted = self.decrypt_raw(data).await?;

        Ok(compact_str::CompactString::from_utf8_lossy(&decrypted))
    }

    pub async fn decrypt_raw(
        &self,
        data: impl AsRef<[u8]> + Send + 'static,
    ) -> Result<Vec<u8>, anyhow::Error> {
        if !crate::crypt::EncryptionKey::is_legacy_ciphertext(data.as_ref()) {
            return self.encryption_key.decrypt(data.as_ref());
        }

        let Some(decryption_cache) = &self.decryption_cache else {
            return self.decrypt_uncached(data.as_ref().to_vec()).await;
        };

        let digest: [u8; 32] = sha2::Sha256::digest(data.as_ref()).into();
        let decrypted = decryption_cache
            .try_get_with(digest, async {
                self.decrypt_uncached(data.as_ref().to_vec())
                    .await
                    .map(Arc::new)
            })
            .await
            .map_err(crate::cache::SharedComputeError)?;

        Ok(decrypted.as_ref().clone())
    }

    async fn decrypt_uncached(&self, data: Vec<u8>) -> Result<Vec<u8>, anyhow::Error> {
        let encryption_key = self.encryption_key.clone();

        tokio::task::spawn_blocking(move || encryption_key.decrypt(&data)).await?
    }

    pub async fn decrypt_base64(
        &self,
        data: impl AsRef<str>,
    ) -> Result<compact_str::CompactString, anyhow::Error> {
        let decoded = BASE64_ENGINE.decode(data.as_ref())?;
        self.decrypt(decoded).await
    }

    pub async fn decrypt_base64_raw(
        &self,
        data: impl AsRef<str>,
    ) -> Result<Vec<u8>, anyhow::Error> {
        let decoded = BASE64_ENGINE.decode(data.as_ref())?;
        self.decrypt_raw(decoded).await
    }

    pub async fn decrypt_base64_optional(
        &self,
        data: impl AsRef<str>,
    ) -> Result<Option<compact_str::CompactString>, anyhow::Error> {
        match BASE64_ENGINE.decode(data.as_ref()) {
            Ok(decoded) => Ok(Some(self.decrypt(decoded).await?)),
            Err(_) => Ok(None),
        }
    }

    pub async fn decrypt_base64_raw_optional(
        &self,
        data: impl AsRef<str>,
    ) -> Result<Option<Vec<u8>>, anyhow::Error> {
        match BASE64_ENGINE.decode(data.as_ref()) {
            Ok(decoded) => Ok(Some(self.decrypt_raw(decoded).await?)),
            Err(_) => Ok(None),
        }
    }

    #[inline]
    pub fn blocking_decrypt(
        &self,
        data: impl AsRef<[u8]>,
    ) -> Result<compact_str::CompactString, anyhow::Error> {
        self.encryption_key
            .decrypt(data.as_ref())
            .map(|s| compact_str::CompactString::from_utf8_lossy(&s))
    }

    #[inline]
    pub fn blocking_decrypt_raw(&self, data: impl AsRef<[u8]>) -> Result<Vec<u8>, anyhow::Error> {
        self.encryption_key.decrypt(data.as_ref())
    }

    #[inline]
    pub fn blocking_decrypt_base64(
        &self,
        data: impl AsRef<str>,
    ) -> Result<compact_str::CompactString, anyhow::Error> {
        let decoded = BASE64_ENGINE.decode(data.as_ref())?;
        self.blocking_decrypt(decoded)
    }

    #[inline]
    pub fn blocking_decrypt_base64_raw(
        &self,
        data: impl AsRef<str>,
    ) -> Result<Vec<u8>, anyhow::Error> {
        let decoded = BASE64_ENGINE.decode(data.as_ref())?;
        self.blocking_decrypt_raw(decoded)
    }

    #[inline]
    pub fn blocking_decrypt_base64_optional(
        &self,
        data: impl AsRef<str>,
    ) -> Result<Option<compact_str::CompactString>, anyhow::Error> {
        match BASE64_ENGINE.decode(data.as_ref()) {
            Ok(decoded) => Ok(Some(self.blocking_decrypt(decoded)?)),
            Err(_) => Ok(None),
        }
    }

    #[inline]
    pub fn blocking_decrypt_base64_raw_optional(
        &self,
        data: impl AsRef<str>,
    ) -> Result<Option<Vec<u8>>, anyhow::Error> {
        match BASE64_ENGINE.decode(data.as_ref()) {
            Ok(decoded) => Ok(Some(self.blocking_decrypt_raw(decoded)?)),
            Err(_) => Ok(None),
        }
    }

    #[inline]
    pub async fn batch_action(
        &self,
        key: &'static str,
        uuid: uuid::Uuid,
        action: impl Future<Output = Result<(), anyhow::Error>> + Send + 'static,
    ) {
        let _replaced = self
            .batch_actions
            .lock()
            .insert((key, uuid), Box::pin(action));
    }
}

#[derive(Debug)]
pub enum DatabaseError {
    Sqlx(sqlx::Error),
    Mongodb(mongodb::error::Error),
    Serde(serde_json::Error),
    Any(anyhow::Error),
    Validation(garde::Report),
    InvalidRelation(InvalidRelationError),
}

impl Display for DatabaseError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            Self::Sqlx(sqlx_value) => sqlx_value.fmt(f),
            Self::Mongodb(mongodb_value) => mongodb_value.fmt(f),
            Self::Serde(serde_value) => serde_value.fmt(f),
            Self::Any(any_value) => any_value.fmt(f),
            Self::Validation(validation_value) => validation_value.fmt(f),
            Self::InvalidRelation(relation_value) => relation_value.fmt(f),
        }
    }
}

impl From<wings_api::client::ApiHttpError> for DatabaseError {
    #[inline]
    fn from(value: wings_api::client::ApiHttpError) -> Self {
        Self::Any(value.into())
    }
}

impl From<anyhow::Error> for DatabaseError {
    #[inline]
    fn from(value: anyhow::Error) -> Self {
        Self::Any(value)
    }
}

impl From<serde_json::Error> for DatabaseError {
    #[inline]
    fn from(value: serde_json::Error) -> Self {
        Self::Serde(value)
    }
}

impl From<sqlx::Error> for DatabaseError {
    #[inline]
    fn from(value: sqlx::Error) -> Self {
        Self::Sqlx(value)
    }
}

impl From<mongodb::error::Error> for DatabaseError {
    #[inline]
    fn from(value: mongodb::error::Error) -> Self {
        Self::Mongodb(value)
    }
}

impl From<garde::Report> for DatabaseError {
    #[inline]
    fn from(value: garde::Report) -> Self {
        Self::Validation(value)
    }
}

impl From<InvalidRelationError> for DatabaseError {
    fn from(value: InvalidRelationError) -> Self {
        Self::InvalidRelation(value)
    }
}

impl DatabaseError {
    #[inline]
    pub fn is_unique_constraint_violation(&self, constraint: &str) -> bool {
        match self {
            Self::Sqlx(sqlx_value) => sqlx_value
                .as_database_error()
                .is_some_and(|e| e.is_unique_violation() && e.constraint() == Some(constraint)),
            _ => false,
        }
    }

    #[inline]
    pub fn is_unique_violation(&self) -> bool {
        match self {
            Self::Sqlx(sqlx_value) => sqlx_value
                .as_database_error()
                .is_some_and(|e| e.is_unique_violation()),
            _ => false,
        }
    }

    #[inline]
    pub fn is_foreign_key_violation(&self) -> bool {
        match self {
            Self::Sqlx(sqlx_value) => sqlx_value
                .as_database_error()
                .is_some_and(|e| e.is_foreign_key_violation()),
            _ => false,
        }
    }

    #[inline]
    pub fn is_check_violation(&self) -> bool {
        match self {
            Self::Sqlx(sqlx_value) => sqlx_value
                .as_database_error()
                .is_some_and(|e| e.is_check_violation()),
            _ => false,
        }
    }

    #[inline]
    pub const fn is_validation_error(&self) -> bool {
        matches!(self, Self::Validation(_))
    }

    #[inline]
    pub const fn is_invalid_relation(&self) -> bool {
        matches!(self, Self::InvalidRelation(_))
    }
}

impl std::error::Error for DatabaseError {}

#[derive(Debug)]
pub struct InvalidRelationError(pub &'static str);

impl Display for InvalidRelationError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        write!(f, "invalid relation `{}` provided", self.0)
    }
}
