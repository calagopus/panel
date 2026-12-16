use crate::database::BASE64_ENGINE;
use base64::Engine;
use serde::{Deserialize, Serialize, de::DeserializeOwned};

pub use shared_derive::secrets;

pub trait SecretMode: Clone + Copy + Default + PartialEq + Send + Sync + 'static {
    type Repr: Clone + PartialEq + Send + Sync + Serialize + DeserializeOwned;
    /// What an [`OptionalSecret`] holds in this mode.
    type Optional: Clone + PartialEq + Default + Send + Sync + Serialize + DeserializeOwned;

    fn optional_into_repr(optional: Self::Optional) -> Option<Self::Repr>;
    fn optional_from_repr(repr: Option<Self::Repr>) -> Self::Optional;

    /// Backs `#[garde(length(chars, ...))]`, only modes holding plaintext validate.
    #[inline]
    fn validate_num_chars(
        _repr: &Self::Repr,
        _min: usize,
        _max: usize,
    ) -> Result<(), garde::Error> {
        Ok(())
    }

    #[inline]
    fn validate_optional_num_chars(
        _optional: &Self::Optional,
        _min: usize,
        _max: usize,
    ) -> Result<(), garde::Error> {
        Ok(())
    }
}

#[derive(Clone, Copy, Default, PartialEq)]
pub struct Stored;

#[derive(Clone, Copy, Default, PartialEq)]
pub struct Plain;

#[derive(Clone, Copy, Default, PartialEq)]
pub struct View;

#[derive(Clone, Copy, Default, PartialEq)]
pub struct Input;

impl SecretMode for Stored {
    type Repr = Ciphertext;
    type Optional = Option<Ciphertext>;

    #[inline]
    fn optional_into_repr(optional: Self::Optional) -> Option<Self::Repr> {
        optional
    }

    #[inline]
    fn optional_from_repr(repr: Option<Self::Repr>) -> Self::Optional {
        repr
    }
}

impl SecretMode for Plain {
    type Repr = compact_str::CompactString;
    type Optional = Option<compact_str::CompactString>;

    #[inline]
    fn optional_into_repr(optional: Self::Optional) -> Option<Self::Repr> {
        optional
    }

    #[inline]
    fn optional_from_repr(repr: Option<Self::Repr>) -> Self::Optional {
        repr
    }

    #[inline]
    fn validate_num_chars(repr: &Self::Repr, min: usize, max: usize) -> Result<(), garde::Error> {
        garde::rules::length::chars::Chars::validate_num_chars(repr, min, max)
    }

    #[inline]
    fn validate_optional_num_chars(
        optional: &Self::Optional,
        min: usize,
        max: usize,
    ) -> Result<(), garde::Error> {
        garde::rules::length::chars::Chars::validate_num_chars(optional, min, max)
    }
}

impl SecretMode for View {
    type Repr = SecretSet;
    type Optional = Option<SecretSet>;

    #[inline]
    fn optional_into_repr(optional: Self::Optional) -> Option<Self::Repr> {
        optional
    }

    #[inline]
    fn optional_from_repr(repr: Option<Self::Repr>) -> Self::Optional {
        repr
    }
}

impl SecretMode for Input {
    type Repr = Option<compact_str::CompactString>;
    type Optional = SecretPatch;

    #[inline]
    fn optional_into_repr(optional: Self::Optional) -> Option<Self::Repr> {
        match optional {
            SecretPatch::Set(value) => Some(Some(value)),
            SecretPatch::Keep | SecretPatch::Clear => None,
        }
    }

    #[inline]
    fn optional_from_repr(repr: Option<Self::Repr>) -> Self::Optional {
        match repr {
            Some(Some(value)) => SecretPatch::Set(value),
            _ => SecretPatch::Keep,
        }
    }

    #[inline]
    fn validate_num_chars(repr: &Self::Repr, min: usize, max: usize) -> Result<(), garde::Error> {
        garde::rules::length::chars::Chars::validate_num_chars(repr, min, max)
    }

    #[inline]
    fn validate_optional_num_chars(
        optional: &Self::Optional,
        min: usize,
        max: usize,
    ) -> Result<(), garde::Error> {
        match optional {
            SecretPatch::Set(value) => {
                garde::rules::length::chars::Chars::validate_num_chars(value, min, max)
            }
            SecretPatch::Keep | SecretPatch::Clear => Ok(()),
        }
    }
}

/// Base64 ciphertext. Also reads older z-base32 values and never-encrypted plaintext.
#[derive(Clone, PartialEq, Serialize, Deserialize)]
#[serde(transparent)]
pub struct Ciphertext(compact_str::CompactString);

impl Ciphertext {
    /// For secrets kept outside a serde derived struct.
    #[inline]
    pub fn from_stored(value: impl Into<compact_str::CompactString>) -> Self {
        Self(value.into())
    }

    #[inline]
    pub fn as_stored(&self) -> &str {
        &self.0
    }

    /// Matching a ciphertext shape picks the decoder, so a later decrypt failure is a real error
    /// (wrong key, corruption) and not a guess.
    #[inline]
    fn is_layout(bytes: &[u8]) -> bool {
        crate::crypt::EncryptionKey::is_ciphertext(bytes)
    }

    fn decode(&self) -> Option<Vec<u8>> {
        BASE64_ENGINE
            .decode(&*self.0)
            .ok()
            .filter(|bytes| Self::is_layout(bytes))
            .or_else(|| {
                base32::decode(base32::Alphabet::Z, &self.0).filter(|bytes| Self::is_layout(bytes))
            })
    }
}

/// Serializes as `true`, so a response can say a secret is set without holding it.
#[derive(Clone, Copy, PartialEq)]
pub struct SecretSet;

