# React Feature-Based Architecture

Follow the existing layout. Use these defaults only when there is no established home for the code.

## File placement

| Location | Responsibility |
| --- | --- |
| `src/app/` | App entry, router setup, and app-wide providers. |
| `src/routes/` | Route entry points when supported by the router. Compose screens here; follow framework-required paths. |
| `src/features/<feature>/` | Components, hooks, integration code, and pure rules owned by one feature. Keep related files together. |
| `src/shared/ui/` | Reusable components without feature-specific behavior. Extract only when multiple consumers need the same behavior. |

Routes compose features. Features may use shared code; shared code must not import routes or feature internals. Keep requests in the repository's existing client, loader, or query layer. Keep pure business rules independent of React.

## Example

A profile route composes `src/features/profile/ProfileScreen.tsx`. Keep edit state in `ProfileForm.tsx` next to the screen. Put pure profile validation in `profileValidation.ts` if multiple parts of the feature use it. Use `.jsx` and `.js` equivalents for JavaScript projects, or follow the repo's extension convention.
