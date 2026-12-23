# Backend Modular Architecture

Organize first by product feature or capability. Each module owns its use cases, domain rules, transport-facing handlers, and infrastructure adapters; shared code lives in explicit shared modules. Use this when capabilities should be understandable and changeable independently. Keep framework choices aligned with the repository.

## Directory layout

These paths describe one binary crate rooted at `src/main.rs`; for a library crate, use `src/lib.rs` as the root. Each directory is a Rust module. Follow the repository's module file style, either `orders/mod.rs` or `orders.rs` next to an `orders/` directory, and do not mix both styles in one crate.

| Location | Responsibility |
| --- | --- |
| `src/main.rs` | Process startup, dependency composition, and runtime configuration. Move composition into `src/app/` only when it outgrows `main.rs`. |
| `src/modules/<feature>/` | One capability, including handlers, application/use-case logic, domain rules, and adapters it owns. |
| `src/shared/` | Stable cross-module contracts and genuinely reusable infrastructure or utilities. |

A module may group by responsibility internally when useful, for example `transport.rs`, `application.rs`, `domain.rs`, and `infrastructure.rs` under `src/modules/orders/`. Start with files and turn one into a directory module only when it grows into several parts; do not create empty modules. Use `snake_case` module names, for example `order_billing`.

## Dependency and placement rules

- A module owns its implementation. Declare its submodules privately (`mod infrastructure;`) and re-export only its public interface from the module root with `pub(crate) use`. The compiler then stops other modules from reaching its internals. Use `pub(super)` for items shared only between a module's own submodules.
- Modules may depend on `src/shared/` and common platform facilities. Shared code must not depend on a module. Startup code composes modules rather than owning their business rules.
- Keep business rules and data access with their owning capability. Keep protocol-specific parsing and response shaping at that module's transport boundary.
- Keep code in its module until a real second consumer requires a stable shared contract. Do not create shared abstractions solely to avoid small duplication. Add a trait only when substitution or test isolation needs it.
- Enforce input validation, authorization, tenant isolation, and data integrity in the relevant module flow. Avoid dependency cycles between modules; if two modules need each other, move the shared contract to `src/shared/` or reconsider the boundary.
- Move a module into its own crate in a Cargo workspace only when a crate boundary solves a real need, such as isolating heavy dependencies, sharing code between binaries, or independent ownership. The number of modules or lines is not a reason on its own.

## Example

An order capability can own `src/modules/orders/transport.rs`, `src/modules/orders/application.rs`, `src/modules/orders/domain.rs`, and `src/modules/orders/infrastructure.rs`, and re-export `create_order` from the `orders` module root. A billing capability calls `crate::modules::orders::create_order`, not `crate::modules::orders::infrastructure`; shared request primitives belong in `src/shared/` only when genuinely reused.
