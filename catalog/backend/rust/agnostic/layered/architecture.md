# Backend Layered Architecture

Organize first by technical responsibility, then by feature within each layer. Follow the repository's existing names and boundaries. A request flows from **Presentation** to **Business** to **Data Access**; do not skip layers or move responsibilities across them.

## Directory layout

These paths describe one binary crate rooted at `src/main.rs`; for a library crate, use `src/lib.rs` as the root. Each directory is a Rust module. Declare it with `mod` in its parent and follow the repository's module file style: either `presentation/mod.rs` or `presentation.rs` next to a `presentation/` directory. Do not mix both styles in one crate. Add modules only when the project needs them.

In any layer that groups code by domain, start without sub-domains. Add a sub-domain only when the contents of a domain in that layer become hard to navigate or change and have a clear boundary to split along. Decide per layer; do not mirror a sub-domain in another layer just to match its layout. In the paths below, `[<sub_domain>/]` marks an optional segment.

| Location | Responsibility |
| --- | --- |
| `src/main.rs` | Application entry point, configuration loading, dependency wiring, and runtime setup. |
| `src/presentation/` | Shared middleware and utilities, plus API routes grouped by version and domain. |
| `src/business/` | Use cases, business rules, authorization, and workflow orchestration. |
| `src/data_access/` | Repositories and persistence definitions grouped by database target and domain, with optional sub-domains. |
| `src/database_engine/` | Database pool and connection setup, drivers, and low-level SQL execution. |
| `src/infrastructure/` | External service clients, caches, and other integration adapters. |
| `tests/` | Integration tests that use the crate's public API. Keep unit tests in a `#[cfg(test)] mod tests` block next to the code they test. |
| `migrations/` | Schema changes managed by the project's migration tool. |
| `scripts/` | Operational or development utilities, not business logic. |

## Presentation layer layout

```text
src/presentation/
├── middleware/                              # Cross-cutting request and response layers
├── global_utils/                            # Utilities shared across API domains or versions
└── api/<version>/<domain>/[<sub_domain>/]
    ├── schemas.rs                           # Request and response types
    ├── utils.rs                             # Presentation helpers local to this domain or sub-domain
    └── router.rs                            # Route definitions and calls to Business
```

Use API version segments such as `v1`. Put `router.rs` and any needed `schemas.rs` or `utils.rs` directly in the domain unless its Presentation code needs a sub-domain. Turn a file into a directory module only when it grows into several parts. Keep schemas and utilities focused on the API protocol; business rules belong in Business.

## Business layer layout

Group business code by domain. Put these modules directly in the domain unless it needs a sub-domain:

```text
src/business/<domain>/[<sub_domain>/]
├── service.rs   # Use cases, business rules, and workflow orchestration
├── contract.rs  # Service inputs, outputs, errors, and traits; no HTTP or ORM types
└── config.rs    # Domain or sub-domain settings and defaults; no secrets or startup wiring
```

Use `snake_case` module names for `<domain>` and `<sub_domain>`, for example `order_creation` rather than `order-creation`.

## Data Access layer layout

Group persistence code first by database target (for example, `postgresql`, `mysql`, or `elasticsearch`), then by the domain it serves. Put these modules directly in the domain unless it needs a sub-domain:

```text
src/data_access/<database_target>/<domain>/[<sub_domain>/]
├── models.rs      # Row and table types, when used
└── repository.rs  # Persistence operations, queries, and record mapping
```

For non-SQL targets, use `templates.rs` instead of `models.rs` when the domain or sub-domain owns reusable storage definitions, such as Elasticsearch index templates or document collection schemas. Keep `repository.rs` for persistence operations regardless of database target. Omit `models.rs` and `templates.rs` if neither is needed.

## Dependency and placement rules

- Presentation validates untrusted input, calls a business use case, and maps its result or expected failure to the protocol. It must not query the database, call repositories directly, or implement business decisions.
- Business enforces invariants, authorization, and tenant scope. It coordinates persistence and integrations through the project's existing repository and client boundaries, without depending on HTTP requests, responses, or status codes.
- Data Access implements persistence and uses the database engine. It must not import Presentation or handle protocol concerns. Repositories should not decide business policy. Scope reads and writes according to the owning use case.
- Infrastructure owns external calls and caching details. Wire concrete types at startup. Add a trait in Business only when a real substitution or test isolation needs it; do not introduce a trait for every call.
- Use visibility to enforce these boundaries. Keep items private by default, expose a layer's operations with `pub(crate)`, and keep helper modules private or `pub(super)`. Presentation must not `use crate::data_access` or `crate::database_engine`.

## Coding rules

- Inspect neighboring handlers, services, and repositories before adding code. Search existing shared utilities before extracting a helper. Keep trivial one-off steps with their owner; extract when behavior is genuinely reused or separation makes complex logic easier to maintain.
- Return `Result` from fallible service and repository functions. Business returns a domain error type defined in its `contract.rs`; Presentation maps it to the protocol response, and Data Access converts driver errors at its boundary instead of leaking them to Presentation.
- Keep blocking I/O and heavy CPU work off async executor threads. Use the runtime's blocking facility, such as `tokio::task::spawn_blocking`, or a bounded worker.
- Use existing configuration for environment-specific URLs, timeouts, and thresholds; use named constants for fixed policy and the existing secret-management mechanism for secrets. Use the project logger without logging sensitive values. Remove debug remnants and write comments that explain why.

## Example

For a simple orders domain, `src/presentation/api/v1/orders/router.rs` validates the request and calls `src/business/orders/service.rs`. The service applies business rules and calls `src/data_access/postgresql/orders/repository.rs`. The repository persists the order using `src/database_engine/`. Presentation maps an expected business error to a response.

If order creation grows into a distinct workflow within Business, move its code to `src/business/orders/creation/service.rs` and place any creation-specific contracts or settings alongside it. Keep Presentation and Data Access unchanged unless their own orders code also needs a split. Move a layer into its own crate only when a crate boundary solves a real need, such as isolating heavy dependencies or sharing code between binaries.
