# React Framework Prompt

Keep the repository's existing React setup, routing, and data-fetching conventions. Use the layout below only when there is no established home for the code. Do not move existing files just to match it.

## File placement

| Location | Responsibility |
| --- | --- |
| `src/app/` | App entry, router setup, and app-wide providers. |
| `src/routes/` | Route entry points when supported by the router. Compose screens here; follow framework-required paths. |
| `src/features/<feature>/` | Components, hooks, integration code, and pure rules owned by one feature. Keep related files together. |
| `src/shared/ui/` | Reusable components without feature-specific behavior. Extract only when multiple consumers need the same behavior. |

Routes compose features. Features may use shared code; shared code must not import routes or feature internals. Keep requests in the repository's existing client, loader, or query layer. Keep pure business rules independent of React.

## React coding rules

- Render components through JSX. Keep renders pure and treat props and state as immutable. Call ordinary Hooks at the top level of function components or custom Hooks, before early returns.
- Keep state in the smallest owner that needs it. Lift it to the nearest common parent when components need to coordinate. Derive values during render instead of storing synchronized copies in state.
- Run user-triggered work in event handlers. Use Effects to synchronize with external systems; include reactive dependencies and clean up subscriptions, timers, or connections when needed.
- Keep reusable stateful logic in custom Hooks when it has a clear purpose. Do not add a global store, provider, or new library by default.

## Example

A profile route composes `src/features/profile/ProfileScreen.tsx`. Keep edit state in `ProfileForm.tsx` next to the screen. Put pure profile validation in `profileValidation.ts` if multiple parts of the feature use it. Use `.jsx` and `.js` equivalents for JavaScript projects, or follow the repo's extension convention.

References: [Rules of React](https://react.dev/reference/rules), [You Might Not Need an Effect](https://react.dev/learn/you-might-not-need-an-effect).
