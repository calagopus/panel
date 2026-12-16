use proc_macro::TokenStream;
use proc_macro2::TokenStream as TokenStream2;
use quote::{format_ident, quote};
use syn::{
    Attribute, Data, DeriveInput, Field, Fields, GenericArgument, Ident, Path, PathArguments,
    Token, Type, parse_macro_input, punctuated::Punctuated, token::Comma,
};

/// Generates the `SecretMode` plumbing for a struct or enum generic over a single mode parameter.
///
/// Every field whose type mentions the mode parameter goes through `MapSecrets`/`ResolveSecrets`,
/// every other field is moved as-is. Emits:
///
/// - `{Name}View` and `{Name}Input` aliases, the names to use in other schema-visible types.
/// - `MapSecrets` for every mode, `ViewSecrets` for the modes it exists from and `ResolveSecrets`
///   for `{Name}<Input>`, honoring `#[secrets(endpoint)]` fields (see `ResolveSecrets`). A secret
///   marked `#[secrets(keep_on_endpoint_change)]` is never sent to the endpoint, so it is kept
///   when the endpoint moves.
/// - In place of a derived `ToSchema`, one schema per API facing mode (`{Name}` for `View`,
///   `{Name}Input` for `Input`), since utoipa names every instantiation of a generic alike.
/// - `#[serde(bound = "")]`, so serde does not demand the mode markers implement its traits.
#[proc_macro_attribute]
pub fn secrets(_attr: TokenStream, item: TokenStream) -> TokenStream {
    let mut input = parse_macro_input!(item as DeriveInput);

    match expand(&mut input) {
        Ok(extra) => quote! { #input #extra }.into(),
        Err(e) => e.to_compile_error().into(),
    }
}

#[derive(Clone, Copy)]
enum ApiMode {
    View,
    Input,
}

impl ApiMode {
    fn suffix(self) -> &'static str {
        match self {
            ApiMode::View => "View",
            ApiMode::Input => "Input",
        }
    }

    fn marker(self) -> TokenStream2 {
        match self {
            ApiMode::View => quote!(::shared::secret::View),
            ApiMode::Input => quote!(::shared::secret::Input),
        }
    }

    fn secret_type(self) -> Type {
        match self {
            ApiMode::View => syn::parse_quote!(::shared::secret::SecretSet),
            ApiMode::Input => syn::parse_quote!(::std::option::Option<::std::string::String>),
        }
    }

    fn optional_secret_type(self) -> Type {
        match self {
            ApiMode::View => {
                syn::parse_quote!(::std::option::Option<::shared::secret::SecretSet>)
            }
            ApiMode::Input => syn::parse_quote!(::std::option::Option<::std::string::String>),
        }
    }

    fn schema_name(self, ident: &Ident) -> String {
        match self {
            ApiMode::View => ident.to_string(),
            ApiMode::Input => format!("{ident}Input"),
        }
    }
}

