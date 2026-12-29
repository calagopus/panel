// This file is auto-generated from OpenAPI spec. Do not edit manually.
use super::*;
use futures_util::TryStreamExt;
use http_client::{CLIENT, MAX_MSGPACK_NESTING_DEPTH, USER_AGENT};
use reqwest::{Method, StatusCode};
use serde::de::DeserializeOwned;
use std::{
    pin::Pin,
    task::{Context, Poll},
};
use tokio::io::AsyncRead;
use tokio_tungstenite::tungstenite::{Error, client::IntoClientRequest, http::HeaderValue};

#[derive(Debug)]
pub enum ApiHttpError {
    Http(StatusCode, super::ApiError),
    Reqwest(reqwest::Error),
    WebSocket(tokio_tungstenite::tungstenite::Error),
    MsgpackEncode(rmp_serde::encode::Error),
    MsgpackDecode(rmp_serde::decode::Error),
}

impl From<ApiHttpError> for anyhow::Error {
    fn from(value: ApiHttpError) -> Self {
        match value {
            ApiHttpError::Http(status, err) => {
                anyhow::anyhow!("wings api status code {status}: {}", err.error)
            }
            ApiHttpError::Reqwest(err) => anyhow::anyhow!(err),
            ApiHttpError::WebSocket(err) => anyhow::anyhow!(err),
            ApiHttpError::MsgpackEncode(err) => anyhow::anyhow!(err),
            ApiHttpError::MsgpackDecode(err) => anyhow::anyhow!(err),
        }
    }
}

pub struct AsyncResponseReader(Box<dyn AsyncRead + Send + Unpin>);

impl AsyncRead for AsyncResponseReader {
    fn poll_read(
        mut self: Pin<&mut Self>,
        cx: &mut Context<'_>,
        buf: &mut tokio::io::ReadBuf<'_>,
    ) -> Poll<std::io::Result<()>> {
        Pin::new(&mut self.0).poll_read(cx, buf)
    }
}

impl<'de> Deserialize<'de> for AsyncResponseReader {
    fn deserialize<D: serde::Deserializer<'de>>(_deserializer: D) -> Result<Self, D::Error> {
        Ok(Self(Box::new(tokio::io::empty())))
    }
}

pub struct AsyncRequestReader(Box<dyn AsyncRead + Send + Unpin>);

impl AsyncRequestReader {
    #[inline]
    pub fn new(reader: impl AsyncRead + Send + Unpin + 'static) -> Self {
        Self(Box::new(reader))
    }
}

impl AsyncRead for AsyncRequestReader {
    fn poll_read(
        mut self: Pin<&mut Self>,
        cx: &mut Context<'_>,
        buf: &mut tokio::io::ReadBuf<'_>,
    ) -> Poll<std::io::Result<()>> {
        Pin::new(&mut self.0).poll_read(cx, buf)
    }
}

async fn request_impl<T: DeserializeOwned + 'static>(
    client: &WingsClient,
    method: Method,
    endpoint: impl AsRef<str>,
    body: Option<&impl Serialize>,
    body_reader: Option<AsyncRequestReader>,
) -> Result<T, ApiHttpError> {
    let url = format!(
        "{}{}",
        client.base_url.trim_end_matches('/'),
        endpoint.as_ref()
    );
    let mut request = CLIENT.request(method, &url);
    request = request.header("Accept", "application/msgpack");

    if !client.token.is_empty() {
        request = request.header("Authorization", format!("Bearer {}", client.token));
    }

    if let Some(body) = body {
        request = request.header("Content-Type", "application/msgpack");

        let mut bytes = Vec::new();
        let mut se = rmp_serde::Serializer::new(&mut bytes)
            .with_struct_map()
            .with_human_readable();
        if let Err(err) = body.serialize(&mut se) {
            return Err(ApiHttpError::MsgpackEncode(err));
        }
        request = request.body(bytes);
    } else if let Some(body_reader) = body_reader {
        request = request.body(reqwest::Body::wrap_stream(
            tokio_util::io::ReaderStream::with_capacity(body_reader, 64 * 1024),
        ));
    }

    match request.send().await {
        Ok(response) => {
            if response.status().is_success() {
                if std::any::type_name::<T>() == std::any::type_name::<AsyncResponseReader>() {
                    let stream = response.bytes_stream().map_err(|err| {
                        std::io::Error::other(format!("failed to read multipart field: {err}"))
                    });
                    let stream_reader = tokio_util::io::StreamReader::new(stream);

                    return Ok(*(Box::new(AsyncResponseReader(Box::new(stream_reader)))
                        as Box<dyn std::any::Any>)
                        .downcast::<T>()
                        .unwrap());
                }

                match response.bytes().await {
                    Ok(data) => {
                        let mut de =
                            rmp_serde::Deserializer::new(data.as_ref()).with_human_readable();
                        de.set_max_depth(MAX_MSGPACK_NESTING_DEPTH);

                        match T::deserialize(&mut de) {
                            Ok(data) => Ok(data),
                            Err(err) => Err(ApiHttpError::MsgpackDecode(err)),
                        }
                    }
                    Err(err) => Err(ApiHttpError::Reqwest(err)),
                }
            } else {
                Err(ApiHttpError::Http(
                    response.status(),
                    match response.bytes().await {
                        Ok(data) => {
                            let mut de =
                                rmp_serde::Deserializer::new(data.as_ref()).with_human_readable();
                            de.set_max_depth(MAX_MSGPACK_NESTING_DEPTH);

                            match super::ApiError::deserialize(&mut de) {
                                Ok(data) => data,
                                Err(err) => super::ApiError {
                                    error: err.to_string().into(),
                                },
                            }
                        }
                        Err(err) => super::ApiError {
                            error: err.to_string().into(),
                        },
                    },
                ))
            }
        }
        Err(err) => Err(ApiHttpError::Reqwest(err)),
    }
}

pub struct WingsClient {
    base_url: String,
    token: String,
    ignored: Vec<compact_str::CompactString>,
    destination_ignored: Vec<compact_str::CompactString>,
}

impl WingsClient {
    #[inline]
    pub fn new(base_url: String, token: String) -> Self {
        Self {
            base_url,
            token,
            ignored: Vec::new(),
            destination_ignored: Vec::new(),
        }
    }

    /// Paths the node has to treat as invisible for every request made through this client,
    /// mirroring the ignore rules of the subuser the request is made on behalf of. Empty by
    /// default, which is what an unrestricted caller wants.
    #[inline]
    pub fn ignoring(mut self, ignored: Vec<compact_str::CompactString>) -> Self {
        self.ignored = ignored;
        self
    }

    /// [WingsClient::ignoring] for the destination server of a cross-server transfer.
    #[inline]
    pub fn ignoring_destination(
        mut self,
        destination_ignored: Vec<compact_str::CompactString>,
    ) -> Self {
        self.destination_ignored = destination_ignored;
        self
    }

    pub fn request_raw(
        &self,
        method: Method,
        endpoint: impl AsRef<str>,
    ) -> reqwest::RequestBuilder {
        let url = format!(
            "{}/{}",
            self.base_url.trim_end_matches('/'),
            endpoint.as_ref().trim_start_matches('/')
        );
        let mut request = CLIENT.request(method, &url);

        if !self.token.is_empty() {
            request = request.header("Authorization", format!("Bearer {}", self.token));
        }

        request
    }

    pub async fn open_websocket(
        &self,
        endpoint: impl AsRef<str>,
        headers: reqwest::header::HeaderMap,
    ) -> Result<
        tokio_tungstenite::WebSocketStream<
            tokio_tungstenite::MaybeTlsStream<tokio::net::TcpStream>,
        >,
        ApiHttpError,
    > {
        let url = format!(
            "{}{}",
            self.base_url.trim_end_matches('/'),
            endpoint.as_ref()
        );
        let url = if let Some(rest) = url.strip_prefix("https://") {
            format!("wss://{rest}")
        } else if let Some(rest) = url.strip_prefix("http://") {
            format!("ws://{rest}")
        } else {
            url
        };

        let mut request = url.into_client_request().map_err(ApiHttpError::WebSocket)?;

        request
            .headers_mut()
            .insert("User-Agent", HeaderValue::from_static(USER_AGENT));

        if !self.token.is_empty() {
            let value = HeaderValue::from_str(&format!("Bearer {}", self.token))
                .map_err(|err| ApiHttpError::WebSocket(Error::HttpFormat(err.into())))?;
            request.headers_mut().insert("Authorization", value);
        }

        for (header, value) in headers {
            let Some(header) = header else {
                continue;
            };
            request.headers_mut().insert(header, value);
        }

        let (stream, _) = tokio_tungstenite::connect_async(request)
            .await
            .map_err(ApiHttpError::WebSocket)?;

        Ok(stream)
    }

