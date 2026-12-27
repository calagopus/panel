use super::State;
use utoipa_axum::{router::OpenApiRouter, routes};

mod get {
    use serde::Serialize;
    use shared::{
        GetState,
        response::{ApiResponse, ApiResponseResult},
    };
    use utoipa::ToSchema;

    #[derive(ToSchema, Serialize)]
    struct ResponseApp<'a> {
        url: &'a str,
        additional_urls: &'a [compact_str::CompactString],
        icon: &'a str,
        icon_light: Option<&'a str>,
        banner: Option<&'a str>,
        banner_light: Option<&'a str>,
        name: &'a str,
        language: &'a str,
        registration_enabled: bool,
        password_login_enabled: bool,
        email_two_factor_enabled: bool,
        email_verification_required: bool,
        email_verification_available: bool,
        two_factor_accepted_methods: &'a [shared::settings::app::TwoFactorMethod],
        debug: bool,
    }

    #[derive(ToSchema, Serialize)]
    struct ResponseApiDocs {
        access: shared::settings::api_docs::ApiDocsAccess,
    }

    #[derive(ToSchema, Serialize)]
    struct ResponseWebauthn {
        enabled: bool,
        allow_discoverable: bool,
    }

    #[derive(ToSchema, Serialize)]
    struct ResponseServer<'a> {
        max_file_manager_view_size: u64,
        max_file_manager_content_search_size: u64,
        max_file_manager_search_results: u64,
        max_subuser_count: u64,
        max_schedule_step_count: u64,
        max_backup_group_count: u64,
        max_firewall_rule_count: u64,
        max_firewall_rule_source_count: u64,
        max_tunnel_connection_count: u64,
        max_tunnel_port_count: u64,
        max_database_instance_database_count: u64,
        max_database_instance_user_count: u64,

        allow_overwriting_custom_docker_image: bool,
        allow_acknowledging_installation_failure: bool,
        allow_changing_trash_settings: bool,

        container_prelude: &'a str,
    }

    #[derive(ToSchema, Serialize)]
    struct ResponseUser<'a> {
        max_server_group_count: u64,
        max_api_key_count: u64,
        max_command_snippet_count: u64,
        max_security_key_count: u64,
        max_ssh_key_count: u64,
        max_team_count: u64,
        max_team_member_count: u64,
        max_team_preset_count: u64,

        allow_changing_language: bool,
        allow_changing_avatar: bool,
        allow_creating_teams: bool,
        allow_deleting_account: bool,

        route_order: Option<&'a [shared::settings::RouteOrderItem]>,
    }

    #[derive(ToSchema, Serialize)]
    struct Response<'a> {
        time: chrono::DateTime<chrono::Utc>,
        oobe_step: Option<&'a str>,
        disabled_extensions: &'a [compact_str::CompactString],

        #[schema(inline)]
        captcha_provider: shared::settings::PublicCaptchaProvider<'a>,
        #[schema(inline)]
        app: ResponseApp<'a>,
        #[schema(inline)]
        webauthn: ResponseWebauthn,
        #[schema(inline)]
        server: ResponseServer<'a>,
        #[schema(inline)]
        user: ResponseUser<'a>,
        #[schema(inline)]
        api_docs: ResponseApiDocs,
    }

    #[utoipa::path(get, path = "/", responses(
        (status = OK, body = inline(Response)),
    ))]
    pub async fn route(state: GetState) -> ApiResponseResult {
        let email_verification_available = state
            .mail
            .template_deliverable(&state, "registration_code")
            .await?;
        let settings = state.settings.get().await?;
        let inactive_extensions = state.extensions.load_inactive();

        ApiResponse::new_serialized(Response {
            time: chrono::Utc::now(),
            oobe_step: settings.oobe_step.as_deref(),
            disabled_extensions: &inactive_extensions,
            captcha_provider: settings.captcha_provider.to_public_provider(),
            app: ResponseApp {
                url: &settings.app.url,
                additional_urls: &settings.app.additional_urls,
                icon: &settings.app.icon,
                icon_light: settings.app.icon_light.as_deref(),
                banner: settings.app.banner.as_deref(),
                banner_light: settings.app.banner_light.as_deref(),
                name: &settings.app.name,
                language: &settings.app.language,
                registration_enabled: settings.app.registration_enabled,
                password_login_enabled: settings.app.password_login_enabled,
                email_two_factor_enabled: settings.app.email_two_factor_enabled,
                email_verification_required: settings.app.email_verification_required,
                email_verification_available,
                two_factor_accepted_methods: &settings.app.two_factor_accepted_methods,
                debug: state.env.is_debug(),
            },
            webauthn: ResponseWebauthn {
                enabled: settings.webauthn.enabled,
                allow_discoverable: settings.webauthn.allow_discoverable,
            },
            server: ResponseServer {
                max_file_manager_view_size: settings.server.max_file_manager_view_size,
                max_file_manager_content_search_size: settings
                    .server
                    .max_file_manager_content_search_size,
                max_file_manager_search_results: settings.server.max_file_manager_search_results,
                max_subuser_count: settings.server.max_subuser_count,
                max_schedule_step_count: settings.server.max_schedule_step_count,
                max_backup_group_count: settings.server.max_backup_group_count,
                max_firewall_rule_count: settings.server.max_firewall_rule_count,
                max_firewall_rule_source_count: settings.server.max_firewall_rule_source_count,
                max_tunnel_connection_count: settings.server.max_tunnel_connection_count,
                max_tunnel_port_count: settings.server.max_tunnel_port_count,
                max_database_instance_database_count: settings
                    .server
                    .max_database_instance_database_count,
                max_database_instance_user_count: settings.server.max_database_instance_user_count,

                allow_overwriting_custom_docker_image: settings
                    .server
                    .allow_overwriting_custom_docker_image,
                allow_acknowledging_installation_failure: settings
                    .server
                    .allow_acknowledging_installation_failure,
                allow_changing_trash_settings: settings.server.allow_changing_trash_settings,
                container_prelude: &settings.server.container_prelude,
            },
            user: ResponseUser {
                max_server_group_count: settings.user.max_server_group_count,
                max_api_key_count: settings.user.max_api_key_count,
                max_command_snippet_count: settings.user.max_command_snippet_count,
                max_security_key_count: settings.user.max_security_key_count,
                max_ssh_key_count: settings.user.max_ssh_key_count,
                max_team_count: settings.user.max_team_count,
                max_team_member_count: settings.user.max_team_member_count,
                max_team_preset_count: settings.user.max_team_preset_count,

                allow_changing_language: settings.user.allow_changing_language,
                allow_changing_avatar: settings.user.allow_changing_avatar,
                allow_creating_teams: settings.user.allow_creating_teams,
                allow_deleting_account: settings.user.allow_deleting_account,

                route_order: settings.user.route_order.as_deref(),
            },
            api_docs: ResponseApiDocs {
                access: settings.api_docs.access,
            },
        })
        .ok()
    }
}

pub fn router(state: &State) -> OpenApiRouter<State> {
    OpenApiRouter::new()
        .routes(routes!(get::route))
        .with_state(state.clone())
}
