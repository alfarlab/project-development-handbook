# Backend Layered Architecture

Organize first by technical responsibility, then by feature within each layer. Follow the repository's existing names and boundaries. A request flows from **Presentation** to **Business** to **Data Access**; do not skip layers or move responsibilities across them.

## Directory layout

These paths use `app/` as an example Python package. For TypeScript or JavaScript, use the project's source root (often `src/`). For Python projects using a `src` layout, put the layers inside the importable package, such as `src/service_name/`. Add directories only when the project needs them.

In any layer that groups code by domain, start without sub-domains. Add a sub-domain only when the contents of a domain in that layer become hard to navigate or change and have a clear boundary to split along. Decide per layer; do not mirror a sub-domain in another layer just to match its layout. In the paths below, `[<sub-domain>/]` marks an optional segment.

| Location | Responsibility |
| --- | --- |
| `app/` | Application entry point, dependency wiring, and runtime setup. |
| `app/presentation/` | Shared middleware and utilities, plus API routes grouped by version and domain. |
| `app/business/` | Use cases, business rules, authorization, and workflow orchestration. |
| `app/data_access/` | Repositories and persistence definitions grouped by database target and domain, with optional sub-domains. |
| `app/database_engine/` | Database connection and session setup, drivers, and low-level SQL execution. |
| `app/infrastructure/` | External service clients, caches, and other integration adapters. |
| `tests/` | Tests, following the project's existing layout and runner. |
| `migrations/` | Schema changes managed by the project's migration tool. |
| `scripts/` | Operational or development utilities, not business logic. |

## Presentation layer layout

```text
app/presentation/
├── middleware/                              # Cross-cutting request and response hooks
├── global-utils/                            # Utilities shared across API domains or versions
└── api/<version>/<domain>/[<sub-domain>/]
    ├── schemas/                             # Request and response schemas
    ├── utils/                               # Presentation helpers local to this domain or sub-domain
    └── router.py                             # Route definitions and calls to Business
```

Use API version segments such as `v1`. Put `router.py` and any needed `schemas/` or `utils/` directly in the domain unless its Presentation code needs a sub-domain. Keep schemas and utilities focused on the API protocol; business rules belong in Business. Use the repository's import conventions: for an importable Python package, spell `global-utils/` as `global_utils/`. Use `router.ts` or `router.js` for TypeScript or JavaScript.

## Business layer layout

Group business code by domain. Put these directories directly in the domain unless it needs a sub-domain:

```text
app/business/<domain>/[<sub-domain>/]
├── service/   # Use cases, business rules, and workflow orchestration
├── contract/  # Service inputs, outputs, and interfaces; no HTTP or ORM types
└── config/    # Domain or sub-domain settings and defaults; no secrets or startup wiring
```

Use the project's package naming rules for `<domain>` and `<sub-domain>` (for example, `order_creation` rather than `order-creation` in Python).

## Data Access layer layout

Group persistence code first by database target (for example, `postgresql`, `mysql`, or `elasticsearch`), then by the domain it serves. Put these directories directly in the domain unless it needs a sub-domain:

```text
app/data_access/<database-target>/<domain>/[<sub-domain>/]
├── models/      # SQL table or ORM model definitions, when used
└── repository/  # Persistence operations, queries, and record mapping
```

For non-SQL targets, use `templates/` instead of `models/` when the domain or sub-domain owns reusable storage definitions, such as Elasticsearch index templates or document collection schemas. Keep `repository/` for persistence operations regardless of database target. Omit `models/` and `templates/` if neither is needed.

## Dependency and placement rules

- Presentation validates untrusted input, calls a business use case, and maps its result or expected failure to the protocol. It must not query the database, call repositories directly, or implement business decisions.
- Business enforces invariants, authorization, and tenant scope. It coordinates persistence and integrations through the project's existing repository and client boundaries, without depending on HTTP requests, responses, or status codes.
- Data Access implements persistence and uses the database engine. It must not import Presentation or handle protocol concerns. Repositories should not decide business policy. Scope reads and writes according to the owning use case.
- Infrastructure owns external calls and caching details. Wire concrete dependencies at startup where the project already uses injection; do not introduce a new interface for every call.

## Coding rules

- Inspect neighboring handlers, services, and repositories before adding code. Search existing shared utilities before extracting a helper. Keep trivial one-off steps with their owner; extract when behavior is genuinely reused or separation makes complex logic easier to maintain.
- Declare return types for endpoints and service methods in typed projects. In Python, follow the project's annotation conventions, including `from __future__ import annotations` where used. Let Business raise domain errors, map expected failures in Presentation, and catch specific exceptions without swallowing them.
- Keep blocking I/O and heavy CPU work off the async event loop. Use the project's async APIs or its supported worker or thread-pool mechanism.
- Use existing configuration for environment-specific URLs, timeouts, and thresholds; use named constants for fixed policy and the existing secret-management mechanism for secrets. Use the project logger without logging sensitive values. Remove debug remnants and write comments that explain why.

## Example

For a simple orders domain, `app/presentation/api/v1/orders/router.py` validates the request and calls `app/business/orders/service/create_order.py`. The service applies business rules and calls `app/data_access/postgresql/orders/repository/order_repository.py`. The repository persists the order using `app/database_engine/`. Presentation maps an expected business failure to a response.

If order creation grows into a distinct workflow within Business, move its code to `app/business/orders/creation/service/create_order.py` and place any creation-specific contracts or settings alongside `service/`. Keep Presentation and Data Access unchanged unless their own orders code also needs a split. Use equivalent paths and file extensions for TypeScript or JavaScript.
