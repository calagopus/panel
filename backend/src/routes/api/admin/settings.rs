use super::State;
use utoipa_axum::{router::OpenApiRouter, routes};

mod get {
    use serde::Serialize;
    use shared::{
        GetState,
        models::user::GetPermissionManager,
        response::{ApiResponse, ApiResponseResult},
    };
    use utoipa::ToSchema;

    #[derive(ToSchema, Serialize)]
    struct Response<'a> {
        #[schema(inline)]
        settings: shared::settings::AppSettingsView<'a>,
    }

    #[utoipa::path(get, path = "/", responses(
        (status = OK, body = inline(Response)),
    ))]
    pub async fn route(state: GetState, permissions: GetPermissionManager) -> ApiResponseResult {
        permissions.has_admin_permission("settings.read")?;

        let settings = state.settings.get().await?;

        ApiResponse::new_serialized(Response {
            settings: settings.view(),
        })
        .ok()
    }
}

mod put {
    use axum::http::StatusCode;
    use garde::Validate;
    use serde::{Deserialize, Serialize};
    use shared::{
        ApiError, GetState,
        database::DatabaseError,
        models::{
            admin_activity::GetAdminActivityLogger,
            admin_api_key::AdminApiKey,
            oauth_provider::OAuthProvider,
            server::TrashSettings,
            user::{GetPermissionManager, GetUser},
            user_api_key::UserApiKey,
            user_oauth_link::UserOAuthLink,
        },
        response::{ApiResponse, ApiResponseResult},
        secret::ResolveSecrets,
    };
    use utoipa::ToSchema;

    fn identity_settings(settings: &shared::settings::AppSettings) -> impl PartialEq + use<> {
        (
            settings.mail_mode.clone(),
            settings.storage_driver.clone(),
            settings.app.url.clone(),
            settings.app.additional_urls.clone(),
            settings.app.two_factor_requirement,
            settings.app.two_factor_accepted_methods.clone(),
            settings.app.email_two_factor_enabled,
            settings.app.password_login_enabled,
            settings.webauthn.rp_id.clone(),
            settings.webauthn.rp_origin.clone(),
            match &settings.captcha_provider {
                shared::settings::CaptchaProvider::Cap { api_url, .. } => Some(api_url.clone()),
                _ => None,
            },
        )
    }

