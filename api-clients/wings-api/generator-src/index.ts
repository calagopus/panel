import fs from "fs"
import http from "http"
import { oas31 } from "openapi3-ts"
import generateSchemaObject, { setSerdeDefaultProperties } from "@/generate-schema-object"
import { pascalCase, snakeCase } from "change-case"
import { convertType } from "@/generate-schema-property"

function rustIdent(name: string): string {
    return ['type', 'override', 'match', 'move', 'ref', 'virtual', 'self', 'use', 'mod'].includes(name) ? `r#${name}` : name
}

/**
 * Resolves the Rust type of an `extra` compat property. Inline object schemas get their own
 * module-level struct (`Extra<Property>`), since they no longer have a `RequestBody` to nest in.
 */
function extraPropertyType(output: fs.WriteStream, modPath: string, name: string, property: oas31.SchemaObject | oas31.ReferenceObject): { local: string, qualified: string } {
    let schema = property as oas31.SchemaObject
    let nullable = false

    if (!schema.type && schema.oneOf) {
        nullable = schema.oneOf.some((t) => (t as oas31.SchemaObject).type === 'null')
        schema = schema.oneOf.find((t) => (t as oas31.SchemaObject).type !== 'null') as oas31.SchemaObject
    }

    if (schema.$ref || schema.type !== 'object') {
        const type = convertType(property)
        return { local: type, qualified: type }
    }

    const structName = `Extra${pascalCase(name)}`
    output.write('\n')
    generateSchemaObject(output, 8, null, structName, schema)

    return {
        local: nullable ? `Option<${structName}>` : structName,
        qualified: nullable ? `Option<${modPath}::${structName}>` : `${modPath}::${structName}`,
    }
}

const handImplementedMethods = new Set([
    'get /api/tundra',
    'get /api/tundra/metrics',
    'post /api/tundra/rotate',
    'post /api/tundra/sync',
])

/** Responses whose schema tracks wings' internals too closely to pin, consumers deserialize what they need. */
const untypedResponses = new Set([
    'get /api/system/config',
])

const compatBodyProperties: Record<string, Record<string, 'client' | 'extra'>> = {
    'post /api/backups/{backup}/export': { ignored: 'client' },
    'post /api/servers/{server}/files/chmod': { ignored: 'client' },
    'post /api/servers/{server}/files/compress': { ignored: 'client', wildcards: 'extra' },
    'post /api/servers/{server}/files/copy': { ignored: 'client' },
    'post /api/servers/{server}/files/copy-many': { ignored: 'client' },
    'post /api/servers/{server}/files/copy-remote': { ignored: 'client', destination_ignored: 'client', overwrite: 'extra' },
    'post /api/servers/{server}/files/create-directory': { ignored: 'client' },
    'post /api/servers/{server}/files/create-symlink': { ignored: 'client' },
    'post /api/servers/{server}/files/decompress': { ignored: 'client' },
    'post /api/servers/{server}/files/delete': { ignored: 'client', wildcards: 'extra' },
    'post /api/servers/{server}/files/ignore-matches': { ignored: 'client' },
    'post /api/servers/{server}/files/patch': { ignored: 'client' },
    'post /api/servers/{server}/files/pull': { ignored: 'client' },
    'put /api/servers/{server}/files/rename': { ignored: 'client', create_directories: 'extra' },
    'post /api/servers/{server}/files/search': { match_context: 'extra' },
    'post /api/servers/{server}/files/sqlite-query': { ignored: 'client' },
    'post /api/servers/{server}/files/stat': { ignored: 'client' },
    'post /api/servers/{server}/files/trash': { ignored: 'client', wildcards: 'extra' },
    'post /api/servers/{server}/files/trash/restore': { ignored: 'client' },
    'post /api/servers/{server}/files/trash/purge': { ignored: 'client' },
    'post /api/servers/{server}/files/trash/{entry}/restore': { ignored: 'client' },
    'post /api/servers/{server}/files/trash/{entry}/return': { ignored: 'client' },
    'post /api/servers/{server}/backup': { forced_ignore: 'extra' },
    'post /api/servers/{server}/reinstall': { start_on_completion: 'extra' },
}

/** Properties wings only started sending after the schema shipped, so older nodes omit them. */
const serdeDefaultProperties: Record<string, string[]> = {
    QueryResultSet: ['truncated'],
    ResourceUsage: ['trash_bytes', 'disk'],
    SystemStatsMemory: ['available'],
    SystemStatsDisk: ['available'],
    TrashEntry: ['unknown_origin'],
}
setSerdeDefaultProperties(serdeDefaultProperties)

/** The same, for properties of a route's inline response bodies. */
const serdeDefaultResponseProperties: Record<string, string[]> = {
    'get /api/servers/{server}/files/list': ['uploads'],
    'post /api/servers/{server}/files/copy-remote': ['skipped'],
}

