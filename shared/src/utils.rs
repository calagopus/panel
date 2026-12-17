use colored::Colorize;
use compact_str::ToCompactString;
use garde::Validate;

pub fn handle_startup_error<T>(err: anyhow::Error) -> T {
    eprintln!("{}: {err:#?}", "an error occurred during startup".red());
    std::process::exit(1);
}

#[inline]
pub fn slice_up_to(s: &str, max_len: usize) -> &str {
    if max_len >= s.len() || s.is_empty() {
        return s;
    }

    let mut idx = max_len;
    while !s.is_char_boundary(idx) {
        idx -= 1;
    }

    &s[..idx]
}

#[inline]
pub fn truncate_up_to(mut s: String, max_len: usize) -> String {
    if max_len >= s.len() || s.is_empty() {
        return s;
    }

    let mut idx = max_len;
    while !s.is_char_boundary(idx) {
        idx -= 1;
    }

    s.truncate(idx);
    s
}

const SENSITIVE_QUERY_KEY_PARTS: [&str; 6] = [
    "token",
    "secret",
    "password",
    "key",
    "signature",
    "credential",
];
const SENSITIVE_QUERY_KEYS: [&str; 2] = ["code", "data"];

fn contains_ignore_ascii_case(haystack: &str, needle: &str) -> bool {
    haystack
        .as_bytes()
        .windows(needle.len())
        .any(|window| window.eq_ignore_ascii_case(needle.as_bytes()))
}

fn is_sensitive_query_key(key: &str) -> bool {
    SENSITIVE_QUERY_KEYS
        .iter()
        .any(|sensitive| key.eq_ignore_ascii_case(sensitive))
        || SENSITIVE_QUERY_KEY_PARTS
            .iter()
            .any(|part| contains_ignore_ascii_case(key, part))
}

pub fn redact_query(query: &str) -> std::borrow::Cow<'_, str> {
    fn is_sensitive_pair(pair: &str) -> bool {
        pair.split_once('=')
            .is_some_and(|(key, _)| is_sensitive_query_key(key))
    }

    if !query.split('&').any(is_sensitive_pair) {
        return std::borrow::Cow::Borrowed(query);
    }

    let mut redacted = String::with_capacity(query.len());
    for (index, pair) in query.split('&').enumerate() {
        if index > 0 {
            redacted.push('&');
        }

        match pair.split_once('=') {
            Some((key, _)) if is_sensitive_query_key(key) => {
                redacted.push_str(key);
                redacted.push_str("=<redacted>");
            }
            _ => redacted.push_str(pair),
        }
    }

    std::borrow::Cow::Owned(redacted)
}

pub fn redact_url(url: &str) -> std::borrow::Cow<'_, str> {
    let Some((base, query)) = url.split_once('?') else {
        return std::borrow::Cow::Borrowed(url);
    };

    match redact_query(query) {
        std::borrow::Cow::Borrowed(_) => std::borrow::Cow::Borrowed(url),
        std::borrow::Cow::Owned(redacted) => std::borrow::Cow::Owned(format!("{base}?{redacted}")),
    }
}

pub fn validate_language(
    language: &compact_str::CompactString,
    _context: &(),
) -> Result<(), garde::Error> {
    if !crate::FRONTEND_LANGUAGES.contains(language) {
        return Err(garde::Error::new(compact_str::format_compact!(
            "invalid language: {language}"
        )));
    }

    Ok(())
}

pub fn validate_host(host: &compact_str::CompactString, _context: &()) -> Result<(), garde::Error> {
    if host.parse::<std::net::IpAddr>().is_ok() {
        return Ok(());
    }

    let is_valid_hostname = host.len() <= 253
        && host.split('.').all(|label| {
            !label.is_empty()
                && label.len() <= 63
                && !label.starts_with('-')
                && !label.ends_with('-')
                && label.chars().all(|c| c.is_ascii_alphanumeric() || c == '-')
        });

    if !is_valid_hostname {
        return Err(garde::Error::new("must be a valid IP address or hostname"));
    }

    Ok(())
}

pub const INTERNAL_EMAIL_DOMAIN: &str = "oauth.c7s.rs";