impl Serialize for SecretSet {
    fn serialize<S: serde::Serializer>(&self, serializer: S) -> Result<S::Ok, S::Error> {
        serializer.serialize_bool(true)
    }
}

impl<'de> Deserialize<'de> for SecretSet {
    fn deserialize<D: serde::Deserializer<'de>>(deserializer: D) -> Result<Self, D::Error> {
        match bool::deserialize(deserializer)? {
            true => Ok(Self),
            false => Err(serde::de::Error::custom("a set secret is always `true`")),
        }
    }
}

impl utoipa::PartialSchema for SecretSet {
    fn schema() -> utoipa::openapi::RefOr<utoipa::openapi::schema::Schema> {
        utoipa::openapi::ObjectBuilder::new()
            .schema_type(utoipa::openapi::schema::Type::Boolean)
            .enum_values(Some([true]))
            .description(Some("The secret is set. Its value is never returned."))
            .into()
    }
}

impl utoipa::ToSchema for SecretSet {}

#[derive(Clone, Default, PartialEq)]
pub enum SecretPatch {
    #[default]
    Keep,
    Clear,
    Set(compact_str::CompactString),
}

impl Serialize for SecretPatch {
    fn serialize<S: serde::Serializer>(&self, serializer: S) -> Result<S::Ok, S::Error> {
        match self {
            SecretPatch::Set(value) => serializer.serialize_some(value),
            SecretPatch::Keep | SecretPatch::Clear => serializer.serialize_none(),
        }
    }
}

impl<'de> Deserialize<'de> for SecretPatch {
    fn deserialize<D: serde::Deserializer<'de>>(deserializer: D) -> Result<Self, D::Error> {
        Ok(
            match Option::<compact_str::CompactString>::deserialize(deserializer)? {
                Some(value) => SecretPatch::Set(value),
                None => SecretPatch::Clear,
            },
        )
    }
}

#[derive(Clone, PartialEq)]
pub struct Secret<M: SecretMode>(M::Repr);

impl<M: SecretMode> Serialize for Secret<M> {
    #[inline]
    fn serialize<S: serde::Serializer>(&self, serializer: S) -> Result<S::Ok, S::Error> {
        self.0.serialize(serializer)
    }
}

impl<'de, M: SecretMode> Deserialize<'de> for Secret<M> {
    #[inline]
    fn deserialize<D: serde::Deserializer<'de>>(deserializer: D) -> Result<Self, D::Error> {
        M::Repr::deserialize(deserializer).map(Self)
    }
}

impl<M: SecretMode> garde::rules::length::chars::Chars for Secret<M> {
    #[inline]
    fn validate_num_chars(&self, min: usize, max: usize) -> Result<(), garde::Error> {
        M::validate_num_chars(&self.0, min, max)
    }
}

impl Secret<Stored> {
    #[inline]
    pub fn from_stored(value: Ciphertext) -> Self {
        Self(value)
    }

    #[inline]
    pub fn into_stored(self) -> Ciphertext {
        self.0
    }
}

impl Secret<Plain> {
    #[inline]
    pub fn new(value: impl Into<compact_str::CompactString>) -> Self {
        Self(value.into())
    }

    #[inline]
    pub fn expose(&self) -> &str {
        &self.0
    }

    #[inline]
    pub fn into_exposed(self) -> compact_str::CompactString {
        self.0
    }
}

impl Secret<Input> {
    #[inline]
    pub fn set(value: impl Into<compact_str::CompactString>) -> Self {
        Self(Some(value.into()))
    }

    #[inline]
    pub fn keep() -> Self {
        Self(None)
    }
}

/// A secret that may be unset. See [`SecretPatch`] for what a request can ask of it.
#[derive(Clone, PartialEq)]
pub struct OptionalSecret<M: SecretMode>(M::Optional);

impl<M: SecretMode> Default for OptionalSecret<M> {
    #[inline]
    fn default() -> Self {
        Self(M::Optional::default())
    }
}

impl<M: SecretMode> Serialize for OptionalSecret<M> {
    #[inline]
    fn serialize<S: serde::Serializer>(&self, serializer: S) -> Result<S::Ok, S::Error> {
        self.0.serialize(serializer)
    }
}

impl<'de, M: SecretMode> Deserialize<'de> for OptionalSecret<M> {
    #[inline]
    fn deserialize<D: serde::Deserializer<'de>>(deserializer: D) -> Result<Self, D::Error> {
        M::Optional::deserialize(deserializer).map(Self)
    }
}

impl<M: SecretMode> garde::rules::length::chars::Chars for OptionalSecret<M> {
    #[inline]
    fn validate_num_chars(&self, min: usize, max: usize) -> Result<(), garde::Error> {
        M::validate_optional_num_chars(&self.0, min, max)
    }
}

impl OptionalSecret<Stored> {
    #[inline]
    pub fn from_stored(value: Option<Ciphertext>) -> Self {
        Self(value)
    }

    #[inline]
    pub fn into_stored(self) -> Option<Ciphertext> {
        self.0
    }
}

impl OptionalSecret<Plain> {
    #[inline]
    pub fn new(value: Option<impl Into<compact_str::CompactString>>) -> Self {
        Self(value.map(Into::into))
    }

    #[inline]
    pub fn expose(&self) -> Option<&str> {
        self.0.as_deref()
    }

    #[inline]
    pub fn into_exposed(self) -> Option<compact_str::CompactString> {
        self.0
    }
}

impl OptionalSecret<View> {
    #[inline]
    pub fn is_set(&self) -> bool {
        self.0.is_some()
    }
}

