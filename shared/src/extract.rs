use axum::{
    extract::{FromRequestParts, OptionalFromRequestParts},
    http::{Extensions, StatusCode, request::Parts},
    response::IntoResponse,
};
use std::{
    convert::Infallible,
    ops::{Deref, DerefMut},
};

pub struct ConsumingExtensionError(String);

impl IntoResponse for ConsumingExtensionError {
    fn into_response(self) -> axum::response::Response {
        (StatusCode::BAD_REQUEST, self.0).into_response()
    }
}

pub struct ConsumingExtension<T>(pub T);

impl<T: Send + Sync + 'static> ConsumingExtension<T> {
    fn from_extensions(extensions: &mut Extensions) -> Option<Self> {
        extensions.remove().map(ConsumingExtension)
    }
}

impl<T: Send + Sync + 'static, S: Send + Sync> FromRequestParts<S> for ConsumingExtension<T> {
    type Rejection = ConsumingExtensionError;

    async fn from_request_parts(req: &mut Parts, _state: &S) -> Result<Self, Self::Rejection> {
        Self::from_extensions(&mut req.extensions).ok_or_else(|| {
            ConsumingExtensionError(format!(
                "Extension of type `{}` was not found. Perhaps you forgot to add it? See `shared::extract::ConsumingExtension`.",
                std::any::type_name::<T>()
            ))
        })
    }
}

impl<T: Send + Sync + 'static, S: Send + Sync> OptionalFromRequestParts<S>
    for ConsumingExtension<T>
{
    type Rejection = Infallible;

    async fn from_request_parts(
        req: &mut Parts,
        _state: &S,
    ) -> Result<Option<Self>, Self::Rejection> {
        Ok(Self::from_extensions(&mut req.extensions))
    }
}

impl<T: Send + Sync + 'static> Deref for ConsumingExtension<T> {
    type Target = T;

    fn deref(&self) -> &Self::Target {
        &self.0
    }
}

impl<T: Send + Sync + 'static> DerefMut for ConsumingExtension<T> {
    fn deref_mut(&mut self) -> &mut Self::Target {
        &mut self.0
    }
}
