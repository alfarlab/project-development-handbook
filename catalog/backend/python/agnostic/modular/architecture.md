# Backend Modular Architecture

Organize first by product feature or capability. Each module owns its use cases, domain rules, transport-facing handlers, and infrastructure adapters; shared code lives in explicit shared modules. Use this when capabilities should be understandable and changeable independently. Keep framework choices aligned with the repository.

## Directory layout

These paths use `app/` as the importable Python package. For projects using a `src` layout, put the same structure inside the importable package, such as `src/service_name/`. Add `__init__.py` files where the project's packaging requires them.

| Directory | Responsibility |
| --- | --- |
| `app/main.py` | Process startup, dependency composition, and runtime configuration. |
| `app/modules/<feature>/` | One capability, including handlers, application/use-case logic, domain rules, and adapters it owns. |
| `app/shared/` | Stable cross-module contracts and genuinely reusable infrastructure or utilities. |

A module may group by responsibility internally when useful, for example `app/modules/orders/{transport,application,domain,infrastructure}/`; do not require empty or unnecessary subpackages. Use valid `snake_case` package names, for example `order_billing` rather than `order-billing`.

## Dependency and placement rules

- A module owns its implementation. Expose its public interface from `app/modules/<feature>/__init__.py` and prefix internal module and function names with `_` where helpful. Other modules import only that public interface or a shared contract, never another module's submodules.
- Modules may depend on `app/shared/` and common platform facilities. Shared code must not depend on a module. Startup code composes modules rather than owning their business rules.
- Keep business rules and data access with their owning capability. Keep protocol-specific parsing and response shaping at that module's transport boundary.
- Keep code in its module until a real second consumer requires a stable shared contract. Do not create shared abstractions solely to avoid small duplication.
- Enforce input validation, authorization, tenant isolation, and data integrity in the relevant module flow. Avoid circular imports between modules; if two modules need each other, move the shared contract to `app/shared/` or reconsider the boundary.

## Example

An order capability can own `app/modules/orders/transport/router.py`, `app/modules/orders/application/create_order.py`, `app/modules/orders/domain/order.py`, and `app/modules/orders/infrastructure/order_repository.py`, and expose `create_order` from `app/modules/orders/__init__.py`. A billing capability calls that public function, not `app.modules.orders.infrastructure.order_repository`; shared request primitives belong in `app/shared/` only when genuinely reused.