impl OptionalSecret<Input> {
    #[inline]
    pub fn patch(patch: SecretPatch) -> Self {
        Self(patch)
    }

    #[inline]
    pub fn into_patch(self) -> SecretPatch {
        self.0
    }
}

#[async_trait::async_trait]
pub trait SecretMapper<From: SecretMode, To: SecretMode>: Send + Sync {
    async fn map(&self, value: From::Repr) -> Result<To::Repr, anyhow::Error>;
}

/// Rebuilds a value in another [`SecretMode`], passing every secret through a [`SecretMapper`].
#[async_trait::async_trait]
pub trait MapSecrets<From: SecretMode>: Sized + Send {
    type Mapped<To: SecretMode>: Send;

    async fn map_secrets<To: SecretMode, F: SecretMapper<From, To>>(
        self,
        mapper: &F,
    ) -> Result<Self::Mapped<To>, anyhow::Error>;
}

#[async_trait::async_trait]
impl<From: SecretMode> MapSecrets<From> for Secret<From> {
    type Mapped<To: SecretMode> = Secret<To>;

    #[inline]
    async fn map_secrets<To: SecretMode, F: SecretMapper<From, To>>(
        self,
        mapper: &F,
    ) -> Result<Secret<To>, anyhow::Error> {
        mapper.map(self.0).await.map(Secret)
    }
}

#[async_trait::async_trait]
impl<From: SecretMode> MapSecrets<From> for OptionalSecret<From> {
    type Mapped<To: SecretMode> = OptionalSecret<To>;

    #[inline]
    async fn map_secrets<To: SecretMode, F: SecretMapper<From, To>>(
        self,
        mapper: &F,
    ) -> Result<OptionalSecret<To>, anyhow::Error> {
        let mapped = match From::optional_into_repr(self.0) {
            Some(value) => Some(mapper.map(value).await?),
            None => None,
        };

        Ok(OptionalSecret(To::optional_from_repr(mapped)))
    }
}

#[async_trait::async_trait]
impl<From: SecretMode, T: MapSecrets<From>> MapSecrets<From> for Option<T> {
    type Mapped<To: SecretMode> = Option<T::Mapped<To>>;

    async fn map_secrets<To: SecretMode, F: SecretMapper<From, To>>(
        self,
        mapper: &F,
    ) -> Result<Self::Mapped<To>, anyhow::Error> {
        match self {
            Some(value) => Ok(Some(value.map_secrets(mapper).await?)),
            None => Ok(None),
        }
    }
}

#[async_trait::async_trait]
impl<From: SecretMode, T: MapSecrets<From>> MapSecrets<From> for Vec<T> {
    type Mapped<To: SecretMode> = Vec<T::Mapped<To>>;

    async fn map_secrets<To: SecretMode, F: SecretMapper<From, To>>(
        self,
        mapper: &F,
    ) -> Result<Self::Mapped<To>, anyhow::Error> {
        let mut mapped = Vec::with_capacity(self.len());
        for value in self {
            mapped.push(value.map_secrets(mapper).await?);
        }

        Ok(mapped)
    }
}

#[async_trait::async_trait]
impl<From: SecretMode, K: std::hash::Hash + Eq + Send, T: MapSecrets<From>> MapSecrets<From>
    for indexmap::IndexMap<K, T>
{
    type Mapped<To: SecretMode> = indexmap::IndexMap<K, T::Mapped<To>>;

    async fn map_secrets<To: SecretMode, F: SecretMapper<From, To>>(
        self,
        mapper: &F,
    ) -> Result<Self::Mapped<To>, anyhow::Error> {
        let mut mapped = indexmap::IndexMap::with_capacity(self.len());
        for (key, value) in self {
            mapped.insert(key, value.map_secrets(mapper).await?);
        }

        Ok(mapped)
    }
}

struct Encrypt<'a>(&'a crate::database::Database);

#[async_trait::async_trait]
impl SecretMapper<Plain, Stored> for Encrypt<'_> {
    async fn map(&self, value: compact_str::CompactString) -> Result<Ciphertext, anyhow::Error> {
        Ok(Ciphertext(self.0.encrypt_base64(value).await?))
    }
}

struct Decrypt<'a>(&'a crate::database::Database);

#[async_trait::async_trait]
impl SecretMapper<Stored, Plain> for Decrypt<'_> {
    async fn map(&self, value: Ciphertext) -> Result<compact_str::CompactString, anyhow::Error> {
        match value.decode() {
            Some(decoded) => self.0.decrypt(decoded).await,
            None => Ok(value.0),
        }
    }
}

#[async_trait::async_trait]
pub trait StoredSecrets: MapSecrets<Stored> {
    #[inline]
    async fn decrypt(
        self,
        database: &crate::database::Database,
    ) -> Result<Self::Mapped<Plain>, anyhow::Error> {
        self.map_secrets(&Decrypt(database)).await
    }
}

impl<T: MapSecrets<Stored>> StoredSecrets for T {}

#[async_trait::async_trait]
pub trait PlainSecrets: MapSecrets<Plain> {
    #[inline]
    async fn encrypt(
        self,
        database: &crate::database::Database,
    ) -> Result<Self::Mapped<Stored>, anyhow::Error> {
        self.map_secrets(&Encrypt(database)).await
    }
}

impl<T: MapSecrets<Plain>> PlainSecrets for T {}

pub trait ViewSecrets<From: SecretMode>: MapSecrets<From> {
    fn view(self) -> Self::Mapped<View>;
}

impl ViewSecrets<Stored> for Secret<Stored> {
    #[inline]
    fn view(self) -> Secret<View> {
        Secret(SecretSet)
    }
}

