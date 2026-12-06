use super::State;
use axum::{
    extract::{
        MatchedPath,
        ws::{Message, WebSocket, WebSocketUpgrade},
    },
    http::{HeaderMap, StatusCode},
    routing::any,
};
use db_agent_api::{WebsocketEvent, WebsocketMessage};
use futures_util::{SinkExt, StreamExt, stream::SplitSink};
use shared::{
    GetIp, GetState,
    models::{
        ByUuid,
        server::{GetServerActivityLogger, Server, ServerActivityLogger},
        server_database_instance::{ServerDatabaseInstance, ServerDatabaseInstanceStatus},
        user::{
            AuthMethod, CredentialScope, GetAuthMethod, GetPermissionManager, GetUser,
            GetUserImpersonator, PermissionManager, User,
        },
        user_api_key::UserApiKey,
        user_session::UserSession,
    },
    response::ApiResponse,
};
use std::{
    net::IpAddr,
    sync::Arc,
    time::{Duration, Instant},
};
use tokio::sync::Mutex;
use utoipa_axum::router::OpenApiRouter;

use crate::routes::api::client::servers::_server_::databases::instances::_instance_::GetServerDatabaseInstance;

type Upstream = SplitSink<
    tokio_tungstenite::WebSocketStream<tokio_tungstenite::MaybeTlsStream<tokio::net::TcpStream>>,
    tokio_tungstenite::tungstenite::Message,
>;

const ACCESS_TTL: Duration = Duration::from_secs(30);

struct Access {
    permissions: PermissionManager,
    database_instance: ServerDatabaseInstance,
    checked: Instant,
}

struct InstanceWebsocketHandler {
    state: State,
    sender: Mutex<SplitSink<WebSocket, Message>>,
    upstream: Mutex<Upstream>,
    auth: Arc<AuthMethod>,
    user_uuid: uuid::Uuid,
    impersonated: bool,
    ip: IpAddr,
    matched_path: String,
    access: Mutex<Arc<Access>>,
    activity_logger: ServerActivityLogger,
}

impl InstanceWebsocketHandler {
    async fn resolve_access(
        &self,
        database_instance: &ServerDatabaseInstance,
    ) -> Result<Option<(PermissionManager, ServerDatabaseInstance)>, anyhow::Error> {
        let database = &self.state.database;

        let auth = match &*self.auth {
            AuthMethod::Session(session) => {
                match UserSession::by_uuid_optional(database, session.uuid).await? {
                    Some(session) => AuthMethod::Session(session),
                    None => return Ok(None),
                }
            }
            AuthMethod::ApiKey(api_key) => {
                match UserApiKey::by_uuid_optional(database, api_key.uuid).await? {
                    Some(api_key)
                        if api_key
                            .expires
                            .is_none_or(|expires| expires > chrono::Utc::now().naive_utc())
                            && crate::routes::api::client::api_key_allows_ip(&api_key, self.ip) =>
                    {
                        AuthMethod::ApiKey(api_key)
                    }
                    _ => return Ok(None),
                }
            }
        };

        let auth_user_uuid = match &auth {
            AuthMethod::Session(session) => session.user_uuid,
            AuthMethod::ApiKey(api_key) => api_key.user_uuid,
        };
        let Some(auth_user) = User::by_uuid_optional_cached(database, auth_user_uuid).await? else {
            return Ok(None);
        };

        let settings = self.state.settings.get().await?;
        let gate = crate::routes::api::client::check_account_gates(
            &auth_user,
            match &auth {
                AuthMethod::ApiKey(api_key) => Some(api_key),
                AuthMethod::Session(_) => None,
            },
            &settings,
            &self.matched_path,
        );
        drop(settings);

        if gate.is_some() {
            return Ok(None);
        }

        let scope = CredentialScope::from(&auth);
        let permissions = if self.impersonated {
            let auth_permissions = PermissionManager::new(&auth_user, scope.clone());
            let Some(user) = User::by_uuid_optional_cached(database, self.user_uuid).await? else {
                return Ok(None);
            };

            if auth_permissions
                .has_admin_permission("users.impersonate")
                .is_err()
                || !auth_permissions.can_impersonate(&user)
            {
                return Ok(None);
            }

            PermissionManager::new(&user, scope).for_impersonation()
        } else if auth_user.uuid == self.user_uuid {
            PermissionManager::new(&auth_user, scope)
        } else {
            return Ok(None);
        };

        let Some(server) = Server::by_user_identifier(
            database,
            &permissions,
            &database_instance.server.uuid.to_string(),
        )
        .await?
        else {
            return Ok(None);
        };

        if server.unavailable_reason().is_some()
            && !(server.suspended && permissions.has_admin_permission("servers.update").is_ok())
        {
            return Ok(None);
        }

        let permissions = permissions.for_server(&server);
        if permissions
            .has_server_permission("database-instances.read")
            .is_err()
        {
            return Ok(None);
        }

        Ok(ServerDatabaseInstance::by_server_uuid_uuid(
            database,
            server.uuid,
            database_instance.uuid,
        )
        .await?
        .map(|database_instance| (permissions, database_instance)))
    }