/// Placeholder address for accounts without a usable email, nobody receives mail for it.
pub fn generate_internal_email() -> String {
    use rand::distr::SampleString;

    format!(
        "{}@{INTERNAL_EMAIL_DOMAIN}",
        rand::distr::Alphanumeric.sample_string(&mut rand::rng(), 10)
    )
}

/// Whether the address is on `c7s.rs` or any subdomain of it, which is reserved for placeholders.
pub fn is_internal_email(email: &str) -> bool {
    let Some((_, domain)) = email.rsplit_once('@') else {
        return false;
    };
    let domain = domain.trim().trim_end_matches('.').to_ascii_lowercase();

    domain == "c7s.rs" || domain.ends_with(".c7s.rs")
}

pub fn validate_not_internal_email(email: &str, _context: &()) -> Result<(), garde::Error> {
    if is_internal_email(email) {
        return Err(garde::Error::new("must not be a reserved email address"));
    }

    Ok(())
}

pub fn validate_http_url(url: &reqwest::Url, _context: &()) -> Result<(), garde::Error> {
    if !matches!(url.scheme(), "http" | "https") {
        return Err(garde::Error::new("must be a http or https url"));
    }

    Ok(())
}

pub fn validate_json_path(path: &str, _context: &()) -> Result<(), garde::Error> {
    if let Err(err) = serde_json_path::JsonPath::parse(path) {
        return Err(garde::Error::new(compact_str::format_compact!(
            "must be a valid json path: {err}"
        )));
    }

    Ok(())
}

pub fn validate_avatar_url_template(template: &str, _context: &()) -> Result<(), garde::Error> {
    let mut rest = template;

    while let Some(start) = rest.find('{') {
        let Some(end) = rest[start..].find('}').map(|end| start + end) else {
            return Err(garde::Error::new("has an unterminated { placeholder"));
        };

        validate_json_path(&rest[start + 1..end], &())?;

        rest = &rest[end + 1..];
    }

    Ok(())
}

pub fn validate_ignored_files(
    patterns: &[compact_str::CompactString],
    _context: &(),
) -> Result<(), garde::Error> {
    let mut builder = crate::ignore_list::IgnoreList::builder();

    for pattern in patterns {
        if let Err(err) = builder.try_push_line(pattern) {
            return Err(garde::Error::new(compact_str::format_compact!(
                "{pattern} is not a valid pattern: {err}"
            )));
        }
    }

    if let Err(err) = builder.build() {
        return Err(garde::Error::new(compact_str::format_compact!(
            "patterns cannot be compiled: {err}"
        )));
    }

    Ok(())
}

pub fn validate_time_in_future(
    time: &chrono::DateTime<chrono::Utc>,
    _context: &(),
) -> Result<(), garde::Error> {
    let now = chrono::Utc::now();
    if *time <= now {
        return Err(garde::Error::new("time must be in the future"));
    }

    Ok(())
}

#[inline]
pub fn validate_data<T: Validate<Context: Default>>(data: &T) -> Result<(), Vec<String>> {
    if let Err(err) = data.validate() {
        let error_messages = flatten_validation_errors(&err);

        return Err(error_messages);
    }

    Ok(())
}

pub fn flatten_validation_errors(errors: &garde::Report) -> Vec<String> {
    let mut messages = Vec::new();

    for (path, error) in errors.iter() {
        let full_name = path.to_compact_string();

        messages.push(format!("{full_name}: {}", error.message()));
    }

    messages
}

pub fn axum_to_tungstenite(
    msg: axum::extract::ws::Message,
) -> tokio_tungstenite::tungstenite::Message {
    use axum::extract::ws::Message;
    use tokio_tungstenite::tungstenite::{
        Message as Tung, Utf8Bytes as TungUtf8Bytes, protocol::CloseFrame as TungClose,
    };

    match msg {
        // SAFETY: axum's Utf8Bytes is guaranteed to hold valid UTF-8.
        Message::Text(text) => Tung::Text(unsafe {
            TungUtf8Bytes::from_bytes_unchecked(axum::body::Bytes::from(text))
        }),
        Message::Binary(data) => Tung::Binary(data),
        Message::Ping(data) => Tung::Ping(data),
        Message::Pong(data) => Tung::Pong(data),
        Message::Close(frame) => Tung::Close(frame.map(|f| TungClose {
            code: f.code.into(),
            reason: f.reason.as_str().into(),
        })),
    }
}

