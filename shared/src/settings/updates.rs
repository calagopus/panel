use super::{
    ExtensionSettings, SettingsDeserializeExt, SettingsDeserializer, SettingsSerializeExt,
    SettingsSerializer, decrypt_optional_raw_setting, encrypt_optional_raw_setting,
};
use crate::{
    models::user::PermissionManager,
    prelude::StringExt,
    secret::{OptionalSecret, Plain, SecretMode, secrets},
};
use garde::Validate;
use serde::{Deserialize, Serialize};
use utoipa::ToSchema;

#[secrets]
#[derive(Clone, ToSchema, Validate, Serialize, Deserialize)]
pub struct AppSettingsUpdates<M: SecretMode = Plain> {
    #[garde(length(chars, min = 1, max = 1024))]
    pub wings_release_token: OptionalSecret<M>,
    #[garde(length(chars, min = 1, max = 1024))]
    pub db_agent_release_token: OptionalSecret<M>,
}

impl AppSettingsUpdates {
    pub fn wings_release_token_for(
        &self,
        permissions: &PermissionManager,
    ) -> Option<compact_str::CompactString> {
        Self::release_token_for(&self.wings_release_token, permissions)
    }

    pub fn db_agent_release_token_for(
        &self,
        permissions: &PermissionManager,
    ) -> Option<compact_str::CompactString> {
        Self::release_token_for(&self.db_agent_release_token, permissions)
    }

    fn release_token_for(
        token: &OptionalSecret<Plain>,
        permissions: &PermissionManager,
    ) -> Option<compact_str::CompactString> {
        if permissions.has_admin_permission("settings.read").is_ok() {
            token.expose().map(Into::into)
        } else {
            None
        }
    }
}

#[async_trait::async_trait]
impl SettingsSerializeExt for AppSettingsUpdates {
    async fn serialize(
        &self,
        serializer: SettingsSerializer,
    ) -> Result<SettingsSerializer, anyhow::Error> {
        let database = serializer.database.clone();

        Ok(serializer
            .write_raw_setting(
                "wings_release_token",
                encrypt_optional_raw_setting(&self.wings_release_token, &database).await?,
            )
            .write_raw_setting(
                "db_agent_release_token",
                encrypt_optional_raw_setting(&self.db_agent_release_token, &database).await?,
            ))
    }
}

impl AppSettingsUpdates {
    #[cfg(test)]
    pub fn mock() -> Self {
        Self {
            wings_release_token: OptionalSecret::default(),
            db_agent_release_token: OptionalSecret::default(),
        }
    }
}

pub struct AppSettingsUpdatesDeserializer;

#[async_trait::async_trait]
impl SettingsDeserializeExt for AppSettingsUpdatesDeserializer {
    async fn deserialize_boxed(
        &self,
        mut deserializer: SettingsDeserializer<'_>,
    ) -> Result<ExtensionSettings, anyhow::Error> {
        Ok(Box::new(AppSettingsUpdates {
            wings_release_token: decrypt_optional_raw_setting(
                deserializer
                    .take_raw_setting("wings_release_token")
                    .and_then(|s| s.into_optional()),
                &deserializer.database,
            )
            .await?,
            db_agent_release_token: decrypt_optional_raw_setting(
                deserializer
                    .take_raw_setting("db_agent_release_token")
                    .and_then(|s| s.into_optional()),
                &deserializer.database,
            )
            .await?,
        }))
    }
}