    pub async fn delete_backups_backup(
        &self,
        backup: uuid::Uuid,
        data: &super::backups_backup::delete::RequestBody,
    ) -> Result<super::backups_backup::delete::Response, ApiHttpError> {
        request_impl(
            self,
            Method::DELETE,
            format!("/api/backups/{backup}"),
            Some(data),
            None,
        )
        .await
    }

    pub async fn post_backups_backup_export(
        &self,
        backup: uuid::Uuid,
        data: &super::backups_backup_export::post::RequestBody,
    ) -> Result<super::backups_backup_export::post::Response, ApiHttpError> {
        request_impl(
            self,
            Method::POST,
            format!("/api/backups/{backup}/export"),
            Some(&BackupsBackupExportPostBody {
                inner: data,
                ignored: &self.ignored,
            }),
            None,
        )
        .await
    }

    pub async fn get_backups_backup_query(
        &self,
        backup: uuid::Uuid,
        query: &super::backups_backup_query::get::Query,
    ) -> Result<super::backups_backup_query::get::Response, ApiHttpError> {
        let mut query_parts: Vec<compact_str::CompactString> = Vec::new();
        if let Some(value) = query.adapter {
            query_parts.push(format!("adapter={}", value).into());
        }
        let query = if query_parts.is_empty() {
            String::new()
        } else {
            format!("?{}", query_parts.join("&"))
        };
        request_impl(
            self,
            Method::GET,
            format!("/api/backups/{backup}/query{query}"),
            None::<&()>,
            None,
        )
        .await
    }

    pub async fn post_deauthorize_user(
        &self,
        data: &super::deauthorize_user::post::RequestBody,
    ) -> Result<super::deauthorize_user::post::Response, ApiHttpError> {
        request_impl(
            self,
            Method::POST,
            "/api/deauthorize-user",
            Some(data),
            None,
        )
        .await
    }

    pub async fn post_permissions_invalidate(
        &self,
        data: &super::permissions_invalidate::post::RequestBody,
    ) -> Result<super::permissions_invalidate::post::Response, ApiHttpError> {
        request_impl(
            self,
            Method::POST,
            "/api/permissions/invalidate",
            Some(data),
            None,
        )
        .await
    }

    pub async fn get_ports_used(
        &self,
        query: &super::ports_used::get::Query,
    ) -> Result<super::ports_used::get::Response, ApiHttpError> {
        let mut query_parts: Vec<compact_str::CompactString> = Vec::new();
        if let Some(value) = &query.ip {
            for value in value {
                query_parts.push(format!("ip={}", urlencoding::encode(value)).into());
            }
        }
        let query = if query_parts.is_empty() {
            String::new()
        } else {
            format!("?{}", query_parts.join("&"))
        };
        request_impl(
            self,
            Method::GET,
            format!("/api/ports/used{query}"),
            None::<&()>,
            None,
        )
        .await
    }

    pub async fn get_servers(&self) -> Result<super::servers::get::Response, ApiHttpError> {
        request_impl(self, Method::GET, "/api/servers", None::<&()>, None).await
    }

    pub async fn post_servers(
        &self,
        data: &super::servers::post::RequestBody,
    ) -> Result<super::servers::post::Response, ApiHttpError> {
        request_impl(self, Method::POST, "/api/servers", Some(data), None).await
    }

    pub async fn post_servers_power(
        &self,
        data: &super::servers_power::post::RequestBody,
    ) -> Result<super::servers_power::post::Response, ApiHttpError> {
        request_impl(self, Method::POST, "/api/servers/power", Some(data), None).await
    }

    pub async fn get_servers_utilization(
        &self,
    ) -> Result<super::servers_utilization::get::Response, ApiHttpError> {
        request_impl(
            self,
            Method::GET,
            "/api/servers/utilization",
            None::<&()>,
            None,
        )
        .await
    }

    pub async fn get_servers_server(
        &self,
        server: uuid::Uuid,
    ) -> Result<super::servers_server::get::Response, ApiHttpError> {
        request_impl(
            self,
            Method::GET,
            format!("/api/servers/{server}"),
            None::<&()>,
            None,
        )
        .await
    }

    pub async fn delete_servers_server(
        &self,
        server: uuid::Uuid,
    ) -> Result<super::servers_server::delete::Response, ApiHttpError> {
        request_impl(
            self,
            Method::DELETE,
            format!("/api/servers/{server}"),
            None::<&()>,
            None,
        )
        .await
    }

    pub async fn post_servers_server_backup(
        &self,
        server: uuid::Uuid,
        data: &super::servers_server_backup::post::RequestBody,
    ) -> Result<super::servers_server_backup::post::Response, ApiHttpError> {
        self.post_servers_server_backup_with(server, data, &Default::default())
            .await
    }

    pub async fn post_servers_server_backup_with(
        &self,
        server: uuid::Uuid,
        data: &super::servers_server_backup::post::RequestBody,
        extra: &super::servers_server_backup::post::Extra,
    ) -> Result<super::servers_server_backup::post::Response, ApiHttpError> {
        request_impl(
            self,
            Method::POST,
            format!("/api/servers/{server}/backup"),
            Some(&ServersServerBackupPostBody {
                inner: data,
                forced_ignore: &extra.forced_ignore,
            }),
            None,
        )
        .await
    }

    pub async fn delete_servers_server_backup_restore(
        &self,
        server: uuid::Uuid,
    ) -> Result<super::servers_server_backup_restore::delete::Response, ApiHttpError> {
        request_impl(
            self,
            Method::DELETE,
            format!("/api/servers/{server}/backup/restore"),
            None::<&()>,
            None,
        )
        .await
    }

    pub async fn delete_servers_server_backup_backup(
        &self,
        server: uuid::Uuid,
        backup: uuid::Uuid,
    ) -> Result<super::servers_server_backup_backup::delete::Response, ApiHttpError> {
        request_impl(
            self,
            Method::DELETE,
            format!("/api/servers/{server}/backup/{backup}"),
            None::<&()>,
            None,
        )
        .await
    }

    pub async fn post_servers_server_backup_backup_abort(
        &self,
        server: uuid::Uuid,
        backup: uuid::Uuid,
    ) -> Result<super::servers_server_backup_backup_abort::post::Response, ApiHttpError> {
        request_impl(
            self,
            Method::POST,
            format!("/api/servers/{server}/backup/{backup}/abort"),
            None::<&()>,
            None,
        )
        .await
    }

    pub async fn post_servers_server_backup_backup_restore(
        &self,
        server: uuid::Uuid,
        backup: uuid::Uuid,
        data: &super::servers_server_backup_backup_restore::post::RequestBody,
    ) -> Result<super::servers_server_backup_backup_restore::post::Response, ApiHttpError> {
        request_impl(
            self,
            Method::POST,
            format!("/api/servers/{server}/backup/{backup}/restore"),
            Some(data),
            None,
        )
        .await
    }

    pub async fn post_servers_server_commands(
        &self,
        server: uuid::Uuid,
        data: &super::servers_server_commands::post::RequestBody,
    ) -> Result<super::servers_server_commands::post::Response, ApiHttpError> {
        request_impl(
            self,
            Method::POST,
            format!("/api/servers/{server}/commands"),
            Some(data),
            None,
        )
        .await
    }

    pub async fn post_servers_server_database_backup(
        &self,
        server: uuid::Uuid,
        data: &super::servers_server_database_backup::post::RequestBody,
    ) -> Result<super::servers_server_database_backup::post::Response, ApiHttpError> {
        request_impl(
            self,
            Method::POST,
            format!("/api/servers/{server}/database-backup"),
            Some(data),
            None,
        )
        .await
    }

    pub async fn post_servers_server_database_backup_backup_restore(
        &self,
        server: uuid::Uuid,
        backup: uuid::Uuid,
        data: &super::servers_server_database_backup_backup_restore::post::RequestBody,
    ) -> Result<super::servers_server_database_backup_backup_restore::post::Response, ApiHttpError>
    {
        request_impl(
            self,
            Method::POST,
            format!("/api/servers/{server}/database-backup/{backup}/restore"),
            Some(data),
            None,
        )
        .await
    }