fn expand(input: &mut DeriveInput) -> syn::Result<TokenStream2> {
    if matches!(input.data, Data::Union(_)) {
        return Err(syn::Error::new_spanned(
            input,
            "#[secrets] does not support unions",
        ));
    }

    let mode = mode_param(input)?;
    let ident = input.ident.clone();
    let vis = input.vis.clone();

    add_optional_secret_defaults(input, &mode);

    let has_schema = has_derive(input, "ToSchema");
    remove_derive(input, "ToSchema");

    let schema_attrs = take_attrs(input, "schema");
    let serde_attrs: Vec<Attribute> = input
        .attrs
        .iter()
        .filter(|a| a.path().is_ident("serde"))
        .cloned()
        .collect();

    let schemas = if has_schema {
        let mut schemas = TokenStream2::new();
        for api_mode in [ApiMode::View, ApiMode::Input] {
            schemas.extend(expand_schema(
                input,
                &mode,
                api_mode,
                &schema_attrs,
                &serde_attrs,
            )?);
        }
        schemas
    } else {
        TokenStream2::new()
    };

    strip_field_attrs(input, "schema");
    input.attrs.push(syn::parse_quote!(#[serde(bound = "")]));

    let map_secrets = expand_map_secrets(input, &mode);
    let view_secrets = expand_view_secrets(input, &mode);
    let resolve_secrets = expand_resolve_secrets(input, &mode)?;
    strip_field_attrs(input, "secrets");

    let view_alias = format_ident!("{}View", ident);
    let input_alias = format_ident!("{}Input", ident);

    Ok(quote! {
        #vis type #view_alias = #ident<::shared::secret::View>;
        #vis type #input_alias = #ident<::shared::secret::Input>;

        #map_secrets
        #view_secrets
        #resolve_secrets
        #schemas
    })
}

fn mode_param(input: &DeriveInput) -> syn::Result<Ident> {
    let mut params = input.generics.type_params();
    let (Some(param), None) = (params.next(), params.next()) else {
        return Err(syn::Error::new_spanned(
            &input.generics,
            "#[secrets] needs exactly one type parameter, the secret mode",
        ));
    };

    if input.generics.lifetimes().next().is_some() || input.generics.const_params().next().is_some()
    {
        return Err(syn::Error::new_spanned(
            &input.generics,
            "#[secrets] does not support lifetime or const parameters",
        ));
    }

    Ok(param.ident.clone())
}

fn has_derive(input: &DeriveInput, name: &str) -> bool {
    input.attrs.iter().any(|a| {
        a.path().is_ident("derive")
            && a.parse_args_with(Punctuated::<Path, Comma>::parse_terminated)
                .map(|p| p.iter().any(|p| path_ends_with(p, name)))
                .unwrap_or(false)
    })
}

fn remove_derive(input: &mut DeriveInput, name: &str) {
    for attr in &mut input.attrs {
        if attr.path().is_ident("derive") {
            let Ok(paths) = attr.parse_args_with(Punctuated::<Path, Comma>::parse_terminated)
            else {
                continue;
            };
            let f: Punctuated<Path, Comma> = paths
                .into_iter()
                .filter(|p| !path_ends_with(p, name))
                .collect();
            *attr = syn::parse_quote! { #[derive(#f)] };
        }
    }
}

fn path_ends_with(path: &Path, name: &str) -> bool {
    path.segments.last().is_some_and(|s| s.ident == name)
}

fn take_attrs(input: &mut DeriveInput, name: &str) -> Vec<Attribute> {
    let mut taken = Vec::new();
    input.attrs.retain(|attr| {
        if attr.path().is_ident(name) {
            taken.push(attr.clone());
            false
        } else {
            true
        }
    });
    taken
}

fn for_each_fields(data: &mut Data, mut f: impl FnMut(&mut Fields, &mut Vec<Attribute>)) {
    match data {
        Data::Struct(d) => f(&mut d.fields, &mut Vec::new()),
        Data::Enum(d) => {
            for variant in d.variants.iter_mut() {
                f(&mut variant.fields, &mut variant.attrs);
            }
        }
        Data::Union(_) => {}
    }
}

fn strip_field_attrs(input: &mut DeriveInput, name: &str) {
    for_each_fields(&mut input.data, |fields, variant_attrs| {
        variant_attrs.retain(|a| !a.path().is_ident(name));
        for field in fields.iter_mut() {
            field.attrs.retain(|a| !a.path().is_ident(name));
        }
    });
}

fn is_optional_secret(ty: &Type, mode: &Ident) -> bool {
    let Type::Path(tp) = ty else {
        return false;
    };

    tp.path
        .segments
        .last()
        .is_some_and(|s| s.ident == "OptionalSecret" && is_mode_arg(&s.arguments, mode))
}

fn has_serde_default(field: &Field) -> bool {
    let mut has_default = false;
    for attr in field.attrs.iter().filter(|a| a.path().is_ident("serde")) {
        let _ = attr.parse_nested_meta(|meta| {
            if meta.path.is_ident("default") {
                has_default = true;
            }
            if meta.input.peek(Token![=]) {
                meta.value()?.parse::<syn::Expr>()?;
            } else if meta.input.peek(syn::token::Paren) {
                let content;
                syn::parenthesized!(content in meta.input);
                content.parse::<TokenStream2>()?;
            }
            Ok(())
        });
    }

    has_default
}

/// A missing `OptionalSecret` field is `Keep` in input and unset everywhere else, which serde only
/// distinguishes from `null` through `default`.
fn add_optional_secret_defaults(input: &mut DeriveInput, mode: &Ident) {
    for_each_fields(&mut input.data, |fields, _| {
        for field in fields.iter_mut() {
            if !is_optional_secret(&field.ty, mode) {
                continue;
            }

            if !has_serde_default(field) {
                field.attrs.push(syn::parse_quote!(#[serde(default)]));
            }
        }
    });
}

fn mentions(ty: &Type, mode: &Ident) -> bool {
    match ty {
        Type::Path(tp) => tp.path.segments.iter().any(|segment| {
            segment.ident == *mode
                || match &segment.arguments {
                    PathArguments::AngleBracketed(args) => args.args.iter().any(|arg| match arg {
                        GenericArgument::Type(ty) => mentions(ty, mode),
                        _ => false,
                    }),
                    _ => false,
                }
        }),
        Type::Tuple(tuple) => tuple.elems.iter().any(|ty| mentions(ty, mode)),
        Type::Array(array) => mentions(&array.elem, mode),
        Type::Group(group) => mentions(&group.elem, mode),
        Type::Paren(paren) => mentions(&paren.elem, mode),
        _ => false,
    }
}

fn is_mode_arg(arguments: &PathArguments, mode: &Ident) -> bool {
    let PathArguments::AngleBracketed(args) = arguments else {
        return false;
    };
    let mut args = args.args.iter();
    matches!(
        (args.next(), args.next()),
        (Some(GenericArgument::Type(Type::Path(tp))), None) if tp.qself.is_none() && tp.path.is_ident(mode)
    )
}

/// The field type a schema mirror uses: `Secret<M>` becomes the mode's wire type, `Name<M>` the
/// `NameView`/`NameInput` alias, so utoipa only ever sees non-generic paths.
fn substitute(ty: &Type, mode: &Ident, api_mode: ApiMode) -> Type {
    let Type::Path(tp) = ty else {
        return ty.clone();
    };
    let mut tp = tp.clone();

    let last = tp.path.segments.len() - 1;
    for (i, segment) in tp.path.segments.iter_mut().enumerate() {
        if i == last && is_mode_arg(&segment.arguments, mode) {
            if segment.ident == "Secret" {
                return api_mode.secret_type();
            }
            if segment.ident == "OptionalSecret" {
                return api_mode.optional_secret_type();
            }

            segment.ident = format_ident!("{}{}", segment.ident, api_mode.suffix());
            segment.arguments = PathArguments::None;
            continue;
        }

        if let PathArguments::AngleBracketed(args) = &mut segment.arguments {
            for arg in args.args.iter_mut() {
                if let GenericArgument::Type(ty) = arg {
                    *ty = substitute(ty, mode, api_mode);
                }
            }
        }
    }

    Type::Path(tp)
}

fn expand_schema(
    input: &DeriveInput,
    mode: &Ident,
    api_mode: ApiMode,
    schema_attrs: &[Attribute],
    serde_attrs: &[Attribute],
) -> syn::Result<TokenStream2> {
    let ident = &input.ident;
    let mirror = format_ident!("__{}{}Schema", ident, api_mode.suffix());
    let marker = api_mode.marker();
    let name = api_mode.schema_name(ident);

    let keep = |a: &Attribute| {
        a.path().is_ident("schema") || a.path().is_ident("serde") || a.path().is_ident("doc")
    };

    let mut data = input.data.clone();
    for_each_fields(&mut data, |fields, variant_attrs| {
        variant_attrs.retain(keep);
        for field in fields.iter_mut() {
            field.attrs.retain(keep);
            field.ty = substitute(&field.ty, mode, api_mode);
        }
    });

    let doc_attrs: Vec<&Attribute> = input
        .attrs
        .iter()
        .filter(|a| a.path().is_ident("doc"))
        .collect();

    let body = match &data {
        Data::Struct(d) => {
            let fields = &d.fields;
            match fields {
                Fields::Named(_) => quote!(struct #mirror #fields),
                _ => quote!(struct #mirror #fields;),
            }
        }
        Data::Enum(d) => {
            let variants = &d.variants;
            quote!(enum #mirror { #variants })
        }
        Data::Union(_) => unreachable!(),
    };

    Ok(quote! {
        #[doc(hidden)]
        #[allow(dead_code, non_camel_case_types)]
        #[derive(::utoipa::ToSchema, ::serde::Serialize)]
        #(#doc_attrs)*
        #(#serde_attrs)*
        #(#schema_attrs)*
        #body

        impl ::utoipa::__dev::ComposeSchema for #ident<#marker> {
            fn compose(
                _: ::std::vec::Vec<::utoipa::openapi::RefOr<::utoipa::openapi::schema::Schema>>,
            ) -> ::utoipa::openapi::RefOr<::utoipa::openapi::schema::Schema> {
                <#mirror as ::utoipa::PartialSchema>::schema()
            }
        }

        impl ::utoipa::ToSchema for #ident<#marker> {
            fn name() -> ::std::borrow::Cow<'static, str> {
                ::std::borrow::Cow::Borrowed(#name)
            }

            fn schemas(
                schemas: &mut ::std::vec::Vec<(
                    ::std::string::String,
                    ::utoipa::openapi::RefOr<::utoipa::openapi::schema::Schema>,
                )>,
            ) {
                <#mirror as ::utoipa::ToSchema>::schemas(schemas)
            }
        }
    })
}

#[derive(Default)]
struct FieldOptions {
    /// `Some(None)` for `#[secrets(endpoint)]`, `Some(Some(path))` for `#[secrets(endpoint = path)]`.
    endpoint: Option<Option<Path>>,
    keep_on_endpoint_change: bool,
}

fn field_options(field: &Field) -> syn::Result<FieldOptions> {
    let mut options = FieldOptions::default();
    for attr in field.attrs.iter().filter(|a| a.path().is_ident("secrets")) {
        attr.parse_nested_meta(|meta| {
            if meta.path.is_ident("keep_on_endpoint_change") {
                options.keep_on_endpoint_change = true;
                return Ok(());
            }
            if !meta.path.is_ident("endpoint") {
                return Err(meta.error("expected `endpoint` or `keep_on_endpoint_change`"));
            }

            options.endpoint = Some(if meta.input.peek(Token![=]) {
                Some(meta.value()?.parse()?)
            } else {
                None
            });
            Ok(())
        })?;
    }

    Ok(options)
}

struct FieldParts {
    bindings: Vec<Ident>,
    /// Members as written in a struct literal or pattern: names, or indices for tuple fields.
    members: Vec<TokenStream2>,
    /// The Rust field name used in error paths.
    labels: Vec<String>,
    secret: Vec<bool>,
}

fn field_parts(fields: &Fields, mode: &Ident) -> FieldParts {
    let mut parts = FieldParts {
        bindings: Vec::new(),
        members: Vec::new(),
        labels: Vec::new(),
        secret: Vec::new(),
    };

    for (i, field) in fields.iter().enumerate() {
        match &field.ident {
            Some(ident) => {
                parts.bindings.push(format_ident!("__{}", ident));
                parts.members.push(quote!(#ident));
                parts.labels.push(ident.to_string());
            }
            None => {
                let index = syn::Index::from(i);
                parts.bindings.push(format_ident!("__{}", i));
                parts.members.push(quote!(#index));
                parts.labels.push(i.to_string());
            }
        }
        parts.secret.push(mentions(&field.ty, mode));
    }

    parts
}

/// `Path { a: __a, b: __b }`, usable both as a pattern and, with values substituted, a literal.
fn fields_with(path: TokenStream2, parts: &FieldParts, values: &[TokenStream2]) -> TokenStream2 {
    let members = &parts.members;
    quote!(#path { #(#members: #values),* })
}

fn expand_map_secrets(input: &DeriveInput, mode: &Ident) -> TokenStream2 {
    let ident = &input.ident;

    let arm = |path: TokenStream2, target: TokenStream2, fields: &Fields| {
        let parts = field_parts(fields, mode);
        let bindings: Vec<TokenStream2> = parts.bindings.iter().map(|b| quote!(#b)).collect();
        let values: Vec<TokenStream2> = parts
            .bindings
            .iter()
            .zip(&parts.secret)
            .map(|(binding, secret)| {
                if *secret {
                    quote!(::shared::secret::MapSecrets::<#mode>::map_secrets(#binding, mapper).await?)
                } else {
                    quote!(#binding)
                }
            })
            .collect();

        let pattern = fields_with(path, &parts, &bindings);
        let literal = fields_with(target, &parts, &values);
        quote!(#pattern => ::std::result::Result::Ok(#literal))
    };

    let arms = match &input.data {
        Data::Struct(d) => vec![arm(quote!(Self), quote!(#ident::<__To>), &d.fields)],
        Data::Enum(d) => d
            .variants
            .iter()
            .map(|v| {
                let variant = &v.ident;
                arm(
                    quote!(Self::#variant),
                    quote!(#ident::<__To>::#variant),
                    &v.fields,
                )
            })
            .collect(),
        Data::Union(_) => unreachable!(),
    };

    quote! {
        #[::async_trait::async_trait]
        impl<#mode: ::shared::secret::SecretMode> ::shared::secret::MapSecrets<#mode> for #ident<#mode> {
            type Mapped<__To: ::shared::secret::SecretMode> = #ident<__To>;

            async fn map_secrets<
                __To: ::shared::secret::SecretMode,
                __F: ::shared::secret::SecretMapper<#mode, __To>,
            >(
                self,
                mapper: &__F,
            ) -> ::std::result::Result<#ident<__To>, ::anyhow::Error> {
                match self {
                    #(#arms,)*
                }
            }
        }
    }
}

/// Concrete impls for `Stored` and `Plain`, the modes a view exists from. A generic impl would need
/// `ViewSecrets` bounds on the field types, which hide their `Mapped` projections.
fn expand_view_secrets(input: &DeriveInput, mode: &Ident) -> TokenStream2 {
    let ident = &input.ident;

    let arm = |from: &TokenStream2, path: TokenStream2, target: TokenStream2, fields: &Fields| {
        let parts = field_parts(fields, mode);
        let bindings: Vec<TokenStream2> = parts.bindings.iter().map(|b| quote!(#b)).collect();
        let values: Vec<TokenStream2> = parts
            .bindings
            .iter()
            .zip(&parts.secret)
            .map(|(binding, secret)| {
                if *secret {
                    quote!(::shared::secret::ViewSecrets::<#from>::view(#binding))
                } else {
                    quote!(#binding)
                }
            })
            .collect();

        let pattern = fields_with(path, &parts, &bindings);
        let literal = fields_with(target, &parts, &values);
        quote!(#pattern => #literal)
    };

    let mut impls = TokenStream2::new();
    for from in [
        quote!(::shared::secret::Stored),
        quote!(::shared::secret::Plain),
    ] {
        let arms = match &input.data {
            Data::Struct(d) => vec![arm(
                &from,
                quote!(Self),
                quote!(#ident::<::shared::secret::View>),
                &d.fields,
            )],
            Data::Enum(d) => d
                .variants
                .iter()
                .map(|v| {
                    let variant = &v.ident;
                    arm(
                        &from,
                        quote!(Self::#variant),
                        quote!(#ident::<::shared::secret::View>::#variant),
                        &v.fields,
                    )
                })
                .collect(),
            Data::Union(_) => unreachable!(),
        };

        impls.extend(quote! {
            impl ::shared::secret::ViewSecrets<#from> for #ident<#from> {
                fn view(self) -> #ident<::shared::secret::View> {
                    match self {
                        #(#arms,)*
                    }
                }
            }
        });
    }

    impls
}

fn expand_resolve_secrets(input: &DeriveInput, mode: &Ident) -> syn::Result<TokenStream2> {
    let ident = &input.ident;
    let input_ty = quote!(#ident<::shared::secret::Input>);
    let plain_ty = quote!(#ident<::shared::secret::Plain>);

    let arm = |path: TokenStream2, target: TokenStream2, fields: &Fields| -> syn::Result<_> {
        let parts = field_parts(fields, mode);
        let bindings: Vec<TokenStream2> = parts.bindings.iter().map(|b| quote!(#b)).collect();
        let pattern = fields_with(path, &parts, &bindings);

        let stored: Vec<Ident> = parts
            .bindings
            .iter()
            .map(|b| format_ident!("{}_stored", b))
            .collect();

        let mut endpoint_members = Vec::new();
        let mut endpoint_stored = Vec::new();
        let mut comparisons = Vec::new();
        let mut guarded = Vec::new();
        for (i, field) in fields.iter().enumerate() {
            let options = field_options(field)?;
            if options.keep_on_endpoint_change && (!parts.secret[i] || options.endpoint.is_some()) {
                return Err(syn::Error::new_spanned(
                    field,
                    "`keep_on_endpoint_change` only applies to secrets",
                ));
            }
            guarded.push(!options.keep_on_endpoint_change);

            let Some(compare) = options.endpoint else {
                continue;
            };
            if parts.secret[i] {
                return Err(syn::Error::new_spanned(
                    field,
                    "a secret cannot be its own endpoint",
                ));
            }

            let (binding, stored) = (&parts.bindings[i], &stored[i]);
            endpoint_members.push(&parts.members[i]);
            endpoint_stored.push(stored);
            comparisons.push(match compare {
                Some(path) => quote!(#path(&#binding, &#stored)),
                None => quote!(#binding == #stored),
            });
        }
        let same_endpoint = comparisons
            .split_first()
            .map(|(first, rest)| quote!(let __same_endpoint = #first #(&& #rest)*;));

        let secret_members: Vec<&TokenStream2> = parts
            .members
            .iter()
            .zip(&parts.secret)
            .filter(|(_, s)| **s)
            .map(|(m, _)| m)
            .collect();
        let secret_stored: Vec<(&Ident, bool)> = stored
            .iter()
            .zip(&parts.secret)
            .zip(&guarded)
            .filter(|((_, s), _)| **s)
            .map(|((s, _), g)| (s, *g))
            .collect();

        let take_stored = if secret_members.is_empty() {
            quote!(let _ = stored;)
        } else {
            let somes = secret_stored.iter().map(|(s, guarded)| {
                if *guarded && same_endpoint.is_some() {
                    quote!(__same_endpoint.then_some(#s))
                } else {
                    quote!(::std::option::Option::Some(#s))
                }
            });
            let nones = secret_stored
                .iter()
                .map(|_| quote!(::std::option::Option::None));
            let secret_stored = secret_stored.iter().map(|(s, _)| s).collect::<Vec<_>>();
            quote! {
                #[allow(unreachable_patterns)]
                let (#(#secret_stored,)*) = match stored {
                    ::std::option::Option::Some(#target {
                        #(#secret_members: #secret_stored,)*
                        #(#endpoint_members: #endpoint_stored,)*
                        ..
                    }) => {
                        #same_endpoint
                        (#(#somes,)*)
                    }
                    _ => (#(#nones,)*),
                };
            }
        };

        let values: Vec<TokenStream2> = parts
            .bindings
            .iter()
            .zip(&stored)
            .zip(parts.secret.iter().zip(&parts.labels))
            .map(|((binding, stored), (secret, label))| {
                if *secret {
                    quote! {
                        ::shared::secret::ResolveSecrets::resolve(#binding, #stored)
                            .map_err(|err| err.at(#label))?
                    }
                } else {
                    quote!(#binding)
                }
            })
            .collect();
        let literal = fields_with(target, &parts, &values);

        Ok(quote! {
            #pattern => {
                #take_stored
                ::std::result::Result::Ok(#literal)
            }
        })
    };

    let arms = match &input.data {
        Data::Struct(d) => vec![arm(quote!(Self), quote!(#ident), &d.fields)?],
        Data::Enum(d) => d
            .variants
            .iter()
            .map(|v| {
                let variant = &v.ident;
                arm(quote!(Self::#variant), quote!(#ident::#variant), &v.fields)
            })
            .collect::<syn::Result<_>>()?,
        Data::Union(_) => unreachable!(),
    };

    Ok(quote! {
        impl ::shared::secret::ResolveSecrets for #input_ty {
            type Resolved = #plain_ty;

            fn resolve(
                self,
                stored: ::std::option::Option<#plain_ty>,
            ) -> ::std::result::Result<#plain_ty, ::shared::secret::SecretRequired> {
                match self {
                    #(#arms,)*
                }
            }
        }
    })
}