    async fn access(&self) -> Option<Arc<Access>> {
        let mut access = self.access.lock().await;
        if access.checked.elapsed() < ACCESS_TTL {
            return Some(Arc::clone(&access));
        }

        match self.resolve_access(&access.database_instance).await {
            Ok(Some((permissions, database_instance))) => {
                *access = Arc::new(Access {
                    permissions,
                    database_instance,
                    checked: Instant::now(),
                });

                Some(Arc::clone(&access))
            }
            Ok(None) => None,
            Err(err) => {
                tracing::error!(
                    "failed to revalidate database instance websocket access: {:?}",
                    err
                );

                None
            }
        }
    }

    async fn send_message(&self, message: WebsocketMessage) {
        let message = match serde_json::to_string(&message) {
            Ok(message) => message,
            Err(err) => {
                tracing::error!("failed to serialize websocket message: {:?}", err);
                return;
            }
        };

        if let Err(err) = self
            .sender
            .lock()
            .await
            .send(Message::Text(message.into()))
            .await
        {
            tracing::debug!("failed to send websocket message: {:?}", err);
        }
    }

    async fn send_error(&self, message: &str) {
        self.send_message(
            WebsocketMessage::builder(WebsocketEvent::InstanceDaemonError)
                .arg(message)
                .build(),
        )
        .await;
    }

    async fn handle_client_message(&self, message: Message) -> bool {
        let Some(access) = self.access().await else {
            return false;
        };

        let message = if let Message::Text(text) = &message {
            let Ok(parsed) = serde_json::from_str::<WebsocketMessage>(text.as_str()) else {
                return true;
            };

            match parsed.event {
                WebsocketEvent::SendStats | WebsocketEvent::SendStatus => {}
                WebsocketEvent::SendLogs => {
                    if access
                        .permissions
                        .has_server_permission("database-instances.logs")
                        .is_err()
                    {
                        self.send_error("you do not have permission to view logs")
                            .await;

                        return true;
                    }
                }
                WebsocketEvent::SetState => {
                    if access
                        .permissions
                        .has_server_permission("database-instances.power")
                        .is_err()
                    {
                        self.send_error("you do not have permission to send power actions")
                            .await;

                        return true;
                    }

                    if access
                        .database_instance
                        .database_agent_host
                        .maintenance_enabled
                    {
                        self.send_error(
                            "cannot send power actions while database agent host is in maintenance mode",
                        )
                        .await;

                        return true;
                    }

                    if matches!(
                        ServerDatabaseInstance::status_by_uuid(
                            &self.state.database,
                            access.database_instance.uuid,
                        )
                        .await,
                        Ok(Some(ServerDatabaseInstanceStatus::RestoringBackup))
                    ) {
                        self.send_error(
                            "cannot send power actions while a backup is being restored into the database instance",
                        )
                        .await;

                        return true;
                    }

                    let action = match parsed.args.first().map(compact_str::CompactString::as_str) {
                        Some("start") => db_agent_api::PowerAction::Start,
                        Some("stop") => db_agent_api::PowerAction::Stop,
                        Some("restart") => db_agent_api::PowerAction::Restart,
                        Some("kill") => db_agent_api::PowerAction::Kill,
                        _ => return true,
                    };

                    self.activity_logger
                        .log(
                            "server:database-instance.power",
                            serde_json::json!({
                                "uuid": access.database_instance.uuid,
                                "name": access.database_instance.name,
                                "action": action,
                            }),
                        )
                        .await;
                }
                _ => return true,
            }

            let message = match serde_json::to_string(&parsed) {
                Ok(message) => message,
                Err(err) => {
                    tracing::error!("failed to serialize websocket message: {:?}", err);
                    return true;
                }
            };

            Message::Text(message.into())
        } else if matches!(message, Message::Binary(_)) {
            return true;
        } else {
            message
        };

        self.upstream
            .lock()
            .await
            .send(shared::utils::axum_to_tungstenite(message))
            .await
            .is_ok()
    }