    pub async fn post_servers_server_files_chmod(
        &self,
        server: uuid::Uuid,
        data: &super::servers_server_files_chmod::post::RequestBody,
    ) -> Result<super::servers_server_files_chmod::post::Response, ApiHttpError> {
        request_impl(
            self,
            Method::POST,
            format!("/api/servers/{server}/files/chmod"),
            Some(&ServersServerFilesChmodPostBody {
                inner: data,
                ignored: &self.ignored,
            }),
            None,
        )
        .await
    }

    pub async fn post_servers_server_files_compress(
        &self,
        server: uuid::Uuid,
        data: &super::servers_server_files_compress::post::RequestBody,
    ) -> Result<super::servers_server_files_compress::post::Response, ApiHttpError> {
        self.post_servers_server_files_compress_with(server, data, &Default::default())
            .await
    }

    pub async fn post_servers_server_files_compress_with(
        &self,
        server: uuid::Uuid,
        data: &super::servers_server_files_compress::post::RequestBody,
        extra: &super::servers_server_files_compress::post::Extra,
    ) -> Result<super::servers_server_files_compress::post::Response, ApiHttpError> {
        request_impl(
            self,
            Method::POST,
            format!("/api/servers/{server}/files/compress"),
            Some(&ServersServerFilesCompressPostBody {
                inner: data,
                ignored: &self.ignored,
                wildcards: &extra.wildcards,
            }),
            None,
        )
        .await
    }

    pub async fn get_servers_server_files_contents(
        &self,
        server: uuid::Uuid,
        query: &super::servers_server_files_contents::get::Query,
    ) -> Result<super::servers_server_files_contents::get::Response, ApiHttpError> {
        let mut query_parts: Vec<compact_str::CompactString> = Vec::new();
        if let Some(value) = &query.file {
            query_parts.push(format!("file={}", urlencoding::encode(value)).into());
        }
        if let Some(value) = query.download {
            query_parts.push(format!("download={}", value).into());
        }
        if let Some(value) = query.max_size {
            query_parts.push(format!("max_size={}", value).into());
        }
        if let Some(value) = &query.ignored {
            for value in value {
                query_parts.push(format!("ignored={}", urlencoding::encode(value)).into());
            }
        }
        let query = if query_parts.is_empty() {
            String::new()
        } else {
            format!("?{}", query_parts.join("&"))
        };
        request_impl(
            self,
            Method::GET,
            format!("/api/servers/{server}/files/contents{query}"),
            None::<&()>,
            None,
        )
        .await
    }

    pub async fn post_servers_server_files_copy(
        &self,
        server: uuid::Uuid,
        data: &super::servers_server_files_copy::post::RequestBody,
    ) -> Result<super::servers_server_files_copy::post::Response, ApiHttpError> {
        request_impl(
            self,
            Method::POST,
            format!("/api/servers/{server}/files/copy"),
            Some(&ServersServerFilesCopyPostBody {
                inner: data,
                ignored: &self.ignored,
            }),
            None,
        )
        .await
    }

    pub async fn post_servers_server_files_copy_many(
        &self,
        server: uuid::Uuid,
        data: &super::servers_server_files_copy_many::post::RequestBody,
    ) -> Result<super::servers_server_files_copy_many::post::Response, ApiHttpError> {
        request_impl(
            self,
            Method::POST,
            format!("/api/servers/{server}/files/copy-many"),
            Some(&ServersServerFilesCopyManyPostBody {
                inner: data,
                ignored: &self.ignored,
            }),
            None,
        )
        .await
    }

    pub async fn post_servers_server_files_copy_remote(
        &self,
        server: uuid::Uuid,
        data: &super::servers_server_files_copy_remote::post::RequestBody,
    ) -> Result<super::servers_server_files_copy_remote::post::Response, ApiHttpError> {
        self.post_servers_server_files_copy_remote_with(server, data, &Default::default())
            .await
    }

    pub async fn post_servers_server_files_copy_remote_with(
        &self,
        server: uuid::Uuid,
        data: &super::servers_server_files_copy_remote::post::RequestBody,
        extra: &super::servers_server_files_copy_remote::post::Extra,
    ) -> Result<super::servers_server_files_copy_remote::post::Response, ApiHttpError> {
        request_impl(
            self,
            Method::POST,
            format!("/api/servers/{server}/files/copy-remote"),
            Some(&ServersServerFilesCopyRemotePostBody {
                inner: data,
                ignored: &self.ignored,
                destination_ignored: &self.destination_ignored,
                overwrite: &extra.overwrite,
            }),
            None,
        )
        .await
    }

    pub async fn post_servers_server_files_create_directory(
        &self,
        server: uuid::Uuid,
        data: &super::servers_server_files_create_directory::post::RequestBody,
    ) -> Result<super::servers_server_files_create_directory::post::Response, ApiHttpError> {
        request_impl(
            self,
            Method::POST,
            format!("/api/servers/{server}/files/create-directory"),
            Some(&ServersServerFilesCreateDirectoryPostBody {
                inner: data,
                ignored: &self.ignored,
            }),
            None,
        )
        .await
    }

    pub async fn post_servers_server_files_create_symlink(
        &self,
        server: uuid::Uuid,
        data: &super::servers_server_files_create_symlink::post::RequestBody,
    ) -> Result<super::servers_server_files_create_symlink::post::Response, ApiHttpError> {
        request_impl(
            self,
            Method::POST,
            format!("/api/servers/{server}/files/create-symlink"),
            Some(&ServersServerFilesCreateSymlinkPostBody {
                inner: data,
                ignored: &self.ignored,
            }),
            None,
        )
        .await
    }

    pub async fn post_servers_server_files_decompress(
        &self,
        server: uuid::Uuid,
        data: &super::servers_server_files_decompress::post::RequestBody,
    ) -> Result<super::servers_server_files_decompress::post::Response, ApiHttpError> {
        request_impl(
            self,
            Method::POST,
            format!("/api/servers/{server}/files/decompress"),
            Some(&ServersServerFilesDecompressPostBody {
                inner: data,
                ignored: &self.ignored,
            }),
            None,
        )
        .await
    }

    pub async fn post_servers_server_files_delete(
        &self,
        server: uuid::Uuid,
        data: &super::servers_server_files_delete::post::RequestBody,
    ) -> Result<super::servers_server_files_delete::post::Response, ApiHttpError> {
        self.post_servers_server_files_delete_with(server, data, &Default::default())
            .await
    }

    pub async fn post_servers_server_files_delete_with(
        &self,
        server: uuid::Uuid,
        data: &super::servers_server_files_delete::post::RequestBody,
        extra: &super::servers_server_files_delete::post::Extra,
    ) -> Result<super::servers_server_files_delete::post::Response, ApiHttpError> {
        request_impl(
            self,
            Method::POST,
            format!("/api/servers/{server}/files/delete"),
            Some(&ServersServerFilesDeletePostBody {
                inner: data,
                ignored: &self.ignored,
                wildcards: &extra.wildcards,
            }),
            None,
        )
        .await
    }

    pub async fn get_servers_server_files_directory_sizes(
        &self,
        server: uuid::Uuid,
        query: &super::servers_server_files_directory_sizes::get::Query,
    ) -> Result<super::servers_server_files_directory_sizes::get::Response, ApiHttpError> {
        let mut query_parts: Vec<compact_str::CompactString> = Vec::new();
        if let Some(value) = &query.directory {
            query_parts.push(format!("directory={}", urlencoding::encode(value)).into());
        }
        if let Some(value) = query.depth {
            query_parts.push(format!("depth={}", value).into());
        }
        if let Some(value) = &query.ignored {
            for value in value {
                query_parts.push(format!("ignored={}", urlencoding::encode(value)).into());
            }
        }
        let query = if query_parts.is_empty() {
            String::new()
        } else {
            format!("?{}", query_parts.join("&"))
        };
        request_impl(
            self,
            Method::GET,
            format!("/api/servers/{server}/files/directory-sizes{query}"),
            None::<&()>,
            None,
        )
        .await
    }

    pub async fn get_servers_server_files_fingerprints(
        &self,
        server: uuid::Uuid,
        query: &super::servers_server_files_fingerprints::get::Query,
    ) -> Result<super::servers_server_files_fingerprints::get::Response, ApiHttpError> {
        let mut query_parts: Vec<compact_str::CompactString> = Vec::new();
        if let Some(value) = query.algorithm {
            query_parts.push(format!("algorithm={}", value).into());
        }
        if let Some(value) = &query.files {
            for value in value {
                query_parts.push(format!("files={}", urlencoding::encode(value)).into());
            }
        }
        if let Some(value) = &query.ignored {
            for value in value {
                query_parts.push(format!("ignored={}", urlencoding::encode(value)).into());
            }
        }
        let query = if query_parts.is_empty() {
            String::new()
        } else {
            format!("?{}", query_parts.join("&"))
        };
        request_impl(
            self,
            Method::GET,
            format!("/api/servers/{server}/files/fingerprints{query}"),
            None::<&()>,
            None,
        )
        .await
    }

