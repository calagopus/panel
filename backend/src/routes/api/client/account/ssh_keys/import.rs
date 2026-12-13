use super::State;
use utoipa_axum::{router::OpenApiRouter, routes};

mod post {
    use axum::http::StatusCode;
    use chrono::Datelike;
    use garde::Validate;
    use serde::{Deserialize, Serialize};
    use shared::{
        ApiError, GetState,
        models::{
            CreatableModel, IntoApiObject,
            user::{GetPermissionManager, GetUser},
            user_activity::GetUserActivityLogger,
            user_session::UserSessionReauthenticationLevel,
            user_ssh_key::UserSshKey,
        },
        prelude::AsyncIteratorExt,
        response::{ApiResponse, ApiResponseResult},
    };
    use utoipa::ToSchema;

    #[derive(ToSchema, Deserialize, Serialize)]
    #[serde(rename_all = "snake_case")]
    pub enum SshKeyProvider {
        Github,
        Gitlab,
        Launchpad,
    }

    #[derive(ToSchema, Validate, Deserialize)]
    pub struct Payload {
        #[garde(skip)]
        provider: SshKeyProvider,

        #[garde(
            length(chars, min = 3, max = 31),
            pattern("^[a-zA-Z0-9][a-zA-Z0-9_.+-]*$")
        )]
        #[schema(
            min_length = 3,
            max_length = 31,
            pattern = "^[a-zA-Z0-9][a-zA-Z0-9_.+-]*$"
        )]
        username: compact_str::CompactString,
    }

    #[derive(ToSchema, Serialize)]
    struct Response {
        ssh_keys: Vec<shared::models::user_ssh_key::ApiUserSshKey>,
    }

    #[utoipa::path(post, path = "/", responses(
        (status = OK, body = inline(Response)),
        (status = BAD_REQUEST, body = ApiError),
        (status = FORBIDDEN, body = ApiError),
        (status = NOT_FOUND, body = ApiError),
        (status = CONFLICT, body = ApiError),
        (status = EXPECTATION_FAILED, body = ApiError),
    ), request_body = inline(Payload))]
    pub async fn route(
        state: GetState,
        permissions: GetPermissionManager,
        user: GetUser,
        activity_logger: GetUserActivityLogger,
        shared::Payload(data): shared::Payload<Payload>,
    ) -> ApiResponseResult {
        if let Err(errors) = shared::utils::validate_data(&data) {
            return ApiResponse::new_serialized(ApiError::new_strings_value(errors))
                .with_status(StatusCode::BAD_REQUEST)
                .ok();
        }

        permissions.has_user_permission("ssh-keys.create")?;
        permissions.deny_while_impersonating()?;

        if !user.can_add_credentials(&*state.settings.get().await?) {
            return ApiResponse::error("a verified email is required to add credentials")
                .with_status(StatusCode::CONFLICT)
                .ok();
        }

        permissions
            .require_reauthentication(&state, UserSessionReauthenticationLevel::Any)
            .await?;

        let ssh_keys_lock = state
            .cache
            .lock(
                format!("users::{}::ssh_keys", user.uuid),
                Some(30),
                Some(5000),
            )
            .await?;

        let ssh_keys = UserSshKey::count_by_user_uuid(&state.database, user.uuid).await?;
        let ssh_keys_take =
            (state.settings.get().await?.user.max_ssh_key_count as i64 - ssh_keys).max(0) as usize;
        if ssh_keys_take == 0 {
            return ApiResponse::error("maximum number of ssh keys reached")
                .with_status(StatusCode::EXPECTATION_FAILED)
                .ok();
        }

        fn limit_string(string: &str, limit: usize) -> compact_str::CompactString {
            compact_str::CompactString::from_iter(string.chars().take(limit))
        }

        let mut ssh_keys = Vec::new();

        match data.provider {
            SshKeyProvider::Github => {
                #[derive(Deserialize)]
                struct GithubSshKey {
                    key: String,
                    created_at: chrono::DateTime<chrono::Utc>,
                }

                let raw_ssh_keys: Vec<GithubSshKey> = match state
                    .client
                    .get(format!(
                        "https://api.github.com/users/{}/keys",
                        data.username
                    ))
                    .send()
                    .await
                {
                    Ok(response) if response.status() == reqwest::StatusCode::NOT_FOUND => {
                        return ApiResponse::error("github user not found")
                            .with_status(StatusCode::NOT_FOUND)
                            .ok();
                    }
                    Ok(response) if response.status().is_success() => response.json().await?,
                    _ => {
                        return ApiResponse::error("unable to fetch ssh keys from github")
                            .with_status(StatusCode::EXPECTATION_FAILED)
                            .ok();
                    }
                };

                for raw_ssh_key in raw_ssh_keys.into_iter().take(ssh_keys_take) {
                    let public_key = match russh::keys::PublicKey::from_openssh(&raw_ssh_key.key) {
                        Ok(key) => key,
                        Err(_) => continue,
                    };

                    let options = shared::models::user_ssh_key::CreateUserSshKeyOptions {
                        user_uuid: user.uuid,
                        name: compact_str::format_compact!(
                            "gh-{}-{}-{:02}-{:02}",
                            limit_string(&data.username, 17),
                            raw_ssh_key.created_at.year(),
                            raw_ssh_key.created_at.month(),
                            raw_ssh_key.created_at.day()
                        ),
                        public_key,
                    };
                    let ssh_key = match UserSshKey::create(&state, options).await {
                        Ok(ssh_key) => ssh_key,
                        Err(err) if err.is_unique_violation() => continue,
                        Err(err) => return ApiResponse::from(err).ok(),
                    };

                    ssh_keys.push(ssh_key);
                }
            }
            SshKeyProvider::Gitlab => {
                #[derive(Deserialize)]
                struct GitlabSshKey {
                    key: String,
                    title: compact_str::CompactString,
                    created_at: chrono::DateTime<chrono::Utc>,
                }

                let raw_ssh_keys: Vec<GitlabSshKey> = match state
                    .client
                    .get(format!(
                        "https://gitlab.com/api/v4/users/{}/keys",
                        data.username
                    ))
                    .send()
                    .await
                {
                    Ok(response) if response.status() == reqwest::StatusCode::NOT_FOUND => {
                        return ApiResponse::error("gitlab user not found")
                            .with_status(StatusCode::NOT_FOUND)
                            .ok();
                    }
                    Ok(response) if response.status().is_success() => response.json().await?,
                    _ => {
                        return ApiResponse::error("unable to fetch ssh keys from gitlab")
                            .with_status(StatusCode::EXPECTATION_FAILED)
                            .ok();
                    }
                };

                for raw_ssh_key in raw_ssh_keys.into_iter().take(ssh_keys_take) {
                    let public_key = match russh::keys::PublicKey::from_openssh(&raw_ssh_key.key) {
                        Ok(key) => key,
                        Err(_) => continue,
                    };

                    let hostname = raw_ssh_key.title.split("@");
                    let hostname = hostname.last();

                    let options = shared::models::user_ssh_key::CreateUserSshKeyOptions {
                        user_uuid: user.uuid,
                        name: match hostname {
                            Some(hostname) => compact_str::format_compact!(
                                "gl-{}-{}",
                                limit_string(&data.username, 27),
                                limit_string(hostname, 27 - data.username.chars().count())
                            ),
                            None => compact_str::format_compact!(
                                "gl-{}-{}-{:02}-{:02}",
                                limit_string(&data.username, 17),
                                raw_ssh_key.created_at.year(),
                                raw_ssh_key.created_at.month(),
                                raw_ssh_key.created_at.day()
                            ),
                        },
                        public_key,
                    };
                    let ssh_key = match UserSshKey::create(&state, options).await {
                        Ok(ssh_key) => ssh_key,
                        Err(err) if err.is_unique_violation() => continue,
                        Err(err) => return ApiResponse::from(err).ok(),
                    };

                    ssh_keys.push(ssh_key);
                }
            }
            SshKeyProvider::Launchpad => {
                #[derive(Deserialize)]
                struct LaunchpadSshKey {
                    keytype: compact_str::CompactString,
                    keytext: String,
                }

                #[derive(Deserialize)]
                struct LaunchpadResponse {
                    entries: Vec<LaunchpadSshKey>,
                }

                let raw_ssh_keys: LaunchpadResponse = match state
                    .client
                    .get(format!(
                        "https://api.launchpad.net/1.0/~{}/sshkeys",
                        data.username
                    ))
                    .send()
                    .await
                {
                    Ok(response) if response.status() == reqwest::StatusCode::NOT_FOUND => {
                        return ApiResponse::error("launchpad user not found")
                            .with_status(StatusCode::NOT_FOUND)
                            .ok();
                    }
                    Ok(response) if response.status().is_success() => response.json().await?,
                    _ => {
                        return ApiResponse::error("unable to fetch ssh keys from launchpad")
                            .with_status(StatusCode::EXPECTATION_FAILED)
                            .ok();
                    }
                };

                for (i, raw_ssh_key) in raw_ssh_keys
                    .entries
                    .into_iter()
                    .take(ssh_keys_take)
                    .enumerate()
                {
                    let public_key = match russh::keys::PublicKey::from_openssh(&format!(
                        "ssh-{} {}",
                        raw_ssh_key.keytype.to_lowercase(),
                        raw_ssh_key.keytext
                    )) {
                        Ok(key) => key,
                        Err(_) => continue,
                    };

                    let options = shared::models::user_ssh_key::CreateUserSshKeyOptions {
                        user_uuid: user.uuid,
                        name: compact_str::format_compact!(
                            "lp-{}-{:02}",
                            limit_string(&data.username, 25),
                            i + 1
                        ),
                        public_key,
                    };
                    let ssh_key = match UserSshKey::create(&state, options).await {
                        Ok(ssh_key) => ssh_key,
                        Err(err) if err.is_unique_violation() => continue,
                        Err(err) => return ApiResponse::from(err).ok(),
                    };

                    ssh_keys.push(ssh_key);
                }
            }
        }

        drop(ssh_keys_lock);

        activity_logger
            .log(
                "ssh-key:import",
                serde_json::json!({
                    "provider": data.provider,
                    "username": data.username,
                    "ssh_keys": ssh_keys
                        .iter()
                        .map(|key| serde_json::json!({
                            "uuid": key.uuid,
                            "fingerprint": key.fingerprint
                        }))
                        .collect::<Vec<_>>()
                }),
            )
            .await;

        ApiResponse::new_serialized(Response {
            ssh_keys: ssh_keys
                .into_iter()
                .map(|ssh_key| ssh_key.into_api_object(&state, ()))
                .try_collect_async_vec()
                .await?,
        })
        .ok()
    }
}

pub fn router(state: &State) -> OpenApiRouter<State> {
    OpenApiRouter::new()
        .routes(routes!(post::route))
        .with_state(state.clone())
}
