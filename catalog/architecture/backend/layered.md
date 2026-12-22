# Backend Layered Architecture

Organize first by technical responsibility, then by feature within each layer. Follow the repository's existing names and boundaries. A request flows from **Presentation** to **Business** to **Data Access**; do not skip layers or move responsibilities across them.

## Directory layout

These paths use `app/` as an example Python package. For TypeScript or JavaScript, use the project's source root (often `src/`). For Python projects using a `src` layout, put the layers inside the importable package, such as `src/service_name/`. Add directories only when the project needs them.

| Location | Responsibility |
| --- | --- |
| `app/` | Application entry point, dependency wiring, and runtime setup. |
| `app/presentation/` | Routes, controllers, request validation, and response mapping. |
| `app/business/` | Use cases, business rules, authorization, and workflow orchestration. |
| `app/data_access/` | Repositories, persistence models, queries, and record mapping. |
| `app/database_engine/` | Database connection and session setup, drivers, and low-level SQL execution. |
| `app/infrastructure/` | External service clients, caches, and other integration adapters. |
| `tests/` | Tests, following the project's existing layout and runner. |
| `migrations/` | Schema changes managed by the project's migration tool. |
| `scripts/` | Operational or development utilities, not business logic. |

## Business layer layout

Group business code by domain, then sub-domain. Within a sub-domain, use these directories for the responsibilities it needs:

```text
app/business/<domain>/<sub-domain>/
├── service/   # Use cases, business rules, and workflow orchestration
├── contract/  # Service inputs, outputs, and interfaces; no HTTP or ORM types
└── config/    # Sub-domain settings and defaults; no secrets or startup wiring
```

Use the project's package naming rules for `<domain>` and `<sub-domain>` (for example, `order_creation` rather than `order-creation` in Python).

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

For create order, `app/presentation/orders.py` validates the request and calls `app/business/orders/creation/service/create_order.py`. The service reads its input contract from the sub-domain's `contract/` and any sub-domain settings from `config/`. It checks whether the caller can create the order and applies order rules before calling `app/data_access/order_repository.py`. The repository persists the order using `app/database_engine/`. Presentation maps an expected business failure to a response. Use the equivalent paths and file extensions for TypeScript or JavaScript.