pub fn tungstenite_to_axum(
    msg: tokio_tungstenite::tungstenite::Message,
) -> Option<axum::extract::ws::Message> {
    use axum::extract::ws::{CloseFrame, Message};
    use tokio_tungstenite::tungstenite::Message as Tung;

    Some(match msg {
        Tung::Text(text) => Message::Text(axum::body::Bytes::from(text).try_into().ok()?),
        Tung::Binary(data) => Message::Binary(data),
        Tung::Ping(data) => Message::Ping(data),
        Tung::Pong(data) => Message::Pong(data),
        Tung::Close(frame) => Message::Close(frame.map(|f| CloseFrame {
            code: f.code.into(),
            reason: f.reason.as_str().into(),
        })),
        Tung::Frame(_) => return None,
    })
}

pub fn push_scope_or_star<'a>(
    permissions: &mut Vec<&'a str>,
    scope: Option<&'a [compact_str::CompactString]>,
) {
    match scope {
        Some(scope) => permissions.extend(scope.iter().map(compact_str::CompactString::as_str)),
        None => permissions.push("*"),
    }
}

pub fn is_single_component_file_name(name: &str) -> bool {
    if name
        .chars()
        .any(|c| matches!(c, '\\' | '%' | '?' | '#') || c.is_control())
    {
        return false;
    }

    let mut components = std::path::Path::new(name).components();

    match (components.next(), components.next()) {
        (Some(std::path::Component::Normal(component)), None) => component.to_str() == Some(name),
        _ => false,
    }
}

const MAX_DOWNLOAD_FILE_NAME_LEN: usize = 200;

pub fn download_file_name(custom: Option<&str>, fallback: &str, extension: &str) -> String {
    let stem = custom
        .map(|custom| {
            let sanitized: String = custom
                .chars()
                .map(|c| {
                    if matches!(c, '/' | '\\') || c.is_control() {
                        '_'
                    } else {
                        c
                    }
                })
                .collect();

            let mut stem = sanitized.trim();
            if !extension.is_empty()
                && let Some(split) = stem.len().checked_sub(extension.len() + 1)
                && let Some((head, suffix)) = stem.split_at_checked(split)
                && suffix
                    .strip_prefix('.')
                    .is_some_and(|suffix| suffix.eq_ignore_ascii_case(extension))
            {
                stem = head;
            }

            slice_up_to(stem, MAX_DOWNLOAD_FILE_NAME_LEN)
                .trim_end_matches(['.', ' '])
                .trim()
                .to_string()
        })
        .filter(|stem| !stem.is_empty())
        .unwrap_or_else(|| fallback.to_string());

    if extension.is_empty() {
        stem
    } else {
        format!("{stem}.{extension}")
    }
}

pub fn encode_content_disposition(file_name: &str) -> String {
    let fallback: String = file_name
        .chars()
        .map(|c| {
            if !c.is_ascii() || c.is_ascii_control() || matches!(c, '"' | '\\') {
                '_'
            } else {
                c
            }
        })
        .collect();

    format!(
        "attachment; filename=\"{fallback}\"; filename*=UTF-8''{}",
        urlencoding::encode(file_name)
    )
}

/// serde-saphyr expands every alias into a full copy of its anchor, so a few hundred KB of
/// aliases can materialize into many GB; YAML parsed by the panel never needs them.
pub fn yaml_deserialize_options() -> serde_saphyr::Options {
    serde_saphyr::options! {
        alias_limits: serde_saphyr::alias_limits! {
            max_alias_expansions_per_anchor: 0,
        },
    }
}