    pub async fn post_servers_server_files_ignore_matches(
        &self,
        server: uuid::Uuid,
        data: &super::servers_server_files_ignore_matches::post::RequestBody,
    ) -> Result<super::servers_server_files_ignore_matches::post::Response, ApiHttpError> {
        request_impl(
            self,
            Method::POST,
            format!("/api/servers/{server}/files/ignore-matches"),
            Some(&ServersServerFilesIgnoreMatchesPostBody {
                inner: data,
                ignored: &self.ignored,
            }),
            None,
        )
        .await
    }

    pub async fn get_servers_server_files_largest_directories(
        &self,
        server: uuid::Uuid,
        query: &super::servers_server_files_largest_directories::get::Query,
    ) -> Result<super::servers_server_files_largest_directories::get::Response, ApiHttpError> {
        let mut query_parts: Vec<compact_str::CompactString> = Vec::new();
        if let Some(value) = &query.directory {
            query_parts.push(format!("directory={}", urlencoding::encode(value)).into());
        }
        if let Some(value) = &query.ignored {
            for value in value {
                query_parts.push(format!("ignored={}", urlencoding::encode(value)).into());
            }
        }
        let query = if query_parts.is_empty() {
            String::new()
        } else {
            format!("?{}", query_parts.join("&"))
        };
        request_impl(
            self,
            Method::GET,
            format!("/api/servers/{server}/files/largest-directories{query}"),
            None::<&()>,
            None,
        )
        .await
    }

    pub async fn get_servers_server_files_lines(
        &self,
        server: uuid::Uuid,
        query: &super::servers_server_files_lines::get::Query,
    ) -> Result<super::servers_server_files_lines::get::Response, ApiHttpError> {
        let mut query_parts: Vec<compact_str::CompactString> = Vec::new();
        if let Some(value) = &query.file {
            query_parts.push(format!("file={}", urlencoding::encode(value)).into());
        }
        if let Some(value) = query.start_line {
            query_parts.push(format!("start_line={}", value).into());
        }
        if let Some(value) = query.end_line {
            query_parts.push(format!("end_line={}", value).into());
        }
        if let Some(value) = query.max_size {
            query_parts.push(format!("max_size={}", value).into());
        }
        if let Some(value) = &query.ignored {
            for value in value {
                query_parts.push(format!("ignored={}", urlencoding::encode(value)).into());
            }
        }
        let query = if query_parts.is_empty() {
            String::new()
        } else {
            format!("?{}", query_parts.join("&"))
        };
        request_impl(
            self,
            Method::GET,
            format!("/api/servers/{server}/files/lines{query}"),
            None::<&()>,
            None,
        )
        .await
    }

    pub async fn get_servers_server_files_list(
        &self,
        server: uuid::Uuid,
        query: &super::servers_server_files_list::get::Query,
    ) -> Result<super::servers_server_files_list::get::Response, ApiHttpError> {
        let mut query_parts: Vec<compact_str::CompactString> = Vec::new();
        if let Some(value) = &query.directory {
            query_parts.push(format!("directory={}", urlencoding::encode(value)).into());
        }
        if let Some(value) = &query.ignored {
            for value in value {
                query_parts.push(format!("ignored={}", urlencoding::encode(value)).into());
            }
        }
        if let Some(value) = query.per_page {
            query_parts.push(format!("per_page={}", value).into());
        }
        if let Some(value) = query.page {
            query_parts.push(format!("page={}", value).into());
        }
        if let Some(value) = query.sort {
            query_parts.push(format!("sort={}", value).into());
        }
        let query = if query_parts.is_empty() {
            String::new()
        } else {
            format!("?{}", query_parts.join("&"))
        };
        request_impl(
            self,
            Method::GET,
            format!("/api/servers/{server}/files/list{query}"),
            None::<&()>,
            None,
        )
        .await
    }

    pub async fn get_servers_server_files_list_directory(
        &self,
        server: uuid::Uuid,
        query: &super::servers_server_files_list_directory::get::Query,
    ) -> Result<super::servers_server_files_list_directory::get::Response, ApiHttpError> {
        let mut query_parts: Vec<compact_str::CompactString> = Vec::new();
        if let Some(value) = &query.directory {
            query_parts.push(format!("directory={}", urlencoding::encode(value)).into());
        }
        let query = if query_parts.is_empty() {
            String::new()
        } else {
            format!("?{}", query_parts.join("&"))
        };
        request_impl(
            self,
            Method::GET,
            format!("/api/servers/{server}/files/list-directory{query}"),
            None::<&()>,
            None,
        )
        .await
    }

    pub async fn get_servers_server_files_operations(
        &self,
        server: uuid::Uuid,
    ) -> Result<super::servers_server_files_operations::get::Response, ApiHttpError> {
        request_impl(
            self,
            Method::GET,
            format!("/api/servers/{server}/files/operations"),
            None::<&()>,
            None,
        )
        .await
    }

    pub async fn delete_servers_server_files_operations_operation(
        &self,
        server: uuid::Uuid,
        operation: uuid::Uuid,
    ) -> Result<super::servers_server_files_operations_operation::delete::Response, ApiHttpError>
    {
        request_impl(
            self,
            Method::DELETE,
            format!("/api/servers/{server}/files/operations/{operation}"),
            None::<&()>,
            None,
        )
        .await
    }

    pub async fn post_servers_server_files_patch(
        &self,
        server: uuid::Uuid,
        data: &super::servers_server_files_patch::post::RequestBody,
    ) -> Result<super::servers_server_files_patch::post::Response, ApiHttpError> {
        request_impl(
            self,
            Method::POST,
            format!("/api/servers/{server}/files/patch"),
            Some(&ServersServerFilesPatchPostBody {
                inner: data,
                ignored: &self.ignored,
            }),
            None,
        )
        .await
    }

    pub async fn get_servers_server_files_pull(
        &self,
        server: uuid::Uuid,
    ) -> Result<super::servers_server_files_pull::get::Response, ApiHttpError> {
        request_impl(
            self,
            Method::GET,
            format!("/api/servers/{server}/files/pull"),
            None::<&()>,
            None,
        )
        .await
    }

    pub async fn post_servers_server_files_pull(
        &self,
        server: uuid::Uuid,
        data: &super::servers_server_files_pull::post::RequestBody,
    ) -> Result<super::servers_server_files_pull::post::Response, ApiHttpError> {
        request_impl(
            self,
            Method::POST,
            format!("/api/servers/{server}/files/pull"),
            Some(&ServersServerFilesPullPostBody {
                inner: data,
                ignored: &self.ignored,
            }),
            None,
        )
        .await
    }

    pub async fn post_servers_server_files_pull_query(
        &self,
        server: uuid::Uuid,
        data: &super::servers_server_files_pull_query::post::RequestBody,
    ) -> Result<super::servers_server_files_pull_query::post::Response, ApiHttpError> {
        request_impl(
            self,
            Method::POST,
            format!("/api/servers/{server}/files/pull/query"),
            Some(data),
            None,
        )
        .await
    }

    pub async fn delete_servers_server_files_pull_pull(
        &self,
        server: uuid::Uuid,
        pull: uuid::Uuid,
    ) -> Result<super::servers_server_files_pull_pull::delete::Response, ApiHttpError> {
        request_impl(
            self,
            Method::DELETE,
            format!("/api/servers/{server}/files/pull/{pull}"),
            None::<&()>,
            None,
        )
        .await
    }

    pub async fn put_servers_server_files_rename(
        &self,
        server: uuid::Uuid,
        data: &super::servers_server_files_rename::put::RequestBody,
    ) -> Result<super::servers_server_files_rename::put::Response, ApiHttpError> {
        self.put_servers_server_files_rename_with(server, data, &Default::default())
            .await
    }

