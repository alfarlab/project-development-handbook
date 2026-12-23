# Axum Vertical-Slice Modular Architecture

Organize code by feature, not by global file type. A feature owns its request flow, use cases, and data access. Start with one crate; add a boundary only when it helps to understand, test, or isolate a feature. Use the project guidance in `SKILL.md` for general backend rules and the **Language standards** reference for Rust rules.

## Stage 1 — Single Crate

```text
src/
├── main.rs
├── config.rs
├── error.rs
├── state.rs
└── features/
    ├── mod.rs
    ├── auth/
    │   └── mod.rs
    ├── users/
    │   ├── mod.rs
    │   └── schema.rs
    └── billing/
        ├── mod.rs
        └── logic.rs
```

- `main.rs` wires configuration, state, and the router. `state.rs` holds shared dependencies that Axum needs; business rules stay in the feature that owns them.
- Start a feature with one file while its flow is still easy to follow. Create `schema.rs`, `logic.rs`, or `repo.rs` when splitting improves locality or testability. Around 300 lines is a signal to review, not a hard limit. Do not create empty files or folders for hypothetical needs.
- Other features use the owning module's API, not its handlers, queries, or internal repository. Do not `UPDATE` or `DELETE` another feature's tables without an agreed contract.

## Axum boundaries

Each HTTP feature SHOULD expose an entry point such as `pub fn router() -> Router<AppState>` for the application to compose. Do not create a router for non-HTTP modules. Use extractors or middleware for repeated HTTP concerns, such as `CurrentUser`, request IDs, JSON parsing, or pagination. Keep the use-case flow in the handler; `CurrentUser` alone does not decide access to a resource.

In a single crate, define one `AppError` in `src/error.rs` and implement `IntoResponse` once. Use `thiserror` for typed errors and keep internal failure details on the server:

```rust
use axum::{
    Json,
    http::StatusCode,
    response::{IntoResponse, Response},
};

#[derive(Debug, thiserror::Error)]
pub enum AppError {
    #[error("resource not found")]
    NotFound,
    #[error("bad request: {0}")]
    BadRequest(String),
    #[error("unauthorized")]
    Unauthorized,
    #[error("forbidden")]
    Forbidden,
    #[error("conflict: {0}")]
    Conflict(String),
    #[error("internal server error")]
    Internal(#[from] anyhow::Error),
}

impl IntoResponse for AppError {
    fn into_response(self) -> Response {
        let (status, message) = match self {
            Self::NotFound => (StatusCode::NOT_FOUND, "Resource not found".to_owned()),
            Self::BadRequest(message) => (StatusCode::BAD_REQUEST, message),
            Self::Unauthorized => (StatusCode::UNAUTHORIZED, "Unauthorized".to_owned()),
            Self::Forbidden => (StatusCode::FORBIDDEN, "Forbidden".to_owned()),
            Self::Conflict(message) => (StatusCode::CONFLICT, message),
            Self::Internal(_) => {
                tracing::error!("unhandled application error");
                (
                    StatusCode::INTERNAL_SERVER_ERROR,
                    "Internal server error".to_owned(),
                )
            }
        };

        (status, Json(serde_json::json!({ "error": message }))).into_response()
    }
}
```

Fill `BadRequest` and `Conflict` only with messages that are safe for the client. Add internal diagnostics through safe structured fields on the related span; do not log raw error chains from the database or vendors. Once a domain becomes its own crate, a domain with meaningful errors SHOULD define its own error type. The application/API layer converts it, for example `UserError::NotFound` into `AppError::NotFound`; the domain does not import Axum or `app` to choose an HTTP status.

## SQLx in a slice

Follow the persistence stack already chosen. If the application needs explicit SQL access, SQLx with raw SQL is a good default. Keep queries in the feature or domain that owns the data; split them into `repo.rs` only when it helps. For transactions across operations, the use case that owns the operation passes the SQLx transaction or executor to the related queries.

Prefer `query!` or `query_as!` when compile-time checking is available. Document the schema source for local and CI checks: a database with matching migrations or SQLx offline metadata.

```rust
let user = sqlx::query_as!(
    User,
    "SELECT id, name, email FROM users WHERE id = $1",
    user_id,
)
.fetch_optional(&pool)
.await?;
```

## Stage 2 — Cargo Workspace

Move to a workspace when a crate boundary solves a real need: isolating a domain or heavy dependency, a shared library for several binaries, or ownership and build-graph needs. The number of features, files, or lines is not a reason to create a new crate.

```text
backend/
├── Cargo.toml
├── rust-toolchain.toml
├── migrations/
└── crates/
    ├── app/
    │   ├── Cargo.toml
    │   ├── src/
    │   │   ├── main.rs
    │   │   └── worker.rs
    │   └── tests/
    │       └── checkout_flow.rs
    ├── domains/
    │   ├── users/
    │   │   ├── Cargo.toml
    │   │   └── src/
    │   │       ├── lib.rs
    │   │       ├── error.rs
    │   │       ├── service.rs
    │   │       └── repo.rs
    │   └── billing/
    │       └── …
    ├── integrations/
    │   └── stripe-client/
    │       └── Cargo.toml
    └── shared/
        ├── core/
        │   └── Cargo.toml
        └── db/
            └── Cargo.toml
```

### Dependency direction

| Owner | Dependencies |
| --- | --- |
| `crates/app/` | Composition root; connects domain, integration, and shared crates. Home of Axum wiring and HTTP error mapping. |
| `crates/domains/*` | Owns use cases and business rules. MAY use shared crates; MUST NOT depend on `app` or `integrations/*`. Avoid direct vendor details. |
| `crates/integrations/*` | Owns vendor adapters when they need to be separate. MAY depend on shared crates or on the domain whose port it implements. Generic clients do not need to import a domain. |
| `crates/shared/*` | Cross-crate facilities, not a home for business rules. Must not depend on features or domains. |

The domain that owns a need defines a small trait only when substitution or isolation is required. The integration implements that trait and `app` wires them together. Do not create a global `contracts` crate, or traits only to follow the layout. Watch for dependency cycles.

### Shared crates

Create a shared crate only when there is a real consumer, and split shared crates by dependency needs. For example: `shared-core` for lightweight cross-domain primitives, `shared-db` for the pool and SQLx setup, and `shared-config` or `shared-auth` if they are truly used across domains. `shared-core` MUST NOT pull in a database, HTTP client, or vendor SDK. Keep a capability with a single owner in that domain; reuse does not move ownership of business rules.

### Extraction-ready sub-domains

Start with submodules, not a new `Cargo.toml`, for example `crates/domains/billing/src/invoice/` and `crates/domains/billing/src/payment/`. Keep internal details private or `pub(super)`; sibling modules use public operations such as `payment::create_payment`, not `payment::repo::insert_payment`. One or two levels are usually enough, but follow the domain's concepts.

Extract when the API is stable enough and a crate boundary brings a concrete benefit: cross-domain consumers, isolation of heavy dependencies, independent ownership, or a better build graph. Do not extract only because a folder grows large.
