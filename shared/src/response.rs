use crate::{ApiError, database::DatabaseError};
use axum::response::IntoResponse;
use headers_accept::Accept;
use mediatype::{MediaType, names};
use std::{
    borrow::Cow,
    fmt::{Debug, Display},
    str::FromStr,
};

pub type ApiResponseResult = Result<ApiResponse, ApiResponse>;

tokio::task_local! {
    pub static ACCEPT_HEADER: Option<Accept>;
    pub static APP_DEBUG: bool;
}

pub fn accept_from_headers(headers: &axum::http::HeaderMap) -> Option<Accept> {
    let header_value = headers.get(axum::http::header::ACCEPT)?;
    let header_str = header_value.to_str().ok()?;

    Accept::from_str(header_str).ok()
}

#[derive(Debug)]
pub struct ApiResponse {
    pub body: axum::body::Body,
    pub status: axum::http::StatusCode,
    pub headers: axum::http::HeaderMap,
}

impl ApiResponse {
    #[inline]
    pub fn new(body: axum::body::Body) -> Self {
        Self {
            body,
            status: axum::http::StatusCode::OK,
            headers: axum::http::HeaderMap::new(),
        }
    }

    #[inline]
    pub fn new_response(response: impl IntoResponse) -> Self {
        let (parts, body) = response.into_response().into_parts();

        Self {
            body,
            status: parts.status,
            headers: parts.headers,
        }
    }

    #[inline]
    pub fn new_stream(stream: impl tokio::io::AsyncRead + Send + 'static) -> Self {
        Self {
            body: axum::body::Body::from_stream(tokio_util::io::ReaderStream::with_capacity(
                stream,
                crate::BUFFER_SIZE,
            )),
            status: axum::http::StatusCode::OK,
            headers: axum::http::HeaderMap::new(),
        }
    }

    /// Create a new API response with content negotiation based on the `Accept` header.
    #[inline]
    pub fn new_serialized(body: impl serde::Serialize) -> Self {
        Self::new_serialized_with_capacity(body, 128)
    }

    /// The same as [`ApiResponse::new_serialized`], preallocating `capacity` bytes for the
    /// serialized JSON body.
    pub fn new_serialized_with_capacity(body: impl serde::Serialize, capacity: usize) -> Self {
        const APPLICATION_JSON: MediaType = MediaType::new(names::APPLICATION, names::JSON);
        const APPLICATION_MSGPACK: MediaType = MediaType::new(names::APPLICATION, names::MSGPACK);
        const TEXT_XML: MediaType = MediaType::new(names::TEXT, names::XML);
        const AVAILABLE_SERIALIZERS: &[MediaType] =
            &[APPLICATION_JSON, APPLICATION_MSGPACK, TEXT_XML];

        let negotiated = ACCEPT_HEADER
            .try_with(|accept| {
                accept
                    .as_ref()
                    .and_then(|accept| accept.negotiate(AVAILABLE_SERIALIZERS))
            })
            .ok()
            .flatten()
            .cloned()
            .unwrap_or(APPLICATION_JSON);

        let (content_type, body) = match negotiated {
            m if m == APPLICATION_MSGPACK => {
                let mut bytes = Vec::new();
                let mut se = rmp_serde::Serializer::new(&mut bytes)
                    .with_struct_map()
                    .with_human_readable();
                if let Err(err) = body.serialize(&mut se) {
                    tracing::error!(
                        "failed to serialize response body to MessagePack: {:?}",
                        err
                    );

                    (
                        axum::http::HeaderValue::from_static("application/json"),
                        axum::body::Body::from("{}"),
                    )
                } else {
                    (
                        axum::http::HeaderValue::from_static("application/msgpack"),
                        axum::body::Body::from(bytes),
                    )
                }
            }
            m if m == TEXT_XML => {
                let string = quick_xml::se::to_string(&body).unwrap_or_else(|err| {
                    tracing::error!("failed to serialize response body to XML: {:?}", err);
                    "<error>serialization failed</error>".to_string()
                });

                (
                    axum::http::HeaderValue::from_static("text/xml"),
                    axum::body::Body::from(string),
                )
            }
            _ => {
                let mut bytes = Vec::with_capacity(capacity);
                if let Err(err) = serde_json::to_writer(&mut bytes, &body) {
                    tracing::error!("failed to serialize response body to JSON: {:?}", err);
                    bytes = b"{}".to_vec();
                }

                (
                    axum::http::HeaderValue::from_static("application/json"),
                    axum::body::Body::from(bytes),
                )
            }
        };

        Self {
            body,
            status: axum::http::StatusCode::OK,
            headers: axum::http::HeaderMap::from_iter([
                (axum::http::header::CONTENT_TYPE, content_type),
                (
                    axum::http::header::VARY,
                    axum::http::HeaderValue::from_static("Accept"),
                ),
            ]),
        }
    }