    pub async fn put_servers_server_files_rename_with(
        &self,
        server: uuid::Uuid,
        data: &super::servers_server_files_rename::put::RequestBody,
        extra: &super::servers_server_files_rename::put::Extra,
    ) -> Result<super::servers_server_files_rename::put::Response, ApiHttpError> {
        request_impl(
            self,
            Method::PUT,
            format!("/api/servers/{server}/files/rename"),
            Some(&ServersServerFilesRenamePutBody {
                inner: data,
                ignored: &self.ignored,
                create_directories: &extra.create_directories,
            }),
            None,
        )
        .await
    }

    pub async fn get_servers_server_files_revisions(
        &self,
        server: uuid::Uuid,
        query: &super::servers_server_files_revisions::get::Query,
    ) -> Result<super::servers_server_files_revisions::get::Response, ApiHttpError> {
        let mut query_parts: Vec<compact_str::CompactString> = Vec::new();
        if let Some(value) = &query.file {
            query_parts.push(format!("file={}", urlencoding::encode(value)).into());
        }
        if let Some(value) = &query.ignored {
            for value in value {
                query_parts.push(format!("ignored={}", urlencoding::encode(value)).into());
            }
        }
        let query = if query_parts.is_empty() {
            String::new()
        } else {
            format!("?{}", query_parts.join("&"))
        };
        request_impl(
            self,
            Method::GET,
            format!("/api/servers/{server}/files/revisions{query}"),
            None::<&()>,
            None,
        )
        .await
    }

    pub async fn get_servers_server_files_revisions_revision(
        &self,
        server: uuid::Uuid,
        revision: i64,
        query: &super::servers_server_files_revisions_revision::get::Query,
    ) -> Result<super::servers_server_files_revisions_revision::get::Response, ApiHttpError> {
        let mut query_parts: Vec<compact_str::CompactString> = Vec::new();
        if let Some(value) = &query.file {
            query_parts.push(format!("file={}", urlencoding::encode(value)).into());
        }
        if let Some(value) = &query.ignored {
            for value in value {
                query_parts.push(format!("ignored={}", urlencoding::encode(value)).into());
            }
        }
        let query = if query_parts.is_empty() {
            String::new()
        } else {
            format!("?{}", query_parts.join("&"))
        };
        request_impl(
            self,
            Method::GET,
            format!("/api/servers/{server}/files/revisions/{revision}{query}"),
            None::<&()>,
            None,
        )
        .await
    }

    pub async fn post_servers_server_files_search(
        &self,
        server: uuid::Uuid,
        data: &super::servers_server_files_search::post::RequestBody,
    ) -> Result<super::servers_server_files_search::post::Response, ApiHttpError> {
        self.post_servers_server_files_search_with(server, data, &Default::default())
            .await
    }

    pub async fn post_servers_server_files_search_with(
        &self,
        server: uuid::Uuid,
        data: &super::servers_server_files_search::post::RequestBody,
        extra: &super::servers_server_files_search::post::Extra,
    ) -> Result<super::servers_server_files_search::post::Response, ApiHttpError> {
        request_impl(
            self,
            Method::POST,
            format!("/api/servers/{server}/files/search"),
            Some(&ServersServerFilesSearchPostBody {
                inner: data,
                match_context: &extra.match_context,
            }),
            None,
        )
        .await
    }

    pub async fn post_servers_server_files_sqlite_query(
        &self,
        server: uuid::Uuid,
        data: &super::servers_server_files_sqlite_query::post::RequestBody,
    ) -> Result<super::servers_server_files_sqlite_query::post::Response, ApiHttpError> {
        request_impl(
            self,
            Method::POST,
            format!("/api/servers/{server}/files/sqlite-query"),
            Some(&ServersServerFilesSqliteQueryPostBody {
                inner: data,
                ignored: &self.ignored,
            }),
            None,
        )
        .await
    }

    pub async fn post_servers_server_files_stat(
        &self,
        server: uuid::Uuid,
        data: &super::servers_server_files_stat::post::RequestBody,
    ) -> Result<super::servers_server_files_stat::post::Response, ApiHttpError> {
        request_impl(
            self,
            Method::POST,
            format!("/api/servers/{server}/files/stat"),
            Some(&ServersServerFilesStatPostBody {
                inner: data,
                ignored: &self.ignored,
            }),
            None,
        )
        .await
    }

    pub async fn get_servers_server_files_trash(
        &self,
        server: uuid::Uuid,
        query: &super::servers_server_files_trash::get::Query,
    ) -> Result<super::servers_server_files_trash::get::Response, ApiHttpError> {
        let mut query_parts: Vec<compact_str::CompactString> = Vec::new();
        if let Some(value) = &query.ignored {
            for value in value {
                query_parts.push(format!("ignored={}", urlencoding::encode(value)).into());
            }
        }
        if let Some(value) = query.per_page {
            query_parts.push(format!("per_page={}", value).into());
        }
        if let Some(value) = query.page {
            query_parts.push(format!("page={}", value).into());
        }
        let query = if query_parts.is_empty() {
            String::new()
        } else {
            format!("?{}", query_parts.join("&"))
        };
        request_impl(
            self,
            Method::GET,
            format!("/api/servers/{server}/files/trash{query}"),
            None::<&()>,
            None,
        )
        .await
    }

    pub async fn delete_servers_server_files_trash(
        &self,
        server: uuid::Uuid,
        query: &super::servers_server_files_trash::delete::Query,
    ) -> Result<super::servers_server_files_trash::delete::Response, ApiHttpError> {
        let mut query_parts: Vec<compact_str::CompactString> = Vec::new();
        if let Some(value) = &query.ignored {
            for value in value {
                query_parts.push(format!("ignored={}", urlencoding::encode(value)).into());
            }
        }
        let query = if query_parts.is_empty() {
            String::new()
        } else {
            format!("?{}", query_parts.join("&"))
        };
        request_impl(
            self,
            Method::DELETE,
            format!("/api/servers/{server}/files/trash{query}"),
            None::<&()>,
            None,
        )
        .await
    }

    pub async fn post_servers_server_files_trash(
        &self,
        server: uuid::Uuid,
        data: &super::servers_server_files_trash::post::RequestBody,
    ) -> Result<super::servers_server_files_trash::post::Response, ApiHttpError> {
        self.post_servers_server_files_trash_with(server, data, &Default::default())
            .await
    }

    pub async fn post_servers_server_files_trash_with(
        &self,
        server: uuid::Uuid,
        data: &super::servers_server_files_trash::post::RequestBody,
        extra: &super::servers_server_files_trash::post::Extra,
    ) -> Result<super::servers_server_files_trash::post::Response, ApiHttpError> {
        request_impl(
            self,
            Method::POST,
            format!("/api/servers/{server}/files/trash"),
            Some(&ServersServerFilesTrashPostBody {
                inner: data,
                ignored: &self.ignored,
                wildcards: &extra.wildcards,
            }),
            None,
        )
        .await
    }

    pub async fn post_servers_server_files_trash_purge(
        &self,
        server: uuid::Uuid,
        data: &super::servers_server_files_trash_purge::post::RequestBody,
    ) -> Result<super::servers_server_files_trash_purge::post::Response, ApiHttpError> {
        request_impl(
            self,
            Method::POST,
            format!("/api/servers/{server}/files/trash/purge"),
            Some(&ServersServerFilesTrashPurgePostBody {
                inner: data,
                ignored: &self.ignored,
            }),
            None,
        )
        .await
    }

    pub async fn post_servers_server_files_trash_restore(
        &self,
        server: uuid::Uuid,
        data: &super::servers_server_files_trash_restore::post::RequestBody,
    ) -> Result<super::servers_server_files_trash_restore::post::Response, ApiHttpError> {
        request_impl(
            self,
            Method::POST,
            format!("/api/servers/{server}/files/trash/restore"),
            Some(&ServersServerFilesTrashRestorePostBody {
                inner: data,
                ignored: &self.ignored,
            }),
            None,
        )
        .await
    }

    pub async fn get_servers_server_files_trash_entry(
        &self,
        server: uuid::Uuid,
        entry: uuid::Uuid,
        query: &super::servers_server_files_trash_entry::get::Query,
    ) -> Result<super::servers_server_files_trash_entry::get::Response, ApiHttpError> {
        let mut query_parts: Vec<compact_str::CompactString> = Vec::new();
        if let Some(value) = &query.ignored {
            for value in value {
                query_parts.push(format!("ignored={}", urlencoding::encode(value)).into());
            }
        }
        let query = if query_parts.is_empty() {
            String::new()
        } else {
            format!("?{}", query_parts.join("&"))
        };
        request_impl(
            self,
            Method::GET,
            format!("/api/servers/{server}/files/trash/{entry}{query}"),
            None::<&()>,
            None,
        )
        .await
    }