impl ViewSecrets<Plain> for Secret<Plain> {
    #[inline]
    fn view(self) -> Secret<View> {
        Secret(SecretSet)
    }
}

impl ViewSecrets<Stored> for OptionalSecret<Stored> {
    #[inline]
    fn view(self) -> OptionalSecret<View> {
        OptionalSecret(self.0.map(|_| SecretSet))
    }
}

impl ViewSecrets<Plain> for OptionalSecret<Plain> {
    #[inline]
    fn view(self) -> OptionalSecret<View> {
        OptionalSecret(self.0.map(|_| SecretSet))
    }
}

impl<From: SecretMode, T: ViewSecrets<From>> ViewSecrets<From> for Option<T> {
    #[inline]
    fn view(self) -> Self::Mapped<View> {
        self.map(ViewSecrets::view)
    }
}

impl<From: SecretMode, T: ViewSecrets<From>> ViewSecrets<From> for Vec<T> {
    #[inline]
    fn view(self) -> Self::Mapped<View> {
        self.into_iter().map(ViewSecrets::view).collect()
    }
}

impl<From: SecretMode, K: std::hash::Hash + Eq + Send, T: ViewSecrets<From>> ViewSecrets<From>
    for indexmap::IndexMap<K, T>
{
    #[inline]
    fn view(self) -> Self::Mapped<View> {
        self.into_iter()
            .map(|(key, value)| (key, value.view()))
            .collect()
    }
}

/// Whether two URLs reach the same scheme, host and port, for `#[secrets(endpoint = ...)]`.
pub fn same_url_origin(a: &str, b: &str) -> bool {
    match (reqwest::Url::parse(a), reqwest::Url::parse(b)) {
        (Ok(a), Ok(b)) => {
            a.scheme() == b.scheme()
                && a.port_or_known_default() == b.port_or_known_default()
                && a.host_str()
                    .zip(b.host_str())
                    .is_some_and(|(a, b)| a.eq_ignore_ascii_case(b))
        }
        _ => false,
    }
}

/// A secret left out of a request with nothing stored to fall back on.
#[derive(Debug)]
pub struct SecretRequired {
    path: Vec<compact_str::CompactString>,
}

impl SecretRequired {
    #[inline]
    pub fn new() -> Self {
        Self { path: Vec::new() }
    }

    #[inline]
    pub fn at(mut self, segment: impl Into<compact_str::CompactString>) -> Self {
        self.path.insert(0, segment.into());
        self
    }
}

impl Default for SecretRequired {
    #[inline]
    fn default() -> Self {
        Self::new()
    }
}

impl std::fmt::Display for SecretRequired {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        write!(f, "{}: secret required", self.path.join("."))
    }
}

impl From<SecretRequired> for garde::Report {
    fn from(value: SecretRequired) -> Self {
        let mut path = garde::Path::empty();
        for segment in &value.path {
            path = path.join(segment.as_str());
        }

        let mut report = garde::Report::new();
        report.append(path, garde::Error::new("secret required"));
        report
    }
}

impl From<SecretRequired> for crate::database::DatabaseError {
    #[inline]
    fn from(value: SecretRequired) -> Self {
        Self::Validation(value.into())
    }
}

pub trait ResolveSecrets: Sized {
    type Resolved;

    fn resolve(self, stored: Option<Self::Resolved>) -> Result<Self::Resolved, SecretRequired>;
}

impl ResolveSecrets for Secret<Input> {
    type Resolved = Secret<Plain>;

    #[inline]
    fn resolve(self, stored: Option<Secret<Plain>>) -> Result<Secret<Plain>, SecretRequired> {
        match (self.0, stored) {
            (Some(value), _) => Ok(Secret(value)),
            (None, Some(stored)) => Ok(stored),
            (None, None) => Err(SecretRequired::new()),
        }
    }
}

impl ResolveSecrets for OptionalSecret<Input> {
    type Resolved = OptionalSecret<Plain>;

    #[inline]
    fn resolve(
        self,
        stored: Option<OptionalSecret<Plain>>,
    ) -> Result<OptionalSecret<Plain>, SecretRequired> {
        Ok(match self.0 {
            SecretPatch::Keep => stored.unwrap_or_default(),
            SecretPatch::Clear => OptionalSecret(None),
            SecretPatch::Set(value) => OptionalSecret(Some(value)),
        })
    }
}

impl<T: ResolveSecrets> ResolveSecrets for Option<T> {
    type Resolved = Option<T::Resolved>;

    #[inline]
    fn resolve(self, stored: Option<Self::Resolved>) -> Result<Self::Resolved, SecretRequired> {
        match self {
            Some(value) => value.resolve(stored.flatten()).map(Some),
            None => Ok(None),
        }
    }
}