const openapi: oas31.OpenAPIObject = JSON.parse(fs.readFileSync('../openapi.json', 'utf-8'))

function resolveObjectSchema(schema: oas31.SchemaObject | oas31.ReferenceObject): oas31.SchemaObject | null {
    if (schema.$ref) {
        const target = openapi.components?.schemas?.[schema.$ref.split('/').at(-1)!]
        return target ? resolveObjectSchema(target) : null
    }

    const object = schema as oas31.SchemaObject
    if (object.allOf) return mergeAllOf(object)

    return object.type === 'object' && !object.additionalProperties ? object : null
}

/**
 * Turns an `allOf` of plain objects (what utoipa emits for `#[serde(flatten)]`) into one object schema.
 * Referenced models become a `#[serde(flatten)]` property named after the model, inline parts are merged.
 */
function mergeAllOf(schema: oas31.SchemaObject): oas31.SchemaObject | null {
    if (schema.allOf!.some((part) => !resolveObjectSchema(part))) return null

    const properties: Record<string, oas31.SchemaObject | oas31.ReferenceObject> = {}
    const required = new Set<string>()
    for (const part of schema.allOf!) {
        if (part.$ref) {
            const name = snakeCase(part.$ref.split('/').at(-1)!)
            properties[name] = { $ref: part.$ref, 'x-flatten': true } as oas31.ReferenceObject
            required.add(name)
        } else {
            const object = resolveObjectSchema(part)!
            Object.assign(properties, object.properties ?? {})
            object.required?.forEach((name) => required.add(name))
        }
    }

    const { allOf: _, ...rest } = schema
    return { ...rest, type: 'object', properties, required: [...required] }
}

function flattenAllOf(value: any): any {
    if (Array.isArray(value)) return value.map(flattenAllOf)
    if (!value || typeof value !== 'object') return value

    const flattened = Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, flattenAllOf(inner)]))
    return Array.isArray(flattened.allOf) ? mergeAllOf(flattened) ?? flattened : flattened
}

openapi.paths = flattenAllOf(openapi.paths)
openapi.components = flattenAllOf(openapi.components)
const output = fs.createWriteStream('../src/lib.rs', { flags: 'w' })

output.write(`//! The Calagopus Panel Wings API library.
//!
//! Used for communicating with the Wings daemon. This library contains
//! auto-generated code from the OpenAPI specification as well as
//! some utilities for working with the Wings API. In 99% of cases you will
//! want to use the [crate::client::WingsClient] struct to interact with the API.

use indexmap::IndexMap;
use serde::{Deserialize, Serialize};
use utoipa::ToSchema;

pub mod client;
mod extra;
pub mod setup;
pub mod tunnel;

use client::{AsyncRequestReader, AsyncResponseReader};
pub use extra::*;

`)

const clientOutput = fs.createWriteStream('../src/client.rs', { flags: 'w' })
const overlays: string[] = []

clientOutput.write(`// This file is auto-generated from OpenAPI spec. Do not edit manually.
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
    fn deserialize<D>(_deserializer: D) -> Result<Self, D::Error>
    where
        D: serde::Deserializer<'de>,
    {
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

`)

for (const [name, schema] of Object.entries(openapi.components?.schemas || {})) {
    if (schema.$ref || name === 'CompactString') continue

    // internally tagged enums the generator cannot represent, hand-written in extra.rs
    if (name === 'QueryValue' || name === 'ServerSelector' || name === 'BackupTestTarget' || name === 'Source' || name === 'TupleUnit') continue

    generateSchemaObject(output, 0, null, name, schema as oas31.SchemaObject)
}