#[cfg(target_os = "linux")]
pub fn process_memory_usage() -> Option<u64> {
    let status = std::fs::read_to_string("/proc/self/status").ok()?;

    status
        .lines()
        .find_map(|line| line.strip_prefix("RssAnon:"))
        .and_then(|value| {
            value
                .trim()
                .trim_end_matches("kB")
                .trim()
                .parse::<u64>()
                .ok()
        })
        .map(|kib| kib * 1024)
}

#[cfg(not(target_os = "linux"))]
pub fn process_memory_usage() -> Option<u64> {
    None
}

#[cfg(test)]
mod tests {
    use super::*;

    // download_file_name

    #[test]
    fn download_file_name_none_uses_unsanitized_fallback() {
        assert_eq!(
            download_file_name(None, "backup-1234", "tar.gz"),
            "backup-1234.tar.gz"
        );
        assert_eq!(download_file_name(None, "a/b", "zip"), "a/b.zip");
    }

    #[test]
    fn download_file_name_sanitizes_separators_and_controls() {
        assert_eq!(
            download_file_name(Some("  a/b\\c\nd\u{7}e  "), "fb", "zip"),
            "a_b_c_d_e.zip"
        );
    }

    #[test]
    fn download_file_name_strips_existing_extension_once_case_insensitively() {
        assert_eq!(
            download_file_name(Some("World.TAR.GZ"), "fb", "tar.gz"),
            "World.tar.gz"
        );
        assert_eq!(
            download_file_name(Some("x.zip.zip"), "fb", "zip"),
            "x.zip.zip"
        );
        assert_eq!(download_file_name(Some("xzip"), "fb", "zip"), "xzip.zip");
    }

    #[test]
    fn download_file_name_empty_extension_has_no_dot() {
        assert_eq!(download_file_name(Some("name"), "fb", ""), "name");
        assert_eq!(download_file_name(Some("file.txt"), "fb", ""), "file.txt");
        assert_eq!(download_file_name(None, "fb", ""), "fb");
    }

    #[test]
    fn download_file_name_empty_stem_uses_fallback() {
        for custom in ["", "   ", ".", ". . ", ".zip", " .ZIP "] {
            assert_eq!(
                download_file_name(Some(custom), "fb", "zip"),
                "fb.zip",
                "{custom:?}"
            );
        }
    }

    #[test]
    fn download_file_name_caps_stem_on_char_boundary() {
        assert_eq!(
            download_file_name(Some(&"é".repeat(150)), "fb", "zip"),
            format!("{}.zip", "é".repeat(100))
        );
        // byte 200 falls inside a two-byte char
        assert_eq!(
            download_file_name(Some(&format!("a{}", "é".repeat(150))), "fb", "zip"),
            format!("a{}.zip", "é".repeat(99))
        );
        assert_eq!(
            download_file_name(Some(&format!("{}.zip", "a".repeat(250))), "fb", "zip"),
            format!("{}.zip", "a".repeat(200))
        );
    }

    #[test]
    fn download_file_name_trims_trailing_dots_left_by_the_cap() {
        assert_eq!(
            download_file_name(Some(&format!("{}. bbb", "a".repeat(198))), "fb", "zip"),
            format!("{}.zip", "a".repeat(198))
        );
    }

    // encode_content_disposition

    #[test]
    fn content_disposition_plain_ascii() {
        assert_eq!(
            encode_content_disposition("report.pdf"),
            "attachment; filename=\"report.pdf\"; filename*=UTF-8''report.pdf"
        );
    }

    #[test]
    fn content_disposition_escapes_fallback_and_encodes_star() {
        assert_eq!(
            encode_content_disposition("a\"b\\c\u{1}d é"),
            "attachment; filename=\"a_b_c_d _\"; filename*=UTF-8''a%22b%5Cc%01d%20%C3%A9"
        );
    }

    #[test]
    fn content_disposition_is_always_a_valid_header_value() {
        for name in [
            "a\r\nb",
            "\0",
            "\u{7f}",
            "😀",
            "日本語.zip",
            "\"\\",
            "a;b'c%d",
            "",
        ] {
            let value = encode_content_disposition(name);
            assert!(
                axum::http::HeaderValue::from_str(&value).is_ok(),
                "{name:?} -> {value:?}"
            );
        }
    }