impl<K: std::hash::Hash + Eq + AsRef<str>, T: ResolveSecrets> ResolveSecrets
    for indexmap::IndexMap<K, T>
{
    type Resolved = indexmap::IndexMap<K, T::Resolved>;

    fn resolve(self, stored: Option<Self::Resolved>) -> Result<Self::Resolved, SecretRequired> {
        let mut stored = stored.unwrap_or_default();

        let mut resolved = indexmap::IndexMap::with_capacity(self.len());
        for (key, value) in self {
            let previous = stored.swap_remove(&key);
            match value.resolve(previous) {
                Ok(value) => {
                    resolved.insert(key, value);
                }
                Err(err) => return Err(err.at(key.as_ref())),
            }
        }

        Ok(resolved)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use compact_str::CompactString;
    use garde::Validate;
    use indexmap::IndexMap;
    use serde_json::json;

    #[secrets]
    #[derive(utoipa::ToSchema, Serialize, Deserialize, Validate, Clone)]
    struct Creds<M: SecretMode> {
        #[garde(skip)]
        name: CompactString,
        #[garde(length(chars, min = 2, max = 4))]
        key: Secret<M>,
    }

    #[secrets]
    #[derive(Serialize, Deserialize, Clone)]
    #[serde(tag = "type", rename_all = "snake_case")]
    enum Auth<M: SecretMode> {
        Token {
            label: CompactString,
            token: Secret<M>,
        },
        Password {
            password: Secret<M>,
        },
    }

    #[secrets]
    #[derive(Serialize, Deserialize, Clone)]
    struct Config<M: SecretMode> {
        creds: Option<Creds<M>>,
        headers: IndexMap<CompactString, Secret<M>>,
        auth: Auth<M>,
    }

    #[secrets]
    #[derive(utoipa::ToSchema, Serialize, Deserialize, Validate, Clone)]
    struct Opt<M: SecretMode> {
        #[garde(length(chars, min = 2, max = 4))]
        token: OptionalSecret<M>,
        #[garde(skip)]
        #[serde(default)]
        extra: OptionalSecret<M>,
    }

    #[secrets]
    #[derive(Serialize, Deserialize, Clone)]
    struct Remote<M: SecretMode> {
        #[secrets(endpoint = same_url_origin)]
        url: CompactString,
        #[secrets(endpoint)]
        port: u16,
        key: Secret<M>,
        token: OptionalSecret<M>,
    }

    #[secrets]
    #[derive(Serialize, Deserialize, Clone)]
    struct Pinned<M: SecretMode> {
        #[secrets(endpoint = same_url_origin)]
        url: CompactString,
        key: Secret<M>,
        #[secrets(keep_on_endpoint_change)]
        fingerprint: OptionalSecret<M>,
    }

    #[secrets]
    #[derive(Serialize, Deserialize, Clone)]
    struct Parent<M: SecretMode> {
        remote: Option<Remote<M>>,
    }

    fn from_json<T: DeserializeOwned>(value: serde_json::Value) -> T {
        serde_json::from_value(value).unwrap()
    }

    fn to_json(value: impl Serialize) -> serde_json::Value {
        serde_json::to_value(value).unwrap()
    }

    fn stored_remote() -> Remote<Plain> {
        from_json(json!({
            "url": "https://example.com/a",
            "port": 22,
            "key": "k",
            "token": "t",
        }))
    }

    fn stored_pinned() -> Pinned<Plain> {
        from_json(json!({
            "url": "https://example.com",
            "key": "k",
            "fingerprint": "f",
        }))
    }

    fn ciphertext_layout(prefix: u64, data_len: usize) -> Vec<u8> {
        let mut bytes = prefix.to_le_bytes().to_vec();
        bytes.resize(8 + data_len + 44, 0);
        bytes
    }

    struct Upper;

    #[async_trait::async_trait]
    impl SecretMapper<Plain, Plain> for Upper {
        async fn map(&self, value: CompactString) -> Result<CompactString, anyhow::Error> {
            if value.starts_with("bad") {
                anyhow::bail!("{value}");
            }

            Ok(value.to_uppercase())
        }
    }

    struct Fail;

    #[async_trait::async_trait]
    impl SecretMapper<Plain, Plain> for Fail {
        async fn map(&self, _value: CompactString) -> Result<CompactString, anyhow::Error> {
            anyhow::bail!("called")
        }
    }

    // Secret<Input>
    #[test]
    fn input_treats_missing_and_null_as_keep_and_string_as_set() {
        for body in [json!({ "name": "n" }), json!({ "name": "n", "key": null })] {
            let creds: CredsInput = from_json(body);
            assert!(creds.key.resolve(None).is_err());
        }

        let creds: CredsInput = from_json(json!({ "name": "n", "key": "new" }));
        assert_eq!(
            creds
                .key
                .resolve(Some(Secret::new("old")))
                .unwrap()
                .expose(),
            "new"
        );

        assert!(serde_json::from_value::<Creds<Plain>>(json!({ "name": "n" })).is_err());
        assert!(serde_json::from_value::<Creds<Stored>>(json!({ "name": "n" })).is_err());
    }

    // Secret<View>
    #[test]
    fn view_serializes_set_secrets_as_true_and_only_accepts_true() {
        let stored: Config<Stored> = from_json(json!({
            "creds": { "name": "n", "key": "ciphertext" },
            "headers": { "x-b": "b", "x-a": "a" },
            "auth": { "type": "token", "label": "l", "token": "t" },
        }));

        let view = to_json(stored.view());
        assert_eq!(
            view,
            json!({
                "creds": { "name": "n", "key": true },
                "headers": { "x-b": true, "x-a": true },
                "auth": { "type": "token", "label": "l", "token": true },
            })
        );
        assert_eq!(
            view.as_object().unwrap()["headers"]
                .as_object()
                .unwrap()
                .keys()
                .collect::<Vec<_>>(),
            ["x-b", "x-a"]
        );

        assert!(serde_json::from_value::<Secret<View>>(json!(true)).is_ok());
        assert!(serde_json::from_value::<Secret<View>>(json!(false)).is_err());
        assert!(serde_json::from_value::<Secret<View>>(json!("x")).is_err());
    }

    // garde length(chars) on Secret<M>
    #[test]
    fn length_is_enforced_in_char_units_only_on_plaintext_modes() {
        let plain = |key: &str| from_json::<Creds<Plain>>(json!({ "name": "n", "key": key }));
        assert!(plain("a").validate().is_err());
        assert!(plain("abcde").validate().is_err());
        assert!(plain("abcd").validate().is_ok());
        assert!(plain("éééé").validate().is_ok());

        let input =
            |key: serde_json::Value| from_json::<CredsInput>(json!({ "name": "n", "key": key }));
        assert!(input(json!(null)).validate().is_ok());
        assert!(input(json!("a")).validate().is_err());
        assert!(input(json!("abcd")).validate().is_ok());

        let stored: Creds<Stored> = from_json(json!({ "name": "n", "key": "a" }));
        assert!(stored.validate().is_ok());
        let view: CredsView = from_json(json!({ "name": "n", "key": true }));
        assert!(view.validate().is_ok());
    }

    // ResolveSecrets
    #[test]
    fn option_none_drops_the_section_and_some_resolves_against_stored() {
        let stored = Some(Some(from_json::<Creds<Plain>>(
            json!({ "name": "old", "key": "kk" }),
        )));

        assert!(
            Option::<CredsInput>::None
                .resolve(stored.clone())
                .unwrap()
                .is_none()
        );

        let keep: Option<CredsInput> = from_json(json!({ "name": "new" }));
        assert_eq!(
            to_json(keep.clone().resolve(stored).unwrap()),
            json!({ "name": "new", "key": "kk" })
        );
        assert!(keep.clone().resolve(None).is_err());
        assert!(keep.resolve(Some(None)).is_err());
    }

    #[test]
    fn map_drops_missing_keys_keeps_stored_values_and_names_new_keys_in_errors() {
        let stored: IndexMap<CompactString, Secret<Plain>> =
            from_json(json!({ "a": "A", "b": "B" }));

        let input: IndexMap<CompactString, Secret<Input>> =
            from_json(json!({ "c": "C", "a": null }));
        assert_eq!(
            to_json(input.resolve(Some(stored.clone())).unwrap()),
            json!({ "c": "C", "a": "A" })
        );

        let input: IndexMap<CompactString, Secret<Input>> = from_json(json!({ "d": null }));
        assert_eq!(
            input.resolve(Some(stored)).err().unwrap().to_string(),
            "d: secret required"
        );
    }

    #[test]
    fn derived_types_pass_non_secrets_from_input_and_treat_other_variants_as_unset() {
        let stored: Config<Plain> = from_json(json!({
            "creds": { "name": "old", "key": "kk" },
            "headers": { "h": "H" },
            "auth": { "type": "token", "label": "old", "token": "T" },
        }));

        let input: ConfigInput = from_json(json!({
            "creds": { "name": "new" },
            "headers": { "h": null },
            "auth": { "type": "token", "label": "new" },
        }));
        assert_eq!(
            to_json(input.resolve(Some(stored.clone())).unwrap()),
            json!({
                "creds": { "name": "new", "key": "kk" },
                "headers": { "h": "H" },
                "auth": { "type": "token", "label": "new", "token": "T" },
            })
        );

        let input: ConfigInput = from_json(json!({
            "creds": null,
            "headers": {},
            "auth": { "type": "password" },
        }));
        assert_eq!(
            input
                .resolve(Some(stored.clone()))
                .err()
                .unwrap()
                .to_string(),
            "auth.password: secret required"
        );

        let input: ConfigInput = from_json(json!({
            "creds": null,
            "headers": { "x": null },
            "auth": { "type": "password", "password": "P" },
        }));
        assert_eq!(
            input.resolve(Some(stored)).err().unwrap().to_string(),
            "headers.x: secret required"
        );
    }

    // SecretRequired
    #[test]
    fn secret_required_prefixes_outermost_first_and_converts_to_a_report() {
        let error = SecretRequired::new().at("b").at("a");
        assert_eq!(error.to_string(), "a.b: secret required");

        let report: garde::Report = SecretRequired::new().at("b").at("a").into();
        let errors = report.into_inner();
        assert_eq!(errors.len(), 1);
        assert_eq!(errors[0].0.to_string(), "a.b");
        assert_eq!(errors[0].1.message(), "secret required");

        assert!(matches!(
            crate::database::DatabaseError::from(error),
            crate::database::DatabaseError::Validation(_)
        ));
    }

    // MapSecrets
    #[tokio::test]
    async fn map_secrets_maps_every_secret_and_moves_the_rest() {
        let config: Config<Plain> = from_json(json!({
            "creds": { "name": "n", "key": "k" },
            "headers": { "z": "z", "a": "a" },
            "auth": { "type": "token", "label": "l", "token": "t" },
        }));

        let mapped = to_json(config.map_secrets(&Upper).await.unwrap());
        assert_eq!(
            mapped,
            json!({
                "creds": { "name": "n", "key": "K" },
                "headers": { "z": "Z", "a": "A" },
                "auth": { "type": "token", "label": "l", "token": "T" },
            })
        );
        assert_eq!(
            mapped["headers"]
                .as_object()
                .unwrap()
                .keys()
                .collect::<Vec<_>>(),
            ["z", "a"]
        );

        let list: Vec<Secret<Plain>> = from_json(json!(["ok", "bad1", "bad2"]));
        assert_eq!(
            list.map_secrets(&Upper).await.err().unwrap().to_string(),
            "bad1"
        );
    }

    // #[secrets] schemas
    #[test]
    fn view_and_input_schemas_have_distinct_names() {
        assert_eq!(<CredsView as utoipa::ToSchema>::name(), "Creds");
        assert_eq!(<CredsInput as utoipa::ToSchema>::name(), "CredsInput");
    }

    // OptionalSecret<Input>
    #[test]
    fn optional_input_is_tri_state_and_resolves_infallibly() {
        let stored = || Some(OptionalSecret::<Plain>::new(Some("old")));
        let resolve = |body: serde_json::Value, stored: Option<OptionalSecret<Plain>>| {
            from_json::<OptInput>(body)
                .token
                .resolve(stored)
                .unwrap()
                .into_exposed()
        };

        assert_eq!(resolve(json!({}), stored()).as_deref(), Some("old"));
        assert_eq!(resolve(json!({}), None), None);
        assert_eq!(resolve(json!({ "token": null }), stored()), None);
        assert_eq!(
            resolve(json!({ "token": "new" }), stored()).as_deref(),
            Some("new")
        );

        let input: OptInput = from_json(json!({ "token": "new" }));
        assert!(matches!(input.extra.into_patch(), SecretPatch::Keep));
        assert!(matches!(input.token.into_patch(), SecretPatch::Set(v) if v == "new"));
        let input: OptInput = from_json(json!({ "extra": null }));
        assert!(matches!(input.extra.into_patch(), SecretPatch::Clear));

        assert_eq!(
            to_json(OptionalSecret::<Input>::patch(SecretPatch::Set("v".into()))),
            json!("v")
        );
        assert_eq!(
            to_json(OptionalSecret::<Input>::patch(SecretPatch::Clear)),
            json!(null)
        );
        assert_eq!(
            to_json(OptionalSecret::<Input>::patch(SecretPatch::Keep)),
            json!(null)
        );

        let plain: Opt<Plain> = from_json(json!({}));
        assert_eq!(plain.token.expose(), None);
        assert_eq!(plain.extra.expose(), None);
    }

    // OptionalSecret<View>
    #[test]
    fn optional_view_serializes_set_as_true_and_unset_as_null() {
        let plain = Opt::<Plain> {
            token: OptionalSecret::new(Some("t")),
            extra: OptionalSecret::new(None::<&str>),
        };
        assert_eq!(
            to_json(plain.view()),
            json!({ "token": true, "extra": null })
        );

        let stored = Opt::<Stored> {
            token: OptionalSecret::from_stored(None),
            extra: OptionalSecret::from_stored(Some(Ciphertext::from_stored("c"))),
        };
        let view = stored.view();
        assert!(!view.token.is_set());
        assert!(view.extra.is_set());
        assert_eq!(to_json(view), json!({ "token": null, "extra": true }));

        assert!(serde_json::from_value::<OptionalSecret<View>>(json!(null)).is_ok());
        assert!(serde_json::from_value::<OptionalSecret<View>>(json!(false)).is_err());
    }

    // garde length(chars) on OptionalSecret<M>
    #[test]
    fn optional_length_is_enforced_only_on_present_plaintext() {
        let plain = |token: serde_json::Value| from_json::<Opt<Plain>>(json!({ "token": token }));
        assert!(plain(json!(null)).validate().is_ok());
        assert!(plain(json!("a")).validate().is_err());
        assert!(plain(json!("abcd")).validate().is_ok());

        let input = |body: serde_json::Value| from_json::<OptInput>(body);
        assert!(input(json!({})).validate().is_ok());
        assert!(input(json!({ "token": null })).validate().is_ok());
        assert!(input(json!({ "token": "a" })).validate().is_err());
        assert!(input(json!({ "token": "abcde" })).validate().is_err());
        assert!(input(json!({ "token": "abcd" })).validate().is_ok());

        let stored: Opt<Stored> = from_json(json!({ "token": "a" }));
        assert!(stored.validate().is_ok());
        let view: OptView = from_json(json!({ "token": true }));
        assert!(view.validate().is_ok());
    }

    // MapSecrets for OptionalSecret
    #[tokio::test]
    async fn optional_map_skips_the_mapper_when_unset() {
        let none = OptionalSecret::<Plain>::new(None::<&str>);
        assert_eq!(none.map_secrets(&Fail).await.unwrap().expose(), None);

        let some = OptionalSecret::<Plain>::new(Some("k"));
        assert_eq!(
            some.clone().map_secrets(&Upper).await.unwrap().expose(),
            Some("K")
        );
        assert_eq!(
            some.map_secrets(&Fail).await.err().unwrap().to_string(),
            "called"
        );
    }

    // #[secrets] OptionalSecret schemas
    #[test]
    fn optional_fields_are_not_required_and_nullable() {
        assert_eq!(<OptView as utoipa::ToSchema>::name(), "Opt");
        assert_eq!(<OptInput as utoipa::ToSchema>::name(), "OptInput");

        for schema in [
            to_json(<OptView as utoipa::PartialSchema>::schema()),
            to_json(<OptInput as utoipa::PartialSchema>::schema()),
        ] {
            let required = schema.get("required").cloned().unwrap_or(json!([]));
            assert!(!required.as_array().unwrap().contains(&json!("token")));
            assert!(schema["properties"]["token"].to_string().contains("null"));
        }
    }

    // Ciphertext::is_layout
    #[test]
    fn is_layout_requires_the_length_prefix_to_match() {
        assert!(Ciphertext::is_layout(&ciphertext_layout(0, 0)));
        assert_eq!(ciphertext_layout(0, 0).len(), 52);
        assert!(Ciphertext::is_layout(&ciphertext_layout(5, 5)));
        assert!(!Ciphertext::is_layout(&ciphertext_layout(4, 5)));
        assert!(!Ciphertext::is_layout(&ciphertext_layout(6, 5)));
        assert!(!Ciphertext::is_layout(&ciphertext_layout(0, 0)[..51]));
        assert!(!Ciphertext::is_layout(&[]));
        assert!(!Ciphertext::is_layout(&ciphertext_layout(u64::MAX, 0)));
    }

    #[test]
    fn is_layout_accepts_current_format_ciphertext() {
        let key = crate::crypt::EncryptionKey::new("test-encryption-key").unwrap();

        assert!(Ciphertext::is_layout(&key.encrypt(b"").unwrap()));
        assert!(Ciphertext::is_layout(&key.encrypt(b"hunter2").unwrap()));
    }

    // Ciphertext::decode
    #[test]
    fn decode_accepts_base64_or_zbase32_layouts_only() {
        let bytes = ciphertext_layout(5, 5);

        let base64 = BASE64_ENGINE.encode(&bytes);
        assert_eq!(
            Ciphertext::from_stored(base64).decode(),
            Some(bytes.clone())
        );

        let zbase32 = base32::encode(base32::Alphabet::Z, &bytes);
        assert_eq!(Ciphertext::from_stored(zbase32).decode(), Some(bytes));

        assert_eq!(Ciphertext::from_stored("hunter2").decode(), None);
        assert_eq!(
            Ciphertext::from_stored(BASE64_ENGINE.encode(ciphertext_layout(4, 5))).decode(),
            None
        );
    }

    #[test]
    fn decode_accepts_base64_or_zbase32_current_format_ciphertext() {
        let key = crate::crypt::EncryptionKey::new("test-encryption-key").unwrap();
        let bytes = key.encrypt(b"hunter2").unwrap();

        assert_eq!(
            Ciphertext::from_stored(BASE64_ENGINE.encode(&bytes)).decode(),
            Some(bytes.clone())
        );
        assert_eq!(
            Ciphertext::from_stored(base32::encode(base32::Alphabet::Z, &bytes)).decode(),
            Some(bytes)
        );
    }

    // #[secrets(endpoint)]
    #[test]
    fn endpoint_match_keeps_stored_secrets() {
        let input: RemoteInput =
            from_json(json!({ "url": "https://EXAMPLE.com/b?q=1", "port": 22 }));
        let resolved = input.resolve(Some(stored_remote())).unwrap();
        assert_eq!(resolved.key.expose(), "k");
        assert_eq!(resolved.token.expose(), Some("t"));
    }

    #[test]
    fn endpoint_host_change_drops_stored_secrets() {
        let input: RemoteInput = from_json(json!({ "url": "https://other.com/a", "port": 22 }));
        assert_eq!(
            input
                .resolve(Some(stored_remote()))
                .err()
                .unwrap()
                .to_string(),
            "key: secret required"
        );

        let input: RemoteInput =
            from_json(json!({ "url": "https://other.com/a", "port": 22, "key": "new" }));
        let resolved = input.resolve(Some(stored_remote())).unwrap();
        assert_eq!(resolved.key.expose(), "new");
        assert_eq!(resolved.token.expose(), None);
    }

    #[test]
    fn endpoint_port_change_alone_drops_stored_secrets() {
        let input: RemoteInput = from_json(json!({ "url": "https://example.com/a", "port": 23 }));
        assert_eq!(
            input
                .resolve(Some(stored_remote()))
                .err()
                .unwrap()
                .to_string(),
            "key: secret required"
        );
    }

    #[test]
    fn endpoint_inside_option_section_reports_the_nested_path() {
        let stored = Parent::<Plain> {
            remote: Some(stored_remote()),
        };
        let input: ParentInput =
            from_json(json!({ "remote": { "url": "https://other.com/a", "port": 22 } }));
        assert_eq!(
            input.resolve(Some(stored)).err().unwrap().to_string(),
            "remote.key: secret required"
        );
    }

    // #[secrets(keep_on_endpoint_change)]
    #[test]
    fn keep_on_endpoint_change_survives_while_unmarked_secrets_drop() {
        let input: PinnedInput = from_json(json!({ "url": "https://other.com" }));
        assert_eq!(
            input
                .resolve(Some(stored_pinned()))
                .err()
                .unwrap()
                .to_string(),
            "key: secret required"
        );

        let input: PinnedInput = from_json(json!({ "url": "https://other.com", "key": "new" }));
        let resolved = input.resolve(Some(stored_pinned())).unwrap();
        assert_eq!(resolved.key.expose(), "new");
        assert_eq!(resolved.fingerprint.expose(), Some("f"));
    }

    #[test]
    fn keep_on_endpoint_change_still_honours_explicit_input() {
        let input: PinnedInput =
            from_json(json!({ "url": "https://other.com", "key": "new", "fingerprint": null }));
        let resolved = input.resolve(Some(stored_pinned())).unwrap();
        assert_eq!(resolved.fingerprint.expose(), None);

        let input: PinnedInput =
            from_json(json!({ "url": "https://other.com", "key": "new", "fingerprint": "g" }));
        let resolved = input.resolve(Some(stored_pinned())).unwrap();
        assert_eq!(resolved.fingerprint.expose(), Some("g"));
    }

    #[test]
    fn keep_on_endpoint_change_without_stored_value_stays_absent() {
        let input: PinnedInput = from_json(json!({ "url": "https://other.com", "key": "new" }));
        let resolved = input.resolve(None).unwrap();
        assert_eq!(resolved.fingerprint.expose(), None);
    }

    // same_url_origin
    #[test]
    fn same_url_origin_compares_scheme_host_and_effective_port() {
        assert!(same_url_origin("https://h", "https://h:443"));
        assert!(same_url_origin("http://h/a?b", "http://u:p@H:80/c"));
        assert!(!same_url_origin("http://h", "https://h"));
        assert!(!same_url_origin("https://h:8443", "https://h"));
        assert!(!same_url_origin("https://h", "https://g"));
        assert!(!same_url_origin("not a url", "not a url"));
        assert!(!same_url_origin("https://h", ""));
    }
}