    pub async fn post_servers_server_files_trash_entry_restore(
        &self,
        server: uuid::Uuid,
        entry: uuid::Uuid,
        data: &super::servers_server_files_trash_entry_restore::post::RequestBody,
    ) -> Result<super::servers_server_files_trash_entry_restore::post::Response, ApiHttpError> {
        request_impl(
            self,
            Method::POST,
            format!("/api/servers/{server}/files/trash/{entry}/restore"),
            Some(&ServersServerFilesTrashEntryRestorePostBody {
                inner: data,
                ignored: &self.ignored,
            }),
            None,
        )
        .await
    }

    pub async fn post_servers_server_files_trash_entry_return(
        &self,
        server: uuid::Uuid,
        entry: uuid::Uuid,
        data: &super::servers_server_files_trash_entry_return::post::RequestBody,
    ) -> Result<super::servers_server_files_trash_entry_return::post::Response, ApiHttpError> {
        request_impl(
            self,
            Method::POST,
            format!("/api/servers/{server}/files/trash/{entry}/return"),
            Some(&ServersServerFilesTrashEntryReturnPostBody {
                inner: data,
                ignored: &self.ignored,
            }),
            None,
        )
        .await
    }

    pub async fn post_servers_server_files_write(
        &self,
        server: uuid::Uuid,
        data: super::servers_server_files_write::post::RequestBody,
        query: &super::servers_server_files_write::post::Query,
    ) -> Result<super::servers_server_files_write::post::Response, ApiHttpError> {
        let mut query_parts: Vec<compact_str::CompactString> = Vec::new();
        if let Some(value) = &query.file {
            query_parts.push(format!("file={}", urlencoding::encode(value)).into());
        }
        if let Some(value) = query.user {
            query_parts.push(format!("user={}", value).into());
        }
        if let Some(value) = &query.ignored {
            for value in value {
                query_parts.push(format!("ignored={}", urlencoding::encode(value)).into());
            }
        }
        let query = if query_parts.is_empty() {
            String::new()
        } else {
            format!("?{}", query_parts.join("&"))
        };
        request_impl(
            self,
            Method::POST,
            format!("/api/servers/{server}/files/write{query}"),
            None::<&()>,
            Some(data),
        )
        .await
    }

    pub async fn post_servers_server_install_abort(
        &self,
        server: uuid::Uuid,
    ) -> Result<super::servers_server_install_abort::post::Response, ApiHttpError> {
        request_impl(
            self,
            Method::POST,
            format!("/api/servers/{server}/install/abort"),
            None::<&()>,
            None,
        )
        .await
    }

    pub async fn get_servers_server_logs(
        &self,
        server: uuid::Uuid,
        query: &super::servers_server_logs::get::Query,
    ) -> Result<super::servers_server_logs::get::Response, ApiHttpError> {
        let mut query_parts: Vec<compact_str::CompactString> = Vec::new();
        if let Some(value) = query.lines {
            query_parts.push(format!("lines={}", value).into());
        }
        let query = if query_parts.is_empty() {
            String::new()
        } else {
            format!("?{}", query_parts.join("&"))
        };
        request_impl(
            self,
            Method::GET,
            format!("/api/servers/{server}/logs{query}"),
            None::<&()>,
            None,
        )
        .await
    }

    pub async fn get_servers_server_logs_crashes(
        &self,
        server: uuid::Uuid,
    ) -> Result<super::servers_server_logs_crashes::get::Response, ApiHttpError> {
        request_impl(
            self,
            Method::GET,
            format!("/api/servers/{server}/logs/crashes"),
            None::<&()>,
            None,
        )
        .await
    }

    pub async fn get_servers_server_logs_crashes_crash(
        &self,
        server: uuid::Uuid,
        crash: i64,
    ) -> Result<super::servers_server_logs_crashes_crash::get::Response, ApiHttpError> {
        request_impl(
            self,
            Method::GET,
            format!("/api/servers/{server}/logs/crashes/{crash}"),
            None::<&()>,
            None,
        )
        .await
    }

    pub async fn delete_servers_server_logs_crashes_crash(
        &self,
        server: uuid::Uuid,
        crash: i64,
    ) -> Result<super::servers_server_logs_crashes_crash::delete::Response, ApiHttpError> {
        request_impl(
            self,
            Method::DELETE,
            format!("/api/servers/{server}/logs/crashes/{crash}"),
            None::<&()>,
            None,
        )
        .await
    }

    pub async fn get_servers_server_logs_install(
        &self,
        server: uuid::Uuid,
        query: &super::servers_server_logs_install::get::Query,
    ) -> Result<super::servers_server_logs_install::get::Response, ApiHttpError> {
        let mut query_parts: Vec<compact_str::CompactString> = Vec::new();
        if let Some(value) = query.lines {
            query_parts.push(format!("lines={}", value).into());
        }
        let query = if query_parts.is_empty() {
            String::new()
        } else {
            format!("?{}", query_parts.join("&"))
        };
        request_impl(
            self,
            Method::GET,
            format!("/api/servers/{server}/logs/install{query}"),
            None::<&()>,
            None,
        )
        .await
    }

    pub async fn post_servers_server_power(
        &self,
        server: uuid::Uuid,
        data: &super::servers_server_power::post::RequestBody,
    ) -> Result<super::servers_server_power::post::Response, ApiHttpError> {
        request_impl(
            self,
            Method::POST,
            format!("/api/servers/{server}/power"),
            Some(data),
            None,
        )
        .await
    }

    pub async fn post_servers_server_reinstall(
        &self,
        server: uuid::Uuid,
        data: &super::servers_server_reinstall::post::RequestBody,
    ) -> Result<super::servers_server_reinstall::post::Response, ApiHttpError> {
        self.post_servers_server_reinstall_with(server, data, &Default::default())
            .await
    }

    pub async fn post_servers_server_reinstall_with(
        &self,
        server: uuid::Uuid,
        data: &super::servers_server_reinstall::post::RequestBody,
        extra: &super::servers_server_reinstall::post::Extra,
    ) -> Result<super::servers_server_reinstall::post::Response, ApiHttpError> {
        request_impl(
            self,
            Method::POST,
            format!("/api/servers/{server}/reinstall"),
            Some(&ServersServerReinstallPostBody {
                inner: data,
                start_on_completion: &extra.start_on_completion,
            }),
            None,
        )
        .await
    }

    pub async fn get_servers_server_schedules_schedule(
        &self,
        server: uuid::Uuid,
        schedule: uuid::Uuid,
    ) -> Result<super::servers_server_schedules_schedule::get::Response, ApiHttpError> {
        request_impl(
            self,
            Method::GET,
            format!("/api/servers/{server}/schedules/{schedule}"),
            None::<&()>,
            None,
        )
        .await
    }

    pub async fn post_servers_server_schedules_schedule_abort(
        &self,
        server: uuid::Uuid,
        schedule: uuid::Uuid,
    ) -> Result<super::servers_server_schedules_schedule_abort::post::Response, ApiHttpError> {
        request_impl(
            self,
            Method::POST,
            format!("/api/servers/{server}/schedules/{schedule}/abort"),
            None::<&()>,
            None,
        )
        .await
    }

    pub async fn post_servers_server_schedules_schedule_trigger(
        &self,
        server: uuid::Uuid,
        schedule: uuid::Uuid,
        data: &super::servers_server_schedules_schedule_trigger::post::RequestBody,
    ) -> Result<super::servers_server_schedules_schedule_trigger::post::Response, ApiHttpError>
    {
        request_impl(
            self,
            Method::POST,
            format!("/api/servers/{server}/schedules/{schedule}/trigger"),
            Some(data),
            None,
        )
        .await
    }

    pub async fn post_servers_server_script(
        &self,
        server: uuid::Uuid,
        data: &super::servers_server_script::post::RequestBody,
    ) -> Result<super::servers_server_script::post::Response, ApiHttpError> {
        request_impl(
            self,
            Method::POST,
            format!("/api/servers/{server}/script"),
            Some(data),
            None,
        )
        .await
    }

    pub async fn post_servers_server_sync(
        &self,
        server: uuid::Uuid,
        data: &super::servers_server_sync::post::RequestBody,
    ) -> Result<super::servers_server_sync::post::Response, ApiHttpError> {
        request_impl(
            self,
            Method::POST,
            format!("/api/servers/{server}/sync"),
            Some(data),
            None,
        )
        .await
    }