    // is_single_component_file_name

    #[test]
    fn single_component_accepts_plain_file_names() {
        assert!(is_single_component_file_name("wings.log"));
        assert!(is_single_component_file_name("wings.log.gz"));
        assert!(is_single_component_file_name(".env"));
        assert!(is_single_component_file_name("..hidden"));
    }

    #[test]
    fn single_component_rejects_the_wings_endpoint_traversals() {
        assert!(!is_single_component_file_name("../config"));
        assert!(!is_single_component_file_name(
            "../../servers/uuid/files/contents"
        ));
        assert!(!is_single_component_file_name("/api/system/config"));
        assert!(!is_single_component_file_name("wings.log/../../config"));
        assert!(!is_single_component_file_name("a/b"));
        assert!(!is_single_component_file_name("wings.log/"));
    }

    #[test]
    fn single_component_rejects_url_significant_characters() {
        assert!(!is_single_component_file_name("..\\config"));
        assert!(!is_single_component_file_name("a\\b"));
        assert!(!is_single_component_file_name("%2e%2e"));
        assert!(!is_single_component_file_name("..%5Cconfig"));
        assert!(!is_single_component_file_name("a?b"));
        assert!(!is_single_component_file_name("a#b"));
        assert!(!is_single_component_file_name("a\0b"));
        assert!(!is_single_component_file_name("a\nb"));
        assert!(is_single_component_file_name("wings.2026-11-10.log"));
    }

    #[test]
    fn single_component_rejects_empty_and_dot_names() {
        assert!(!is_single_component_file_name(""));
        assert!(!is_single_component_file_name("."));
        assert!(!is_single_component_file_name(".."));
        assert!(!is_single_component_file_name("./x"));
    }

    // redact_query

    #[test]
    fn redact_query_leaves_harmless_queries_borrowed() {
        let query = "directory=%2F&ignored=&per_page=100&page=1";

        assert!(matches!(redact_query(query), std::borrow::Cow::Borrowed(_)));
        assert_eq!(redact_query(query), query);
        assert_eq!(redact_query(""), "");
    }

    #[test]
    fn redact_query_redacts_the_download_and_upload_tokens() {
        assert_eq!(
            redact_query(
                "token=eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9.eyJzY29wZSI6ImJhY2t1cC1kb3dubG9hZCJ9.sig"
            ),
            "token=<redacted>"
        );
        assert_eq!(
            redact_query("token=eyJ0eXAi.eyJzY29wZSJ9.sig&archive_format=tar_gz"),
            "token=<redacted>&archive_format=tar_gz"
        );
    }

    #[test]
    fn redact_query_redacts_the_password_reset_and_oauth_parameters() {
        assert_eq!(
            redact_query("token=6RnJvbTNoZVNoYWRvd3NPZlRoZURlZXBXZUNhbGxUb1RoZWU"),
            "token=<redacted>"
        );
        assert_eq!(
            redact_query("code=abc123&state=xyz"),
            "code=<redacted>&state=xyz"
        );
        assert_eq!(redact_query("data=eyJ1c2VyIjp7fX0="), "data=<redacted>");
    }

    #[test]
    fn redact_query_matches_keys_case_insensitively_and_by_substring() {
        assert_eq!(redact_query("Token=abc"), "Token=<redacted>");
        assert_eq!(redact_query("access_token=abc"), "access_token=<redacted>");
        assert_eq!(redact_query("api_key=abc"), "api_key=<redacted>");
        assert_eq!(
            redact_query("X-Amz-Signature=abc&X-Amz-Credential=def&X-Amz-Date=20260825T000000Z"),
            "X-Amz-Signature=<redacted>&X-Amz-Credential=<redacted>&X-Amz-Date=20260825T000000Z"
        );
    }

    #[test]
    fn redact_query_keeps_valueless_and_malformed_pairs_intact() {
        assert_eq!(redact_query("token"), "token");
        assert_eq!(redact_query("token="), "token=<redacted>");
        assert_eq!(redact_query("&&"), "&&");
        assert_eq!(redact_query("token=a=b&x=1"), "token=<redacted>&x=1");
    }
}