    #[inline]
    pub fn error(err: impl AsRef<str>) -> Self {
        Self::new_serialized(ApiError::new_value(&[err.as_ref()]))
            .with_status(axum::http::StatusCode::BAD_REQUEST)
    }

    #[inline]
    pub fn errors(errors: Vec<String>) -> Self {
        Self::new_serialized(ApiError::new_strings_value(errors))
            .with_status(axum::http::StatusCode::BAD_REQUEST)
    }

    #[inline]
    pub fn with_status(mut self, status: axum::http::StatusCode) -> Self {
        self.status = status;
        self
    }

    #[inline]
    pub fn with_header(mut self, key: &'static str, value: impl AsRef<str>) -> Self {
        if let Ok(header_value) = axum::http::HeaderValue::from_str(value.as_ref()) {
            self.headers.insert(key, header_value);
        }

        self
    }

    #[inline]
    pub fn with_cookie(mut self, cookie: axum_extra::extract::cookie::Cookie<'_>) -> Self {
        if let Ok(header_value) = axum::http::HeaderValue::from_str(&cookie.to_string()) {
            self.headers
                .append(axum::http::header::SET_COOKIE, header_value);
        }

        self
    }

    #[inline]
    pub fn with_optional_header(
        mut self,
        key: &'static str,
        value: Option<impl AsRef<str>>,
    ) -> Self {
        let value = match value {
            Some(value) => value,
            None => return self,
        };

        if let Ok(header_value) = axum::http::HeaderValue::from_str(value.as_ref()) {
            self.headers.insert(key, header_value);
        }

        self
    }

    #[inline]
    pub fn with_headers(mut self, headers: &axum::http::HeaderMap) -> Self {
        for (key, value) in headers.iter() {
            self.headers.insert(key, value.clone());
        }

        self
    }

    #[inline]
    pub fn ok(self) -> ApiResponseResult {
        Ok(self)
    }
}

impl<T: Into<anyhow::Error>> From<T> for ApiResponse {
    fn from(err: T) -> Self {
        let err: anyhow::Error = err.into();

        if let Some((errors, status)) = extract_readable_error(&err) {
            return ApiResponse::errors(errors).with_status(status);
        }

        tracing::error!("a request error occurred: {:?}", err);
        sentry_anyhow::capture_anyhow(&err);

        let debug = APP_DEBUG.try_get().unwrap_or_default();

        ApiResponse::error(if debug {
            Cow::Owned(err.to_string())
        } else {
            "internal server error".into()
        })
        .with_status(axum::http::StatusCode::INTERNAL_SERVER_ERROR)
    }
}

impl IntoResponse for ApiResponse {
    #[inline]
    fn into_response(self) -> axum::response::Response {
        let mut response = axum::response::Response::new(self.body);
        *response.status_mut() = self.status;
        *response.headers_mut() = self.headers;

        response
    }
}

pub fn extract_readable_error(
    err: &anyhow::Error,
) -> Option<(Vec<String>, axum::http::StatusCode)> {
    if let Some(error) = err.downcast_ref::<DisplayError>() {
        return Some((vec![error.message.to_string()], error.status));
    } else if let Some(DatabaseError::Validation(error)) = err.downcast_ref::<DatabaseError>() {
        return Some((
            crate::utils::flatten_validation_errors(error),
            axum::http::StatusCode::BAD_REQUEST,
        ));
    } else if let Some(DatabaseError::InvalidRelation(error)) = err.downcast_ref::<DatabaseError>()
    {
        return Some((vec![error.to_string()], axum::http::StatusCode::BAD_REQUEST));
    } else if let Some(DatabaseError::Any(error)) = err.downcast_ref::<DatabaseError>() {
        return extract_readable_error(error);
    } else if let Some(error) = err.downcast_ref::<crate::cache::SharedComputeError>() {
        return extract_readable_error(&error.0);
    }

    None
}

