use super::State;
use utoipa_axum::{router::OpenApiRouter, routes};

mod get {
    use futures_util::{StreamExt, TryStreamExt};
    use serde::Serialize;
    use shared::{
        GetState,
        models::{IntoAdminApiObject, nest_egg::NestEgg, user::GetPermissionManager},
        response::{ApiResponse, ApiResponseResult},
    };
    use std::collections::BTreeMap;
    use utoipa::ToSchema;

    #[derive(ToSchema, Serialize)]
    struct ResponseNestEggGroup {
        nest: shared::models::nest::AdminApiNest,
        eggs: Vec<shared::models::nest_egg::AdminApiNestEgg>,
    }

    #[derive(ToSchema, Serialize)]
    struct Response {
        #[schema(inline)]
        nests: Vec<ResponseNestEggGroup>,
    }

    #[utoipa::path(get, path = "/", responses(
        (status = OK, body = inline(Response)),
    ))]
    pub async fn route(state: GetState, permissions: GetPermissionManager) -> ApiResponseResult {
        permissions.has_admin_permission("eggs.read")?;

        let nest_eggs = NestEgg::all(&state.database).await?;

        let mut futures_map = BTreeMap::new();
        for nest_egg in nest_eggs {
            futures_map
                .entry(nest_egg.nest.uuid)
                .or_insert_with(|| (nest_egg.nest.clone(), Vec::new()))
                .1
                .push(nest_egg.into_admin_api_object(&state, ()));
        }

        let mut nests = Vec::new();
        for (nest, futures) in futures_map.into_values() {
            let eggs = futures_util::stream::iter(futures)
                .buffered(25)
                .try_collect::<Vec<_>>()
                .await?;

            nests.push(ResponseNestEggGroup {
                nest: nest.into_admin_api_object(&state, ()).await?,
                eggs,
            });
        }

        nests.sort_by_key(|n| n.nest.created);

        ApiResponse::new_serialized(Response { nests }).ok()
    }
}

pub fn router(state: &State) -> OpenApiRouter<State> {
    OpenApiRouter::new()
        .routes(routes!(get::route))
        .with_state(state.clone())
}