    pub async fn delete_servers_server_transfer(
        &self,
        server: uuid::Uuid,
    ) -> Result<super::servers_server_transfer::delete::Response, ApiHttpError> {
        request_impl(
            self,
            Method::DELETE,
            format!("/api/servers/{server}/transfer"),
            None::<&()>,
            None,
        )
        .await
    }

    pub async fn post_servers_server_transfer(
        &self,
        server: uuid::Uuid,
        data: &super::servers_server_transfer::post::RequestBody,
    ) -> Result<super::servers_server_transfer::post::Response, ApiHttpError> {
        request_impl(
            self,
            Method::POST,
            format!("/api/servers/{server}/transfer"),
            Some(data),
            None,
        )
        .await
    }

    pub async fn get_servers_server_utilization(
        &self,
        server: uuid::Uuid,
    ) -> Result<super::servers_server_utilization::get::Response, ApiHttpError> {
        request_impl(
            self,
            Method::GET,
            format!("/api/servers/{server}/utilization"),
            None::<&()>,
            None,
        )
        .await
    }

    pub async fn get_servers_server_utilization_history(
        &self,
        server: uuid::Uuid,
        query: &super::servers_server_utilization_history::get::Query,
    ) -> Result<super::servers_server_utilization_history::get::Response, ApiHttpError> {
        let mut query_parts: Vec<compact_str::CompactString> = Vec::new();
        if let Some(value) = query.start {
            query_parts.push(format!("start={}", urlencoding::encode(&value.to_rfc3339())).into());
        }
        if let Some(value) = query.end {
            query_parts.push(format!("end={}", urlencoding::encode(&value.to_rfc3339())).into());
        }
        if let Some(value) = query.points {
            query_parts.push(format!("points={}", value).into());
        }
        let query = if query_parts.is_empty() {
            String::new()
        } else {
            format!("?{}", query_parts.join("&"))
        };
        request_impl(
            self,
            Method::GET,
            format!("/api/servers/{server}/utilization/history{query}"),
            None::<&()>,
            None,
        )
        .await
    }

    pub async fn get_servers_server_version(
        &self,
        server: uuid::Uuid,
        query: &super::servers_server_version::get::Query,
    ) -> Result<super::servers_server_version::get::Response, ApiHttpError> {
        let mut query_parts: Vec<compact_str::CompactString> = Vec::new();
        if let Some(value) = query.game {
            query_parts.push(format!("game={}", value).into());
        }
        let query = if query_parts.is_empty() {
            String::new()
        } else {
            format!("?{}", query_parts.join("&"))
        };
        request_impl(
            self,
            Method::GET,
            format!("/api/servers/{server}/version{query}"),
            None::<&()>,
            None,
        )
        .await
    }

    pub async fn post_servers_server_ws_broadcast(
        &self,
        server: uuid::Uuid,
        data: &super::servers_server_ws_broadcast::post::RequestBody,
    ) -> Result<super::servers_server_ws_broadcast::post::Response, ApiHttpError> {
        request_impl(
            self,
            Method::POST,
            format!("/api/servers/{server}/ws/broadcast"),
            Some(data),
            None,
        )
        .await
    }

    pub async fn post_servers_server_ws_deny(
        &self,
        server: uuid::Uuid,
        data: &super::servers_server_ws_deny::post::RequestBody,
    ) -> Result<super::servers_server_ws_deny::post::Response, ApiHttpError> {
        request_impl(
            self,
            Method::POST,
            format!("/api/servers/{server}/ws/deny"),
            Some(data),
            None,
        )
        .await
    }

    pub async fn post_servers_server_ws_permissions(
        &self,
        server: uuid::Uuid,
        data: &super::servers_server_ws_permissions::post::RequestBody,
    ) -> Result<super::servers_server_ws_permissions::post::Response, ApiHttpError> {
        request_impl(
            self,
            Method::POST,
            format!("/api/servers/{server}/ws/permissions"),
            Some(data),
            None,
        )
        .await
    }

    pub async fn get_system(&self) -> Result<super::system::get::Response, ApiHttpError> {
        request_impl(self, Method::GET, "/api/system", None::<&()>, None).await
    }

    pub async fn post_system_backups_test(
        &self,
        data: &super::system_backups_test::post::RequestBody,
    ) -> Result<super::system_backups_test::post::Response, ApiHttpError> {
        request_impl(
            self,
            Method::POST,
            "/api/system/backups/test",
            Some(data),
            None,
        )
        .await
    }

    pub async fn get_system_config(
        &self,
    ) -> Result<super::system_config::get::Response, ApiHttpError> {
        request_impl(self, Method::GET, "/api/system/config", None::<&()>, None).await
    }

    pub async fn get_system_ips(&self) -> Result<super::system_ips::get::Response, ApiHttpError> {
        request_impl(self, Method::GET, "/api/system/ips", None::<&()>, None).await
    }

    pub async fn get_system_logs(&self) -> Result<super::system_logs::get::Response, ApiHttpError> {
        request_impl(self, Method::GET, "/api/system/logs", None::<&()>, None).await
    }

    pub async fn get_system_logs_file(
        &self,
        file: &str,
        query: &super::system_logs_file::get::Query,
    ) -> Result<super::system_logs_file::get::Response, ApiHttpError> {
        let file = urlencoding::encode(file);
        let mut query_parts: Vec<compact_str::CompactString> = Vec::new();
        if let Some(value) = query.lines {
            query_parts.push(format!("lines={}", value).into());
        }
        let query = if query_parts.is_empty() {
            String::new()
        } else {
            format!("?{}", query_parts.join("&"))
        };
        request_impl(
            self,
            Method::GET,
            format!("/api/system/logs/{file}{query}"),
            None::<&()>,
            None,
        )
        .await
    }

    pub async fn get_system_overview(
        &self,
    ) -> Result<super::system_overview::get::Response, ApiHttpError> {
        request_impl(self, Method::GET, "/api/system/overview", None::<&()>, None).await
    }

    pub async fn get_system_restic_prune(
        &self,
    ) -> Result<super::system_restic_prune::get::Response, ApiHttpError> {
        request_impl(
            self,
            Method::GET,
            "/api/system/restic/prune",
            None::<&()>,
            None,
        )
        .await
    }

    pub async fn post_system_restic_prune(
        &self,
        data: &super::system_restic_prune::post::RequestBody,
    ) -> Result<super::system_restic_prune::post::Response, ApiHttpError> {
        request_impl(
            self,
            Method::POST,
            "/api/system/restic/prune",
            Some(data),
            None,
        )
        .await
    }

    pub async fn get_system_restic_stats(
        &self,
    ) -> Result<super::system_restic_stats::get::Response, ApiHttpError> {
        request_impl(
            self,
            Method::GET,
            "/api/system/restic/stats",
            None::<&()>,
            None,
        )
        .await
    }

    pub async fn post_system_restic_stats(
        &self,
        data: &super::system_restic_stats::post::RequestBody,
    ) -> Result<super::system_restic_stats::post::Response, ApiHttpError> {
        request_impl(
            self,
            Method::POST,
            "/api/system/restic/stats",
            Some(data),
            None,
        )
        .await
    }

    pub async fn get_system_restic_unlock(
        &self,
    ) -> Result<super::system_restic_unlock::get::Response, ApiHttpError> {
        request_impl(
            self,
            Method::GET,
            "/api/system/restic/unlock",
            None::<&()>,
            None,
        )
        .await
    }

    pub async fn post_system_restic_unlock(
        &self,
        data: &super::system_restic_unlock::post::RequestBody,
    ) -> Result<super::system_restic_unlock::post::Response, ApiHttpError> {
        request_impl(
            self,
            Method::POST,
            "/api/system/restic/unlock",
            Some(data),
            None,
        )
        .await
    }

    pub async fn get_system_stats(
        &self,
    ) -> Result<super::system_stats::get::Response, ApiHttpError> {
        request_impl(self, Method::GET, "/api/system/stats", None::<&()>, None).await
    }

    pub async fn post_system_upgrade(
        &self,
        data: &super::system_upgrade::post::RequestBody,
    ) -> Result<super::system_upgrade::post::Response, ApiHttpError> {
        request_impl(self, Method::POST, "/api/system/upgrade", Some(data), None).await
    }

    pub async fn post_system_upgrade_check(
        &self,
        data: &super::system_upgrade_check::post::RequestBody,
    ) -> Result<super::system_upgrade_check::post::Response, ApiHttpError> {
        request_impl(
            self,
            Method::POST,
            "/api/system/upgrade/check",
            Some(data),
            None,
        )
        .await
    }

