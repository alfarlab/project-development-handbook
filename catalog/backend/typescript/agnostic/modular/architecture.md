# Backend Modular Architecture

Organize first by product feature or capability. Each module owns its use cases, domain rules, transport-facing handlers, and infrastructure adapters; shared code lives in explicit shared modules. Use this when capabilities should be understandable and changeable independently. Keep framework choices aligned with the repository.

## Directory layout

These paths use `src/` as the TypeScript source root. If the repository uses another root, keep the same structure beneath it.

| Directory | Responsibility |
| --- | --- |
| `src/app/` | Process startup, dependency composition, and runtime configuration. |
| `src/modules/<feature>/` | One capability, including handlers, application/use-case logic, domain rules, and adapters it owns. |
| `src/shared/` | Stable cross-module contracts and genuinely reusable infrastructure or utilities. |

A module may group by responsibility internally when useful, for example `src/modules/orders/{transport,application,domain,infrastructure}/`; do not require empty or unnecessary subdirectories. Use `kebab-case` for folders and source files, for example `create-order.ts`, unless the repository already uses another file naming convention.

## Dependency and placement rules

- A module owns its implementation. Expose its public interface from one entry file, such as `src/modules/<feature>/index.ts`, with explicit named exports. Other modules import only that entry file or a shared contract, never another module's internal files. Enforce this with the project's lint rules when they support import restrictions.
- Modules may depend on `src/shared/` and common platform facilities. Shared code must not depend on a module. `src/app/` composes modules rather than owning their business rules.
- Keep business rules and data access with their owning capability. Keep protocol-specific parsing and response shaping at that module's transport boundary.
- Keep code in its module until a real second consumer requires a stable shared contract. Do not create shared abstractions solely to avoid small duplication.
- Enforce input validation, authorization, tenant isolation, and data integrity in the relevant module flow. Avoid circular imports between modules; if two modules need each other, move the shared contract to `src/shared/` or reconsider the boundary.

## Example

An order capability can own `src/modules/orders/transport/router.ts`, `src/modules/orders/application/create-order.ts`, `src/modules/orders/domain/order.ts`, and `src/modules/orders/infrastructure/order-repository.ts`, and export `createOrder` from `src/modules/orders/index.ts`. A billing capability calls that public function, not the orders repository; shared request primitives belong in `src/shared/` only when genuinely reused.
