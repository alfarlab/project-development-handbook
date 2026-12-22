# Backend Modular Architecture

Organize first by product feature or capability. Each module owns its use cases, domain rules, transport-facing handlers, and infrastructure adapters; shared code lives in explicit shared modules. Use this when capabilities should be understandable and changeable independently. Keep language and framework choices aligned with the repository; examples are language-agnostic and use TypeScript/JavaScript or Python-compatible paths.

## Directory layout

| Directory | Responsibility |
| --- | --- |
| `src/app/` | Process startup, dependency composition, and runtime configuration. |
| `src/modules/<feature>/` | One capability, including handlers, application/use-case logic, domain rules, and adapters it owns. |
| `src/shared/` | Stable cross-module contracts and genuinely reusable infrastructure or utilities. |

A module may group by responsibility internally when useful, for example `src/modules/orders/{transport,application,domain,infrastructure}/`; do not require empty or unnecessary subdirectories. For Python, use an importable package beneath `src`, such as `src/service_name/modules/orders/`, or follow the repository's equivalent `src` layout.

## Dependency and placement rules

- A module owns its implementation. Other modules must not import private internals; expose a narrow public interface or communicate through a shared contract.
- Modules may depend on `src/shared/` and common platform facilities. Shared code must not depend on a module. `src/app/` composes modules rather than owning their business rules.
- Keep business rules and data access with their owning capability. Keep protocol-specific parsing and response shaping at that module's transport boundary.
- Keep code in its module until a real second consumer requires a stable shared contract. Do not create shared abstractions solely to avoid small duplication.
- Enforce input validation, authorization, tenant isolation, and data integrity in the relevant module flow. Avoid circular module dependencies and match existing package/import conventions.

## Example

An order capability can own `src/modules/orders/transport/createOrder.ts`, `src/modules/orders/application/createOrder.ts`, `src/modules/orders/domain/order.ts`, and `src/modules/orders/infrastructure/orderRepository.ts`. A Python equivalent can use `src/service_name/modules/orders/...`. A billing capability uses the orders module's public contract, not its private repository; shared request primitives belong in `src/shared/` only when genuinely reused.