    pub async fn get_transfers(&self) -> Result<super::transfers::get::Response, ApiHttpError> {
        request_impl(self, Method::GET, "/api/transfers", None::<&()>, None).await
    }

    pub async fn post_transfers(&self) -> Result<super::transfers::post::Response, ApiHttpError> {
        request_impl(self, Method::POST, "/api/transfers", None::<&()>, None).await
    }

    pub async fn get_transfers_capabilities(
        &self,
    ) -> Result<super::transfers_capabilities::get::Response, ApiHttpError> {
        request_impl(
            self,
            Method::GET,
            "/api/transfers/capabilities",
            None::<&()>,
            None,
        )
        .await
    }

    pub async fn post_transfers_files(
        &self,
    ) -> Result<super::transfers_files::post::Response, ApiHttpError> {
        request_impl(
            self,
            Method::POST,
            "/api/transfers/files",
            None::<&()>,
            None,
        )
        .await
    }

    pub async fn post_transfers_files_stat(
        &self,
        data: &super::transfers_files_stat::post::RequestBody,
    ) -> Result<super::transfers_files_stat::post::Response, ApiHttpError> {
        request_impl(
            self,
            Method::POST,
            "/api/transfers/files/stat",
            Some(data),
            None,
        )
        .await
    }

    pub async fn get_transfers_query(
        &self,
    ) -> Result<super::transfers_query::get::Response, ApiHttpError> {
        request_impl(self, Method::GET, "/api/transfers/query", None::<&()>, None).await
    }

    pub async fn delete_transfers_server(
        &self,
        server: uuid::Uuid,
    ) -> Result<super::transfers_server::delete::Response, ApiHttpError> {
        request_impl(
            self,
            Method::DELETE,
            format!("/api/transfers/{server}"),
            None::<&()>,
            None,
        )
        .await
    }

    pub async fn post_update(
        &self,
        data: &super::update::post::RequestBody,
    ) -> Result<super::update::post::Response, ApiHttpError> {
        request_impl(self, Method::POST, "/api/update", Some(data), None).await
    }
}

#[derive(Serialize)]
struct BackupsBackupExportPostBody<'a> {
    #[serde(flatten)]
    inner: &'a super::backups_backup_export::post::RequestBody,
    ignored: &'a Vec<compact_str::CompactString>,
}

#[derive(Serialize)]
struct ServersServerBackupPostBody<'a> {
    #[serde(flatten)]
    inner: &'a super::servers_server_backup::post::RequestBody,
    forced_ignore: &'a compact_str::CompactString,
}

#[derive(Serialize)]
struct ServersServerFilesChmodPostBody<'a> {
    #[serde(flatten)]
    inner: &'a super::servers_server_files_chmod::post::RequestBody,
    ignored: &'a Vec<compact_str::CompactString>,
}

#[derive(Serialize)]
struct ServersServerFilesCompressPostBody<'a> {
    #[serde(flatten)]
    inner: &'a super::servers_server_files_compress::post::RequestBody,
    ignored: &'a Vec<compact_str::CompactString>,
    wildcards: &'a bool,
}

#[derive(Serialize)]
struct ServersServerFilesCopyPostBody<'a> {
    #[serde(flatten)]
    inner: &'a super::servers_server_files_copy::post::RequestBody,
    ignored: &'a Vec<compact_str::CompactString>,
}

#[derive(Serialize)]
struct ServersServerFilesCopyManyPostBody<'a> {
    #[serde(flatten)]
    inner: &'a super::servers_server_files_copy_many::post::RequestBody,
    ignored: &'a Vec<compact_str::CompactString>,
}

#[derive(Serialize)]
struct ServersServerFilesCopyRemotePostBody<'a> {
    #[serde(flatten)]
    inner: &'a super::servers_server_files_copy_remote::post::RequestBody,
    ignored: &'a Vec<compact_str::CompactString>,
    destination_ignored: &'a Vec<compact_str::CompactString>,
    overwrite: &'a bool,
}

#[derive(Serialize)]
struct ServersServerFilesCreateDirectoryPostBody<'a> {
    #[serde(flatten)]
    inner: &'a super::servers_server_files_create_directory::post::RequestBody,
    ignored: &'a Vec<compact_str::CompactString>,
}

#[derive(Serialize)]
struct ServersServerFilesCreateSymlinkPostBody<'a> {
    #[serde(flatten)]
    inner: &'a super::servers_server_files_create_symlink::post::RequestBody,
    ignored: &'a Vec<compact_str::CompactString>,
}

#[derive(Serialize)]
struct ServersServerFilesDecompressPostBody<'a> {
    #[serde(flatten)]
    inner: &'a super::servers_server_files_decompress::post::RequestBody,
    ignored: &'a Vec<compact_str::CompactString>,
}

#[derive(Serialize)]
struct ServersServerFilesDeletePostBody<'a> {
    #[serde(flatten)]
    inner: &'a super::servers_server_files_delete::post::RequestBody,
    ignored: &'a Vec<compact_str::CompactString>,
    wildcards: &'a bool,
}

#[derive(Serialize)]
struct ServersServerFilesIgnoreMatchesPostBody<'a> {
    #[serde(flatten)]
    inner: &'a super::servers_server_files_ignore_matches::post::RequestBody,
    ignored: &'a Vec<compact_str::CompactString>,
}

#[derive(Serialize)]
struct ServersServerFilesPatchPostBody<'a> {
    #[serde(flatten)]
    inner: &'a super::servers_server_files_patch::post::RequestBody,
    ignored: &'a Vec<compact_str::CompactString>,
}

#[derive(Serialize)]
struct ServersServerFilesPullPostBody<'a> {
    #[serde(flatten)]
    inner: &'a super::servers_server_files_pull::post::RequestBody,
    ignored: &'a Vec<compact_str::CompactString>,
}

#[derive(Serialize)]
struct ServersServerFilesRenamePutBody<'a> {
    #[serde(flatten)]
    inner: &'a super::servers_server_files_rename::put::RequestBody,
    ignored: &'a Vec<compact_str::CompactString>,
    create_directories: &'a bool,
}

#[derive(Serialize)]
struct ServersServerFilesSearchPostBody<'a> {
    #[serde(flatten)]
    inner: &'a super::servers_server_files_search::post::RequestBody,
    match_context: &'a Option<super::servers_server_files_search::post::ExtraMatchContext>,
}

#[derive(Serialize)]
struct ServersServerFilesSqliteQueryPostBody<'a> {
    #[serde(flatten)]
    inner: &'a super::servers_server_files_sqlite_query::post::RequestBody,
    ignored: &'a Vec<compact_str::CompactString>,
}

#[derive(Serialize)]
struct ServersServerFilesStatPostBody<'a> {
    #[serde(flatten)]
    inner: &'a super::servers_server_files_stat::post::RequestBody,
    ignored: &'a Vec<compact_str::CompactString>,
}

#[derive(Serialize)]
struct ServersServerFilesTrashPostBody<'a> {
    #[serde(flatten)]
    inner: &'a super::servers_server_files_trash::post::RequestBody,
    ignored: &'a Vec<compact_str::CompactString>,
    wildcards: &'a bool,
}

#[derive(Serialize)]
struct ServersServerFilesTrashPurgePostBody<'a> {
    #[serde(flatten)]
    inner: &'a super::servers_server_files_trash_purge::post::RequestBody,
    ignored: &'a Vec<compact_str::CompactString>,
}

#[derive(Serialize)]
struct ServersServerFilesTrashRestorePostBody<'a> {
    #[serde(flatten)]
    inner: &'a super::servers_server_files_trash_restore::post::RequestBody,
    ignored: &'a Vec<compact_str::CompactString>,
}

#[derive(Serialize)]
struct ServersServerFilesTrashEntryRestorePostBody<'a> {
    #[serde(flatten)]
    inner: &'a super::servers_server_files_trash_entry_restore::post::RequestBody,
    ignored: &'a Vec<compact_str::CompactString>,
}

#[derive(Serialize)]
struct ServersServerFilesTrashEntryReturnPostBody<'a> {
    #[serde(flatten)]
    inner: &'a super::servers_server_files_trash_entry_return::post::RequestBody,
    ignored: &'a Vec<compact_str::CompactString>,
}

#[derive(Serialize)]
struct ServersServerReinstallPostBody<'a> {
    #[serde(flatten)]
    inner: &'a super::servers_server_reinstall::post::RequestBody,
    start_on_completion: &'a bool,
}