for (const [path, route] of Object.entries(openapi.paths ?? {})) {
    const methods = ['get', 'delete', 'post', 'put', 'patch'] as const
    if (!path.startsWith('/api')) continue

    output.write(`pub mod ${snakeCase(path).slice(4)} {\n`)
    if (methods.every((method) => !route[method] || untypedResponses.has(`${method} ${path}`))) output.write('    #[allow(unused_imports)]\n')
    output.write('    use super::*;\n')

    for (const method of methods) {
        const data = route[method]
        if (!data) continue

        output.write(`\n    pub mod ${method} {\n`)
        if (untypedResponses.has(`${method} ${path}`)) output.write('        #[allow(unused_imports)]\n')
        output.write('        use super::*;\n\n')

        const compat = compatBodyProperties[`${method} ${path}`] ?? {}
        const compatEntries = Object.entries(compat)
        const extraProps = compatEntries.filter(([, source]) => source === 'extra').map(([name]) => name)

        if (data.requestBody) {
            const body = data.requestBody as oas31.RequestBodyObject
            const schema = Object.values(body.content)[0].schema
            if (schema?.$ref) {
                output.write(`        pub type RequestBody = ${schema.$ref.split('/').at(-1)};\n\n`)
            } else {
                if ((schema as oas31.SchemaObject).type !== 'object') {
                    const type = (schema as oas31.SchemaObject).type === 'string' ? 'AsyncRequestReader' : convertType(schema as any)
                    output.write(`        pub type RequestBody = ${type};\n\n`)
                } else {
                    generateSchemaObject(output, 8, null, `RequestBody`, schema as any, false, { skip: Object.keys(compat) })
                }
            }
        }

        for (const [code, _response] of Object.entries(data.responses ?? [])) {
            const response = _response as oas31.ResponseObject
            const schema = Object.values(response.content ?? {})[0].schema
            if (code.startsWith('2') && untypedResponses.has(`${method} ${path}`)) {
                output.write(`        pub type Response${code} = serde_json::Value;\n\n`)
            } else if (schema?.$ref) {
                output.write(`        pub type Response${code} = ${schema.$ref.split('/').at(-1)};\n\n`)
            } else {
                if ((schema as oas31.SchemaObject).type !== 'object') {
                    output.write(`        pub type Response${code} = ${convertType(schema as any)};\n\n`.replace('compact_str::CompactString', 'String').replace('String', 'AsyncResponseReader'))
                } else {
                    generateSchemaObject(output, 8, null, `Response${code}`, schema as any, false, { serdeDefault: serdeDefaultResponseProperties[`${method} ${path}`] })
                }
            }
        }

        if (Object.keys(data.responses ?? []).filter((code) => code.startsWith('2')).length > 1) {
            output.write('        #[derive(Deserialize)]\n')
            output.write('        #[serde(untagged)]\n')
            output.write('        pub enum Response {\n')

            for (const [code, _] of Object.entries(data.responses ?? [])) {
                if (!code.startsWith('2')) continue

                output.write(`            ${pascalCase(http.STATUS_CODES[parseInt(code)]!)}(Response${code}),\n`)
            }

            output.write('        }\n')
        } else {
            output.write(`        pub type Response = Response${Object.keys(data.responses ?? []).find((code) => code.startsWith('2'))};\n`)
        }

        const allParams = (data.parameters ?? []) as oas31.ParameterObject[]
        const pathParams = allParams.filter((p) => p.in === 'path')
        const queryParams = allParams.filter((p) => p.in === 'query')

        if (queryParams.length) {
            output.write('\n        #[derive(Debug, Clone, Default)]\n')
            output.write('        #[allow(clippy::manual_non_exhaustive)]\n')
            output.write('        pub struct Query {\n')
            for (const param of queryParams) {
                const inner = param.schema ? convertType(param.schema) : 'compact_str::CompactString'
                output.write(`            pub ${rustIdent(param.name)}: Option<${inner}>,\n`)
            }
            output.write('            #[doc(hidden)]\n')
            output.write('            pub __priv: (),\n')
            output.write('        }\n')
        }

        const extraTypes: Record<string, { local: string, qualified: string }> = {}
        if (extraProps.length) {
            const schema = Object.values((data.requestBody as oas31.RequestBodyObject).content)[0].schema as oas31.SchemaObject
            const modPath = `super::${snakeCase(path).slice(4)}::${method}`

            for (const name of extraProps) {
                extraTypes[name] = extraPropertyType(output, modPath, name, schema.properties![name]!)
            }

            output.write('\n        #[derive(Debug, Clone, Default)]\n')
            output.write('        #[allow(clippy::manual_non_exhaustive)]\n')
            output.write('        pub struct Extra {\n')
            for (const name of extraProps) {
                output.write(`            pub ${rustIdent(name)}: ${extraTypes[name].local},\n`)
            }
            output.write('            #[doc(hidden)]\n')
            output.write('            pub __priv: (),\n')
            output.write('        }\n')
        }

        if (!handImplementedMethods.has(`${method} ${path}`)) {
            const modName = snakeCase(path).slice(4)
            const args: string[] = []

            for (const param of pathParams) {
                const type = param.schema ? convertType(param.schema) : 'compact_str::CompactString'
                args.push(`${rustIdent(param.name)}: ${type === 'compact_str::CompactString' ? '&str' : type}`)
            }

            const streamBody = data.requestBody
                ? (Object.values((data.requestBody as oas31.RequestBodyObject).content)[0].schema as oas31.SchemaObject).type === 'string'
                : false
            const overlay = pascalCase(`${modName}_${method}_body`)

            if (compatEntries.length) {
                const schema = Object.values((data.requestBody as oas31.RequestBodyObject).content)[0].schema as oas31.SchemaObject

                overlays.push(
                    '#[derive(Serialize)]\n'
                    + `struct ${overlay}<'a> {\n`
                    + '    #[serde(flatten)]\n'
                    + `    inner: &'a super::${modName}::${method}::RequestBody,\n`
                    + compatEntries.map(([name, source]) => `    ${rustIdent(name)}: &'a ${source === 'extra' ? extraTypes[name].qualified : convertType(schema.properties![name] as any)},\n`).join('')
                    + '}\n'
                )
            }

            const body = data.requestBody
                ? streamBody
                    ? 'None::<&()>, Some(data)'
                    : compatEntries.length
                        ? `Some(&${overlay} { inner: data, ${compatEntries.map(([name, source]) => `${rustIdent(name)}: &${source === 'client' ? `self.${name}` : `extra.${rustIdent(name)}`}`).join(', ')} }), None`
                        : 'Some(data), None'
                : 'None::<&()>, None'

            if (data.requestBody) {
                args.push(`data: ${streamBody ? '' : '&'}super::${modName}::${method}::RequestBody`)
            }

            if (queryParams.length) {
                args.push(`query: &super::${modName}::${method}::Query`)
            }

            if (extraProps.length) {
                const forwarded = pathParams.map((param) => rustIdent(param.name))
                if (data.requestBody) forwarded.push('data')
                if (queryParams.length) forwarded.push('query')
                forwarded.push('&Default::default()')

                clientOutput.write(`    pub async fn ${method}_${modName}(&self${args.length ? `, ${args.join(', ')}` : ''})`)
                clientOutput.write(` -> Result<super::${modName}::${method}::Response, ApiHttpError> {\n`)
                clientOutput.write(`        self.${method}_${modName}_with(${forwarded.join(', ')}).await\n`)
                clientOutput.write('    }\n\n')

                args.push(`extra: &super::${modName}::${method}::Extra`)
            }

            clientOutput.write(`    pub async fn ${method}_${modName}${extraProps.length ? '_with' : ''}(&self${args.length ? `, ${args.join(', ')}` : ''})`)
            clientOutput.write(` -> Result<super::${modName}::${method}::Response, ApiHttpError> {\n`)

            for (const param of pathParams) {
                if (!param.schema || convertType(param.schema) === 'compact_str::CompactString') {
                    clientOutput.write(`        let ${rustIdent(param.name)} = urlencoding::encode(${rustIdent(param.name)});\n`)
                }
            }

            let endpoint: string
            if (queryParams.length) {
                clientOutput.write('        let mut query_parts: Vec<compact_str::CompactString> = Vec::new();\n')

                for (const param of queryParams) {
                    const inner = param.schema ? convertType(param.schema) : 'compact_str::CompactString'
                    const key = param.name
                    const field = rustIdent(param.name)
                    const isArray = inner.startsWith('Vec<')
                    const isString = inner === 'compact_str::CompactString'
                    const isDateTime = inner.startsWith('chrono::DateTime<')
                    const itemIsString = isArray && inner.slice(4, -1) === 'compact_str::CompactString'

                    clientOutput.write(`        if let Some(value) = ${isArray || isString ? '&' : ''}query.${field} {\n`)
                    if (isArray) {
                        clientOutput.write('            for value in value {\n')
                        if (itemIsString) {
                            clientOutput.write(`                query_parts.push(format!("${key}={}", urlencoding::encode(value)).into());\n`)
                        } else {
                            clientOutput.write(`                query_parts.push(format!("${key}={value}").into());\n`)
                        }
                        clientOutput.write('            }\n')
                    } else if (isString) {
                        clientOutput.write(`            query_parts.push(format!("${key}={}", urlencoding::encode(value)).into());\n`)
                    } else if (isDateTime) {
                        clientOutput.write(`            query_parts.push(format!("${key}={}", urlencoding::encode(&value.to_rfc3339())).into());\n`)
                    } else {
                        clientOutput.write(`            query_parts.push(format!("${key}={}", value).into());\n`)
                    }
                    clientOutput.write('        }\n')
                }

                clientOutput.write('        let query = if query_parts.is_empty() {\n')
                clientOutput.write('            String::new()\n')
                clientOutput.write('        } else {\n')
                clientOutput.write('            format!("?{}", query_parts.join("&"))\n')
                clientOutput.write('        };\n')

                endpoint = `format!("${path}{query}")`
            } else {
                endpoint = path.includes('{') ? `format!("${path}")` : `"${path}"`
            }

            clientOutput.write(`        request_impl(self, Method::${method.toUpperCase()}, ${endpoint}, ${body}).await\n`)

            clientOutput.write('    }\n\n')
        }

        output.write(`    }\n`)
    }

    output.write('}\n')
}

clientOutput.write('}\n')

for (const overlay of overlays) {
    clientOutput.write(`\n${overlay}`)
}