    #[derive(ToSchema, Validate, Deserialize)]
    pub struct PayloadApp {
        #[garde(length(chars, min = 1, max = 64))]
        name: Option<compact_str::CompactString>,
        #[garde(length(chars, min = 1, max = 255))]
        icon: Option<compact_str::CompactString>,
        #[garde(length(chars, min = 1, max = 255))]
        #[serde(default, with = "::serde_with::rust::double_option")]
        icon_light: Option<Option<compact_str::CompactString>>,
        #[garde(length(chars, min = 1, max = 255))]
        #[serde(default, with = "::serde_with::rust::double_option")]
        banner: Option<Option<compact_str::CompactString>>,
        #[garde(length(chars, min = 1, max = 255))]
        #[serde(default, with = "::serde_with::rust::double_option")]
        banner_light: Option<Option<compact_str::CompactString>>,
        #[garde(url)]
        url: Option<compact_str::CompactString>,
        #[garde(length(max = 32), inner(inner(url)))]
        additional_urls: Option<Vec<compact_str::CompactString>>,
        #[garde(
            length(chars, min = 2, max = 15),
            inner(custom(shared::utils::validate_language))
        )]
        language: Option<compact_str::CompactString>,
        #[garde(skip)]
        two_factor_requirement: Option<shared::settings::app::TwoFactorRequirement>,
        #[garde(skip)]
        email_two_factor_enabled: Option<bool>,
        #[garde(skip)]
        two_factor_accepted_methods: Option<Vec<shared::settings::app::TwoFactorMethod>>,
        #[garde(skip)]
        email_verification_required: Option<bool>,
        #[garde(skip)]
        email_verification_required_for_credentials: Option<bool>,
        #[garde(length(chars, min = 1, max = 255))]
        session_cookie: Option<compact_str::CompactString>,
        #[garde(range(min = 60, max = 31536000))]
        session_duration_seconds: Option<u64>,
        #[garde(range(min = 60, max = 86400))]
        reauthentication_window_seconds: Option<u64>,
        #[garde(skip)]
        telemetry_enabled: Option<bool>,
        #[garde(skip)]
        registration_enabled: Option<bool>,
        #[garde(skip)]
        password_login_enabled: Option<bool>,
    }

    #[derive(ToSchema, Validate, Deserialize)]
    pub struct PayloadMetadata {
        #[garde(length(chars, min = 1, max = 320))]
        #[serde(default, with = "::serde_with::rust::double_option")]
        description: Option<Option<compact_str::CompactString>>,
        #[garde(pattern("^#[0-9a-fA-F]{6}$"))]
        theme_color: Option<compact_str::CompactString>,
        #[garde(length(chars, min = 1, max = 255))]
        #[serde(default, with = "::serde_with::rust::double_option")]
        og_image: Option<Option<compact_str::CompactString>>,
        #[garde(skip)]
        twitter_card: Option<shared::settings::metadata::TwitterCard>,
        #[garde(skip)]
        indexable: Option<bool>,
        #[garde(skip)]
        pwa_enabled: Option<bool>,
        #[garde(length(chars, min = 1, max = 64))]
        #[serde(default, with = "::serde_with::rust::double_option")]
        pwa_name: Option<Option<compact_str::CompactString>>,
        #[garde(length(chars, min = 1, max = 32))]
        #[serde(default, with = "::serde_with::rust::double_option")]
        pwa_short_name: Option<Option<compact_str::CompactString>>,
        #[garde(skip)]
        pwa_display: Option<shared::settings::metadata::PwaDisplay>,
        #[garde(pattern("^#[0-9a-fA-F]{6}$"))]
        pwa_background_color: Option<compact_str::CompactString>,
        #[garde(length(max = 8), dive)]
        pwa_icons: Option<Vec<shared::settings::metadata::PwaIcon>>,
        #[garde(length(max = 8), dive)]
        pwa_screenshots: Option<Vec<shared::settings::metadata::PwaScreenshot>>,
        #[garde(length(max = 10), dive)]
        pwa_shortcuts: Option<Vec<shared::settings::metadata::PwaShortcut>>,
        #[garde(
            length(max = 10),
            inner(inner(length(chars, min = 1, max = 32), pattern("^[a-z0-9-]+$")))
        )]
        pwa_categories: Option<Vec<compact_str::CompactString>>,
    }

    #[derive(ToSchema, Validate, Deserialize)]
    pub struct PayloadWebauthn {
        #[garde(skip)]
        enabled: Option<bool>,
        #[garde(skip)]
        allow_discoverable: Option<bool>,

        #[garde(length(chars, min = 1, max = 255))]
        rp_id: Option<compact_str::CompactString>,
        #[garde(url)]
        rp_origin: Option<compact_str::CompactString>,

        #[garde(range(min = 30, max = 600))]
        #[schema(minimum = 30, maximum = 600)]
        authentication_timeout_seconds: Option<u64>,
        #[garde(range(min = 30, max = 600))]
        #[schema(minimum = 30, maximum = 600)]
        registration_timeout_seconds: Option<u64>,
    }

    #[derive(ToSchema, Validate, Deserialize)]
    pub struct PayloadServer {
        #[garde(skip)]
        max_file_manager_view_size: Option<u64>,
        #[garde(skip)]
        max_file_manager_content_search_size: Option<u64>,
        #[garde(skip)]
        max_file_manager_search_results: Option<u64>,
        #[garde(skip)]
        max_subuser_count: Option<u64>,
        #[garde(skip)]
        max_schedule_step_count: Option<u64>,
        #[garde(skip)]
        max_backup_group_count: Option<u64>,
        #[garde(skip)]
        max_firewall_rule_count: Option<u64>,
        #[garde(skip)]
        max_firewall_rule_source_count: Option<u64>,
        #[garde(skip)]
        max_tunnel_connection_count: Option<u64>,
        #[garde(skip)]
        max_tunnel_port_count: Option<u64>,
        #[garde(skip)]
        max_database_instance_database_count: Option<u64>,
        #[garde(skip)]
        max_database_instance_user_count: Option<u64>,

        #[garde(skip)]
        allow_overwriting_custom_docker_image: Option<bool>,
        #[garde(skip)]
        allow_viewing_installation_logs: Option<bool>,
        #[garde(skip)]
        allow_acknowledging_installation_failure: Option<bool>,
        #[garde(skip)]
        allow_viewing_transfer_progress: Option<bool>,

        #[garde(dive)]
        #[schema(inline)]
        trash: Option<TrashSettings>,
        #[garde(skip)]
        allow_changing_trash_settings: Option<bool>,

        #[garde(length(chars, min = 1, max = 255))]
        container_prelude: Option<compact_str::CompactString>,
    }

    #[derive(ToSchema, Validate, Deserialize)]
    pub struct PayloadUser {
        #[garde(skip)]
        max_server_group_count: Option<u64>,
        #[garde(skip)]
        max_api_key_count: Option<u64>,
        #[garde(skip)]
        max_command_snippet_count: Option<u64>,
        #[garde(skip)]
        max_security_key_count: Option<u64>,
        #[garde(skip)]
        max_ssh_key_count: Option<u64>,
        #[garde(skip)]
        max_settings_count: Option<u64>,
        #[garde(skip)]
        max_settings_value_bytes: Option<u64>,
        #[garde(skip)]
        max_team_count: Option<u64>,
        #[garde(skip)]
        max_team_member_count: Option<u64>,
        #[garde(skip)]
        max_team_preset_count: Option<u64>,

        #[garde(skip)]
        allow_changing_language: Option<bool>,
        #[garde(skip)]
        allow_changing_avatar: Option<bool>,
        #[garde(skip)]
        allow_creating_teams: Option<bool>,
        #[garde(skip)]
        allow_deleting_account: Option<bool>,

        #[garde(length(max = 100), dive)]
        #[schema(max_items = 100)]
        #[serde(default, with = "::serde_with::rust::double_option")]
        route_order: Option<Option<Vec<shared::settings::RouteOrderItem>>>,
    }

    #[derive(ToSchema, Validate, Deserialize)]
    pub struct PayloadActivity {
        #[garde(range(min = 1, max = 3650))]
        #[schema(minimum = 1, maximum = 3650)]
        admin_log_retention_days: Option<u16>,
        #[garde(range(min = 1))]
        #[schema(minimum = 1)]
        #[serde(default, with = "::serde_with::rust::double_option")]
        admin_log_retention_count: Option<Option<u64>>,
        #[garde(range(min = 1, max = 3650))]
        #[schema(minimum = 1, maximum = 3650)]
        user_log_retention_days: Option<u16>,
        #[garde(range(min = 1))]
        #[schema(minimum = 1)]
        #[serde(default, with = "::serde_with::rust::double_option")]
        user_log_retention_count: Option<Option<u64>>,
        #[garde(range(min = 1, max = 3650))]
        #[schema(minimum = 1, maximum = 3650)]
        team_log_retention_days: Option<u16>,
        #[garde(range(min = 1))]
        #[schema(minimum = 1)]
        #[serde(default, with = "::serde_with::rust::double_option")]
        team_log_retention_count: Option<Option<u64>>,
        #[garde(range(min = 1, max = 3650))]
        #[schema(minimum = 1, maximum = 3650)]
        server_log_retention_days: Option<u16>,
        #[garde(range(min = 1))]
        #[schema(minimum = 1)]
        #[serde(default, with = "::serde_with::rust::double_option")]
        server_log_retention_count: Option<Option<u64>>,

        #[garde(skip)]
        server_log_admin_activity: Option<bool>,
        #[garde(skip)]
        server_log_schedule_activity: Option<bool>,
        #[garde(skip)]
        server_hide_activity_ips: Option<shared::settings::activity::ActivityIpHiding>,
        #[garde(skip)]
        team_hide_activity_ips: Option<shared::settings::activity::ActivityIpHiding>,
    }

    #[derive(ToSchema, Validate, Deserialize)]
    pub struct PayloadRatelimits {
        #[garde(dive)]
        auth_register: Option<shared::settings::ratelimits::RatelimitConfiguration>,
        #[garde(dive)]
        auth_login: Option<shared::settings::ratelimits::RatelimitConfiguration>,
        #[garde(dive)]
        auth_login_checkpoint: Option<shared::settings::ratelimits::RatelimitConfiguration>,
        #[garde(dive)]
        auth_login_checkpoint_email: Option<shared::settings::ratelimits::RatelimitConfiguration>,
        #[garde(dive)]
        auth_login_security_key: Option<shared::settings::ratelimits::RatelimitConfiguration>,
        #[garde(dive)]
        auth_password_forgot: Option<shared::settings::ratelimits::RatelimitConfiguration>,
        #[garde(dive)]
        auth_password_reset: Option<shared::settings::ratelimits::RatelimitConfiguration>,
        #[garde(dive)]
        auth_email_verification: Option<shared::settings::ratelimits::RatelimitConfiguration>,
        #[garde(dive)]
        client: Option<shared::settings::ratelimits::RatelimitConfiguration>,
        #[garde(dive)]
        client_account_email_resend_verification:
            Option<shared::settings::ratelimits::RatelimitConfiguration>,
        #[garde(dive)]
        client_account_reauthentication:
            Option<shared::settings::ratelimits::RatelimitConfiguration>,
        #[garde(dive)]
        client_account_reauthentication_email:
            Option<shared::settings::ratelimits::RatelimitConfiguration>,
        #[garde(dive)]
        client_account_reauthentication_security_key:
            Option<shared::settings::ratelimits::RatelimitConfiguration>,
        #[garde(dive)]
        client_servers_backups_create: Option<shared::settings::ratelimits::RatelimitConfiguration>,
        #[garde(dive)]
        client_servers_files_pull: Option<shared::settings::ratelimits::RatelimitConfiguration>,
        #[garde(dive)]
        client_servers_files_pull_query:
            Option<shared::settings::ratelimits::RatelimitConfiguration>,
        #[garde(dive)]
        client_servers_subusers_create:
            Option<shared::settings::ratelimits::RatelimitConfiguration>,
        #[garde(dive)]
        client_teams_members_create: Option<shared::settings::ratelimits::RatelimitConfiguration>,
        #[garde(dive)]
        remote: Option<shared::settings::ratelimits::RatelimitConfiguration>,
        #[garde(dive)]
        remote_sftp_auth: Option<shared::settings::ratelimits::RatelimitConfiguration>,
        #[garde(dive)]
        remote_enroll: Option<shared::settings::ratelimits::RatelimitConfiguration>,
        #[garde(length(max = 256))]
        #[schema(value_type = Option<Vec<String>>)]
        exempt_ips: Option<Vec<sqlx::types::ipnetwork::IpNetwork>>,
        #[garde(length(max = 256))]
        exempt_api_keys: Option<Vec<uuid::Uuid>>,
    }

    #[derive(ToSchema, Validate, Deserialize)]
    pub struct PayloadApiDocs {
        #[garde(skip)]
        access: Option<shared::settings::api_docs::ApiDocsAccess>,
        #[garde(skip)]
        groups: Option<Vec<shared::settings::api_docs::ApiDocsGroup>>,
        #[garde(
            length(max = 128),
            inner(inner(length(chars, min = 1, max = 255))),
            custom(shared::settings::api_docs::validate_hidden_paths)
        )]
        hidden_paths: Option<Vec<compact_str::CompactString>>,
    }

    #[derive(ToSchema, Validate, Deserialize)]
    pub struct Payload {
        #[garde(skip)]
        #[serde(default, with = "::serde_with::rust::double_option")]
        oobe_step: Option<Option<compact_str::CompactString>>,

        #[garde(dive)]
        storage_driver: Option<shared::settings::StorageDriverInput>,
        #[garde(dive)]
        mail_mode: Option<shared::settings::MailModeInput>,
        #[garde(dive)]
        captcha_provider: Option<shared::settings::CaptchaProviderInput>,

        #[schema(inline)]
        #[garde(dive)]
        app: Option<PayloadApp>,
        #[schema(inline)]
        #[garde(dive)]
        metadata: Option<PayloadMetadata>,
        #[schema(inline)]
        #[garde(dive)]
        webauthn: Option<PayloadWebauthn>,
        #[schema(inline)]
        #[garde(dive)]
        server: Option<PayloadServer>,
        #[schema(inline)]
        #[garde(dive)]
        user: Option<PayloadUser>,
        #[schema(inline)]
        #[garde(dive)]
        activity: Option<PayloadActivity>,
        #[schema(inline)]
        #[garde(dive)]
        ratelimits: Option<PayloadRatelimits>,
        #[schema(inline)]
        #[garde(dive)]
        api_docs: Option<PayloadApiDocs>,
        #[garde(dive)]
        updates: Option<shared::settings::updates::AppSettingsUpdatesInput>,
    }

    #[derive(ToSchema, Serialize)]
    struct Response {}

    #[utoipa::path(put, path = "/", responses(
        (status = OK, body = inline(Response)),
        (status = BAD_REQUEST, body = ApiError),
    ), request_body = inline(Payload))]
    pub async fn route(
        state: GetState,
        permissions: GetPermissionManager,
        user: Option<GetUser>,
        activity_logger: GetAdminActivityLogger,
        shared::Payload(data): shared::Payload<Payload>,
    ) -> ApiResponseResult {
        if let Err(errors) = shared::utils::validate_data(&data) {
            return ApiResponse::new_serialized(ApiError::new_strings_value(errors))
                .with_status(StatusCode::BAD_REQUEST)
                .ok();
        }

        permissions.has_admin_permission("settings.update")?;

        if let Some(oobe_step) = data.oobe_step {
            state.settings.set_oobe_step(oobe_step).await?;
        }

        let mut settings = state.settings.get_mut().await?;
        let identity_settings_before = identity_settings(&settings);

        if let Some(storage_driver) = data.storage_driver {
            settings.storage_driver = storage_driver
                .resolve(Some(settings.storage_driver.clone()))
                .map_err(|err| DatabaseError::from(err.at("storage_driver")))?;
        }
        if let Some(mail_mode) = data.mail_mode {
            settings.mail_mode = mail_mode
                .resolve(Some(settings.mail_mode.clone()))
                .map_err(|err| DatabaseError::from(err.at("mail_mode")))?;
        }
        if let Some(captcha_provider) = data.captcha_provider {
            settings.captcha_provider = captcha_provider
                .resolve(Some(settings.captcha_provider.clone()))
                .map_err(|err| DatabaseError::from(err.at("captcha_provider")))?;
        }
        if let Some(app) = data.app {
            if let Some(name) = app.name {
                settings.app.name = name;
            }
            if let Some(icon) = app.icon {
                settings.app.icon = icon;
            }
            if let Some(icon_light) = app.icon_light {
                settings.app.icon_light = icon_light;
            }
            if let Some(banner) = app.banner {
                settings.app.banner = banner;
            }
            if let Some(banner_light) = app.banner_light {
                settings.app.banner_light = banner_light;
            }
            if let Some(url) = app.url {
                settings.app.url = url.trim_end_matches('/').into();
            }
            if let Some(additional_urls) = app.additional_urls {
                let mut deduped: Vec<compact_str::CompactString> = Vec::new();
                for url in additional_urls {
                    let url = url.trim_end_matches('/');
                    if url != settings.app.url && !deduped.iter().any(|u| u == url) {
                        deduped.push(url.into());
                    }
                }

                settings.app.additional_urls = deduped;
            }
            if let Some(language) = app.language {
                settings.app.language = language;
            }
            if let Some(two_factor_requirement) = app.two_factor_requirement {
                settings.app.two_factor_requirement = two_factor_requirement;
            }
            if let Some(email_two_factor_enabled) = app.email_two_factor_enabled {
                settings.app.email_two_factor_enabled = email_two_factor_enabled;
            }
            if let Some(two_factor_accepted_methods) = app.two_factor_accepted_methods {
                let mut deduped: Vec<shared::settings::app::TwoFactorMethod> = Vec::new();
                for method in two_factor_accepted_methods {
                    if !deduped.contains(&method) {
                        deduped.push(method);
                    }
                }

                settings.app.two_factor_accepted_methods = deduped;
            }
            if let Some(email_verification_required) = app.email_verification_required {
                settings.app.email_verification_required = email_verification_required;
            }
            if let Some(email_verification_required_for_credentials) =
                app.email_verification_required_for_credentials
            {
                settings.app.email_verification_required_for_credentials =
                    email_verification_required_for_credentials;
            }
            if let Some(session_cookie) = app.session_cookie {
                settings.app.session_cookie = session_cookie;
            }
            if let Some(session_duration_seconds) = app.session_duration_seconds {
                settings.app.session_duration_seconds = session_duration_seconds;
            }
            if let Some(reauthentication_window_seconds) = app.reauthentication_window_seconds {
                settings.app.reauthentication_window_seconds = reauthentication_window_seconds;
            }
            if let Some(telemetry_enabled) = app.telemetry_enabled {
                settings.app.telemetry_enabled = telemetry_enabled;
            }
            if let Some(registration_enabled) = app.registration_enabled {
                settings.app.registration_enabled = registration_enabled;
            }
            if let Some(password_login_enabled) = app.password_login_enabled {
                settings.app.password_login_enabled = password_login_enabled;
            }
        }
        if let Some(metadata) = data.metadata {
            if let Some(description) = metadata.description {
                settings.metadata.description = description;
            }
            if let Some(theme_color) = metadata.theme_color {
                settings.metadata.theme_color = theme_color;
            }
            if let Some(og_image) = metadata.og_image {
                settings.metadata.og_image = og_image;
            }
            if let Some(twitter_card) = metadata.twitter_card {
                settings.metadata.twitter_card = twitter_card;
            }
            if let Some(indexable) = metadata.indexable {
                settings.metadata.indexable = indexable;
            }
            if let Some(pwa_enabled) = metadata.pwa_enabled {
                settings.metadata.pwa_enabled = pwa_enabled;
            }
            if let Some(pwa_name) = metadata.pwa_name {
                settings.metadata.pwa_name = pwa_name;
            }
            if let Some(pwa_short_name) = metadata.pwa_short_name {
                settings.metadata.pwa_short_name = pwa_short_name;
            }
            if let Some(pwa_display) = metadata.pwa_display {
                settings.metadata.pwa_display = pwa_display;
            }
            if let Some(pwa_background_color) = metadata.pwa_background_color {
                settings.metadata.pwa_background_color = pwa_background_color;
            }
            if let Some(pwa_icons) = metadata.pwa_icons {
                settings.metadata.pwa_icons = pwa_icons;
            }
            if let Some(pwa_screenshots) = metadata.pwa_screenshots {
                settings.metadata.pwa_screenshots = pwa_screenshots;
            }
            if let Some(pwa_shortcuts) = metadata.pwa_shortcuts {
                settings.metadata.pwa_shortcuts = pwa_shortcuts;
            }
            if let Some(pwa_categories) = metadata.pwa_categories {
                settings.metadata.pwa_categories = pwa_categories;
            }
        }
        if let Some(user) = data.user {
            if let Some(max_server_group_count) = user.max_server_group_count {
                settings.user.max_server_group_count = max_server_group_count;
            }
            if let Some(max_api_key_count) = user.max_api_key_count {
                settings.user.max_api_key_count = max_api_key_count;
            }
            if let Some(max_command_snippet_count) = user.max_command_snippet_count {
                settings.user.max_command_snippet_count = max_command_snippet_count;
            }
            if let Some(max_security_key_count) = user.max_security_key_count {
                settings.user.max_security_key_count = max_security_key_count;
            }
            if let Some(max_ssh_key_count) = user.max_ssh_key_count {
                settings.user.max_ssh_key_count = max_ssh_key_count;
            }
            if let Some(max_settings_count) = user.max_settings_count {
                settings.user.max_settings_count = max_settings_count;
            }
            if let Some(max_settings_value_bytes) = user.max_settings_value_bytes {
                settings.user.max_settings_value_bytes = max_settings_value_bytes;
            }
            if let Some(max_team_count) = user.max_team_count {
                settings.user.max_team_count = max_team_count;
            }
            if let Some(max_team_member_count) = user.max_team_member_count {
                settings.user.max_team_member_count = max_team_member_count;
            }
            if let Some(max_team_preset_count) = user.max_team_preset_count {
                settings.user.max_team_preset_count = max_team_preset_count;
            }
            if let Some(allow_changing_language) = user.allow_changing_language {
                settings.user.allow_changing_language = allow_changing_language;
            }
            if let Some(allow_changing_avatar) = user.allow_changing_avatar {
                settings.user.allow_changing_avatar = allow_changing_avatar;
            }
            if let Some(allow_creating_teams) = user.allow_creating_teams {
                settings.user.allow_creating_teams = allow_creating_teams;
            }
            if let Some(allow_deleting_account) = user.allow_deleting_account {
                settings.user.allow_deleting_account = allow_deleting_account;
            }
            if let Some(route_order) = user.route_order {
                settings.user.route_order = route_order;
            }
        }
        if let Some(webauthn) = data.webauthn {
            if let Some(enabled) = webauthn.enabled {
                settings.webauthn.enabled = enabled;
            }
            if let Some(allow_discoverable) = webauthn.allow_discoverable {
                settings.webauthn.allow_discoverable = allow_discoverable;
            }
            if let Some(rp_id) = webauthn.rp_id {
                settings.webauthn.rp_id = rp_id;
            }
            if let Some(rp_origin) = webauthn.rp_origin {
                settings.webauthn.rp_origin = rp_origin;
            }
            if let Some(authentication_timeout_seconds) = webauthn.authentication_timeout_seconds {
                settings.webauthn.authentication_timeout_seconds = authentication_timeout_seconds;
            }
            if let Some(registration_timeout_seconds) = webauthn.registration_timeout_seconds {
                settings.webauthn.registration_timeout_seconds = registration_timeout_seconds;
            }
        }
        if let Some(server) = data.server {
            if let Some(max_file_manager_view_size) = server.max_file_manager_view_size {
                settings.server.max_file_manager_view_size = max_file_manager_view_size;
            }
            if let Some(max_file_manager_content_search_size) =
                server.max_file_manager_content_search_size
            {
                settings.server.max_file_manager_content_search_size =
                    max_file_manager_content_search_size;
            }
            if let Some(max_file_manager_search_results) = server.max_file_manager_search_results {
                settings.server.max_file_manager_search_results = max_file_manager_search_results;
            }
            if let Some(max_subuser_count) = server.max_subuser_count {
                settings.server.max_subuser_count = max_subuser_count;
            }
            if let Some(max_schedule_step_count) = server.max_schedule_step_count {
                settings.server.max_schedule_step_count = max_schedule_step_count;
            }
            if let Some(max_backup_group_count) = server.max_backup_group_count {
                settings.server.max_backup_group_count = max_backup_group_count;
            }
            if let Some(max_firewall_rule_count) = server.max_firewall_rule_count {
                settings.server.max_firewall_rule_count = max_firewall_rule_count;
            }
            if let Some(max_firewall_rule_source_count) = server.max_firewall_rule_source_count {
                settings.server.max_firewall_rule_source_count = max_firewall_rule_source_count;
            }
            if let Some(max_tunnel_connection_count) = server.max_tunnel_connection_count {
                settings.server.max_tunnel_connection_count = max_tunnel_connection_count;
            }
            if let Some(max_tunnel_port_count) = server.max_tunnel_port_count {
                settings.server.max_tunnel_port_count = max_tunnel_port_count;
            }
            if let Some(max_database_instance_database_count) =
                server.max_database_instance_database_count
            {
                settings.server.max_database_instance_database_count =
                    max_database_instance_database_count;
            }
            if let Some(max_database_instance_user_count) = server.max_database_instance_user_count
            {
                settings.server.max_database_instance_user_count = max_database_instance_user_count;
            }
            if let Some(allow_overwriting_custom_docker_image) =
                server.allow_overwriting_custom_docker_image
            {
                settings.server.allow_overwriting_custom_docker_image =
                    allow_overwriting_custom_docker_image;
            }
            if let Some(allow_viewing_installation_logs) = server.allow_viewing_installation_logs {
                settings.server.allow_viewing_installation_logs = allow_viewing_installation_logs;
            }
            if let Some(allow_acknowledging_installation_failure) =
                server.allow_acknowledging_installation_failure
            {
                settings.server.allow_acknowledging_installation_failure =
                    allow_acknowledging_installation_failure;
            }
            if let Some(allow_viewing_transfer_progress) = server.allow_viewing_transfer_progress {
                settings.server.allow_viewing_transfer_progress = allow_viewing_transfer_progress;
            }
            if let Some(trash) = server.trash {
                settings.server.trash = trash;
            }
            if let Some(allow_changing_trash_settings) = server.allow_changing_trash_settings {
                settings.server.allow_changing_trash_settings = allow_changing_trash_settings;
            }
            if let Some(container_prelude) = server.container_prelude {
                settings.server.container_prelude = container_prelude;
            }
        }
        if let Some(activity) = data.activity {
            if let Some(admin_log_retention_days) = activity.admin_log_retention_days {
                settings.activity.admin_log_retention_days = admin_log_retention_days;
            }
            if let Some(admin_log_retention_count) = activity.admin_log_retention_count {
                settings.activity.admin_log_retention_count = admin_log_retention_count;
            }
            if let Some(user_log_retention_days) = activity.user_log_retention_days {
                settings.activity.user_log_retention_days = user_log_retention_days;
            }
            if let Some(user_log_retention_count) = activity.user_log_retention_count {
                settings.activity.user_log_retention_count = user_log_retention_count;
            }
            if let Some(team_log_retention_days) = activity.team_log_retention_days {
                settings.activity.team_log_retention_days = team_log_retention_days;
            }
            if let Some(team_log_retention_count) = activity.team_log_retention_count {
                settings.activity.team_log_retention_count = team_log_retention_count;
            }
            if let Some(server_log_retention_days) = activity.server_log_retention_days {
                settings.activity.server_log_retention_days = server_log_retention_days;
            }
            if let Some(server_log_retention_count) = activity.server_log_retention_count {
                settings.activity.server_log_retention_count = server_log_retention_count;
            }
            if let Some(server_log_admin_activity) = activity.server_log_admin_activity {
                settings.activity.server_log_admin_activity = server_log_admin_activity;
            }
            if let Some(server_log_schedule_activity) = activity.server_log_schedule_activity {
                settings.activity.server_log_schedule_activity = server_log_schedule_activity;
            }
            if let Some(server_hide_activity_ips) = activity.server_hide_activity_ips {
                settings.activity.server_hide_activity_ips = server_hide_activity_ips;
            }
            if let Some(team_hide_activity_ips) = activity.team_hide_activity_ips {
                settings.activity.team_hide_activity_ips = team_hide_activity_ips;
            }
        }
        if let Some(ratelimits) = data.ratelimits {
            if let Some(auth_register) = ratelimits.auth_register {
                settings.ratelimits.auth_register = auth_register;
            }
            if let Some(auth_login) = ratelimits.auth_login {
                settings.ratelimits.auth_login = auth_login;
            }
            if let Some(auth_login_checkpoint) = ratelimits.auth_login_checkpoint {
                settings.ratelimits.auth_login_checkpoint = auth_login_checkpoint;
            }
            if let Some(auth_login_checkpoint_email) = ratelimits.auth_login_checkpoint_email {
                settings.ratelimits.auth_login_checkpoint_email = auth_login_checkpoint_email;
            }
            if let Some(auth_login_security_key) = ratelimits.auth_login_security_key {
                settings.ratelimits.auth_login_security_key = auth_login_security_key;
            }
            if let Some(auth_password_forgot) = ratelimits.auth_password_forgot {
                settings.ratelimits.auth_password_forgot = auth_password_forgot;
            }
            if let Some(auth_password_reset) = ratelimits.auth_password_reset {
                settings.ratelimits.auth_password_reset = auth_password_reset;
            }
            if let Some(auth_email_verification) = ratelimits.auth_email_verification {
                settings.ratelimits.auth_email_verification = auth_email_verification;
            }
            if let Some(client) = ratelimits.client {
                settings.ratelimits.client = client;
            }
            if let Some(client_account_email_resend_verification) =
                ratelimits.client_account_email_resend_verification
            {
                settings.ratelimits.client_account_email_resend_verification =
                    client_account_email_resend_verification;
            }
            if let Some(client_account_reauthentication) =
                ratelimits.client_account_reauthentication
            {
                settings.ratelimits.client_account_reauthentication =
                    client_account_reauthentication;
            }
            if let Some(client_account_reauthentication_email) =
                ratelimits.client_account_reauthentication_email
            {
                settings.ratelimits.client_account_reauthentication_email =
                    client_account_reauthentication_email;
            }
            if let Some(client_account_reauthentication_security_key) =
                ratelimits.client_account_reauthentication_security_key
            {
                settings
                    .ratelimits
                    .client_account_reauthentication_security_key =
                    client_account_reauthentication_security_key;
            }
            if let Some(client_servers_backups_create) = ratelimits.client_servers_backups_create {
                settings.ratelimits.client_servers_backups_create = client_servers_backups_create;
            }
            if let Some(client_servers_files_pull) = ratelimits.client_servers_files_pull {
                settings.ratelimits.client_servers_files_pull = client_servers_files_pull;
            }
            if let Some(client_servers_files_pull_query) =
                ratelimits.client_servers_files_pull_query
            {
                settings.ratelimits.client_servers_files_pull_query =
                    client_servers_files_pull_query;
            }
            if let Some(client_servers_subusers_create) = ratelimits.client_servers_subusers_create
            {
                settings.ratelimits.client_servers_subusers_create = client_servers_subusers_create;
            }
            if let Some(client_teams_members_create) = ratelimits.client_teams_members_create {
                settings.ratelimits.client_teams_members_create = client_teams_members_create;
            }
            if let Some(remote) = ratelimits.remote {
                settings.ratelimits.remote = remote;
            }
            if let Some(remote_sftp_auth) = ratelimits.remote_sftp_auth {
                settings.ratelimits.remote_sftp_auth = remote_sftp_auth;
            }
            if let Some(remote_enroll) = ratelimits.remote_enroll {
                settings.ratelimits.remote_enroll = remote_enroll;
            }
            if let Some(exempt_ips) = ratelimits.exempt_ips {
                settings.ratelimits.exempt_ips = exempt_ips;
            }
            if let Some(mut exempt_api_keys) = ratelimits.exempt_api_keys {
                exempt_api_keys.sort_unstable();
                exempt_api_keys.dedup();

                let existing = UserApiKey::by_uuids(&state.database, &exempt_api_keys).await?;
                let existing_admin =
                    AdminApiKey::by_uuids(&state.database, &exempt_api_keys).await?;
                if let Some(unknown) = exempt_api_keys.iter().find(|uuid| {
                    !existing.iter().any(|api_key| api_key.uuid == **uuid)
                        && !existing_admin.iter().any(|api_key| api_key.uuid == **uuid)
                }) {
                    return ApiResponse::error(format!("api key {unknown} does not exist"))
                        .with_status(StatusCode::BAD_REQUEST)
                        .ok();
                }

                settings.ratelimits.exempt_api_keys = exempt_api_keys;
            }
        }
        if let Some(api_docs) = data.api_docs {
            if let Some(access) = api_docs.access {
                settings.api_docs.access = access;
            }
            if let Some(groups) = api_docs.groups {
                let mut deduped: Vec<shared::settings::api_docs::ApiDocsGroup> = Vec::new();
                for group in groups {
                    if !deduped.contains(&group) {
                        deduped.push(group);
                    }
                }

                settings.api_docs.groups = deduped;
            }
            if let Some(hidden_paths) = api_docs.hidden_paths {
                settings.api_docs.hidden_paths = hidden_paths;
            }
        }
        if let Some(updates) = data.updates {
            settings.updates = updates
                .resolve(Some(settings.updates.clone()))
                .map_err(|err| DatabaseError::from(err.at("updates")))?;
        }

        if !settings.app.password_login_enabled {
            if !OAuthProvider::exists_usable_except(&state.database, None).await? {
                return ApiResponse::error(
                    "an enabled oauth provider is required before password login can be disabled",
                )
                .with_status(StatusCode::BAD_REQUEST)
                .ok();
            }

            if let Some(user) = user
                && !(user.has_security_key && settings.webauthn.enabled)
                && !UserOAuthLink::exists_usable_by_user_uuid(&state.database, user.uuid).await?
            {
                return ApiResponse::error(
                    "a link to an enabled oauth provider or a security key is required before password login can be disabled",
                )
                .with_status(StatusCode::BAD_REQUEST)
                .ok();
            }
        }
        if settings.app.two_factor_accepted_methods.is_empty()
            && !matches!(
                settings.app.two_factor_requirement,
                shared::settings::app::TwoFactorRequirement::None
            )
        {
            return ApiResponse::error(
                "at least one two-factor method must be accepted while two-factor is required",
            )
            .with_status(StatusCode::BAD_REQUEST)
            .ok();
        }
        if matches!(settings.mail_mode, shared::settings::MailMode::None)
            && (settings.app.email_two_factor_enabled
                || settings.app.email_verification_required
                || settings.app.email_verification_required_for_credentials)
        {
            return ApiResponse::error(
                "email two-factor and email verification require a mail transport to be configured",
            )
            .with_status(StatusCode::BAD_REQUEST)
            .ok();
        }

        if !permissions.is_unrestricted_admin()
            && identity_settings(&settings) != identity_settings_before
        {
            return ApiResponse::error(
                "only administrators can change mail delivery, storage, panel urls, two-factor, password login, webauthn relying party or cap captcha api url settings",
            )
            .with_status(StatusCode::FORBIDDEN)
            .ok();
        }

        let settings_json = serde_json::to_value(settings.view())?;
        settings.save().await?;

        activity_logger.log("settings:update", settings_json).await;

        ApiResponse::new_serialized(Response {}).ok()
    }
}

pub fn router(state: &State) -> OpenApiRouter<State> {
    OpenApiRouter::new()
        .routes(routes!(get::route))
        .routes(routes!(put::route))
        .with_state(state.clone())
}