pub fn extract_readable_message(err: &anyhow::Error) -> Option<(String, axum::http::StatusCode)> {
    extract_readable_error(err).map(|(errors, status)| (errors.join(", "), status))
}

#[derive(Debug)]
pub struct DisplayError<'a> {
    status: axum::http::StatusCode,
    message: Cow<'a, str>,
}

impl<'a> DisplayError<'a> {
    pub fn new(message: impl Into<Cow<'a, str>>) -> Self {
        Self {
            status: axum::http::StatusCode::BAD_REQUEST,
            message: message.into(),
        }
    }

    pub fn with_status(mut self, status: axum::http::StatusCode) -> Self {
        self.status = status;

        self
    }
}

impl<'a> Display for DisplayError<'a> {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.debug_struct("DisplayError")
            .field("status", &self.status)
            .field("message", &self.message)
            .finish()
    }
}

impl<'a> std::error::Error for DisplayError<'a> {}

#[cfg(test)]
mod tests {
    use super::*;
    use axum::http::{HeaderMap, HeaderValue, header};
    use serde::{Deserialize, Serialize};

    #[derive(Debug, PartialEq, Serialize, Deserialize)]
    struct Payload {
        name: String,
        count: u32,
    }

    fn payload() -> Payload {
        Payload {
            name: "node".to_string(),
            count: 3,
        }
    }

    fn negotiate(accept: Option<&'static str>) -> ApiResponse {
        let mut headers = HeaderMap::new();
        if let Some(accept) = accept {
            headers.insert(header::ACCEPT, HeaderValue::from_static(accept));
        }

        ACCEPT_HEADER.sync_scope(accept_from_headers(&headers), || {
            ApiResponse::new_serialized(payload())
        })
    }

    fn content_type(response: &ApiResponse) -> &str {
        response.headers[header::CONTENT_TYPE].to_str().unwrap()
    }

    // new_serialized
    #[tokio::test]
    async fn new_serialized_encodes_msgpack_when_the_client_accepts_msgpack() {
        let response = negotiate(Some("application/msgpack"));

        assert_eq!(content_type(&response), "application/msgpack");
        let body = axum::body::to_bytes(response.body, usize::MAX)
            .await
            .unwrap();
        assert_eq!(rmp_serde::from_slice::<Payload>(&body).unwrap(), payload());
    }

    #[test]
    fn new_serialized_encodes_xml_when_the_client_accepts_text_xml() {
        assert_eq!(content_type(&negotiate(Some("text/xml"))), "text/xml");
    }

    #[test]
    fn new_serialized_falls_back_to_json_without_a_task_local_or_a_usable_accept() {
        assert_eq!(
            content_type(&ApiResponse::new_serialized(payload())),
            "application/json"
        );

        for accept in [
            None,
            Some("*/*"),
            Some("text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8"),
            Some("application/json, text/plain, */*"),
            Some("image/png"),
        ] {
            assert_eq!(
                content_type(&negotiate(accept)),
                "application/json",
                "accept: {accept:?}"
            );
        }
    }

    #[test]
    fn new_serialized_picks_the_offered_type_with_the_highest_q_value() {
        assert_eq!(
            content_type(&negotiate(Some("text/xml;q=0.5, application/msgpack"))),
            "application/msgpack"
        );
        assert_eq!(
            content_type(&negotiate(Some(
                "application/msgpack;q=0.1, text/xml;q=0.9"
            ))),
            "text/xml"
        );
    }

    #[test]
    fn new_serialized_always_sets_vary_accept() {
        assert_eq!(
            ApiResponse::new_serialized(payload()).headers[header::VARY],
            "Accept"
        );

        for accept in [None, Some("application/msgpack"), Some("text/xml")] {
            assert_eq!(
                negotiate(accept).headers[header::VARY],
                "Accept",
                "accept: {accept:?}"
            );
        }
    }
}