    async fn handle_agent_message(&self, message: tokio_tungstenite::tungstenite::Message) -> bool {
        let Some(message) = shared::utils::tungstenite_to_axum(message) else {
            return true;
        };

        let Some(access) = self.access().await else {
            return false;
        };

        if let Message::Text(text) = &message
            && access
                .permissions
                .has_server_permission("database-instances.logs")
                .is_err()
            && let Ok(parsed) = serde_json::from_str::<WebsocketMessage>(text.as_str())
            && matches!(parsed.event, WebsocketEvent::InstanceConsoleOutput)
        {
            return true;
        }

        self.sender.lock().await.send(message).await.is_ok()
    }
}

pub fn router(state: &State) -> OpenApiRouter<State> {
    OpenApiRouter::new()
        .route(
            "/",
            any(
                |state: GetState,
                 permissions: GetPermissionManager,
                 auth: GetAuthMethod,
                 user: GetUser,
                 user_impersonator: GetUserImpersonator,
                 database_instance: GetServerDatabaseInstance,
                 activity_logger: GetServerActivityLogger,
                 ip: GetIp,
                 matched_path: MatchedPath,
                 ws: WebSocketUpgrade| async move {
                    permissions.has_server_permission("database-instances.read")?;

                    let mut headers = HeaderMap::new();
                    headers.insert("X-Real-Ip", ip.to_string().parse()?);

                    let upstream = match database_instance
                        .database_agent_host
                        .api_client(&state.database)
                        .await?
                        .open_websocket(
                            format!("/api/instances/{}/ws", database_instance.uuid),
                            headers,
                        )
                        .await
                    {
                        Ok(stream) => stream,
                        Err(err) => {
                            tracing::warn!("failed to connect to instance ws: {:?}", err);

                            return ApiResponse::error("failed to connect to upstream")
                                .with_status(StatusCode::BAD_GATEWAY)
                                .ok();
                        }
                    };

                    ApiResponse::new_response(ws.on_upgrade(move |client_ws| async move {
                        let (client_tx, mut client_rx) = client_ws.split();
                        let (upstream_tx, mut upstream_rx) = upstream.split();

                        let websocket_handler = Arc::new(InstanceWebsocketHandler {
                            state: Arc::clone(&state.0),
                            sender: Mutex::new(client_tx),
                            upstream: Mutex::new(upstream_tx),
                            auth: auth.0,
                            user_uuid: user.uuid,
                            impersonated: user_impersonator.is_some(),
                            ip: ip.0,
                            matched_path: matched_path.as_str().to_string(),
                            access: Mutex::new(Arc::new(Access {
                                permissions: permissions.0,
                                database_instance: database_instance.0,
                                checked: Instant::now(),
                            })),
                            activity_logger: activity_logger.0,
                        });

                        let reader = {
                            let websocket_handler = Arc::clone(&websocket_handler);

                            async move {
                                while let Some(Ok(message)) = client_rx.next().await {
                                    if !websocket_handler.handle_client_message(message).await {
                                        break;
                                    }
                                }
                            }
                        };

                        let writer = async move {
                            while let Some(Ok(message)) = upstream_rx.next().await {
                                if !websocket_handler.handle_agent_message(message).await {
                                    break;
                                }
                            }
                        };

                        tokio::select! {
                            _ = reader => {},
                            _ = writer => {},
                        }
                    }))
                    .ok()
                },
            ),
        )
        .with_state(state.clone())
}
