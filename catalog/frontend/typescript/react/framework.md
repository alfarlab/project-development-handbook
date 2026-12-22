# React Framework Prompt

Use the selected architecture guide for routing, file placement, and dependency boundaries. Follow the conventions below for tools the project uses; do not add Tailwind, a query library, or an SDK generator to an unrelated project just to match these examples.

## React coding rules

- Render components through JSX. Keep renders pure and treat props and state as immutable. Call ordinary Hooks at the top level of function components or custom Hooks, before early returns.
- Keep state in the smallest owner that needs it. Lift it to the nearest common parent when components coordinate. Derive values during render, not in `useEffect`. Use stable list keys.
- Run user-triggered work in event handlers. Use Effects to synchronize with external systems; include reactive dependencies and clean up subscriptions, timers, or connections. Never suppress hook dependency warnings without an inline justification and reviewer approval.
- Keep components single-purpose. Extract complex logic or data transformations into a custom hook when they need React. Avoid premature `useMemo` and `useCallback`. Do not add a global store, provider, or new library by default.
- Export one component per `.tsx` file. Keep local helpers, skeletons, and subcomponents unexported; exporting the main component's props type alongside it is encouraged.
- Split components by independent responsibility or state, not line count. Replace deeply nested JSX conditionals with a local helper or unexported subcomponent.

References: [Rules of React](https://react.dev/reference/rules), [You Might Not Need an Effect](https://react.dev/learn/you-might-not-need-an-effect).

## Tailwind CSS

- Map variants to complete literal classes instead of building names like `text-${color}-500`. Avoid arbitrary values when a theme token fits; put recurring custom values in the theme.
- Use the project's class-composition convention. If it provides a `cn()` helper, reuse it instead of concatenating strings, using template literals or `.join(' ')`, or adding another helper. Shared components accept `className?: string` and pass it last to the helper.
- Import global non-Tailwind CSS once. Use the shared styles directory defined by the architecture.
- With `cn()`, keep one or two groups compact. For reusable or stateful components with three or more groups, comment and order groups as follows:

```tsx
cn(
  // Base: layout, spacing, sizing, radius
  'inline-flex items-center justify-center rounded-md',
  // Typography
  'text-sm font-medium leading-none',
  // Appearance
  'bg-primary-600 text-white shadow-sm',
  // States: hover, focus-visible, active, disabled, aria, data
  'hover:bg-primary-700 focus-visible:ring-2 disabled:opacity-50',
  // Conditional: prop- or state-driven classes
  size === 'sm' && 'h-8 px-3',
  // Consumer override: always last
  className,
)
```

## REST API and server state

### Generated SDK

When the project generates a REST SDK from OpenAPI:

- Use backend route declarations and handler wire types as the contract source of truth. On new or changed operations, update the backend, regenerate OpenAPI, then regenerate and commit the SDK and contract with the backend changes. Never patch the generated contract, SDK, client, or wire types by hand. Where the generator is [`@hey-api/openapi-ts`](https://heyapi.dev/docs/openapi/typescript/get-started), use an exact, lockfile-pinned stable release, not a prerelease or floating version.
- Use generated SDK operations for all covered endpoints, including uploads and non-JSON responses. Do not hand-write endpoint requests, paths, or wire types. Feature API modules may map domain or UI models and normalize errors; components and hooks must not call `fetch` directly for REST.
- Configure the client centrally. For same-origin session APIs, use a same-origin base URL, preserve the client's credentials and CSRF handling, and never read or write session cookies manually. Do not repeat a prefix already present in generated operation paths.
- During a tracked migration, keep legacy helpers and DTOs only for unmigrated operations. Do not add or extend manual API code; wire both generators before adding or changing an operation.
- API modules throw and do not show toasts or other UI. With an `ApiError` contract (`status`, `code`, `message`, optional `details`), branch on `code`, not `message`. Components own user-facing error text.

### TanStack Query

- Use `useQuery` for reads and `useMutation` for writes. Do not mirror server state into `useState` or synchronize it with `useEffect`.
- Define query keys in per-feature factories such as `noteKeys`, not raw arrays in components. After mutation, invalidate affected keys with `queryClient.invalidateQueries` or update cache with `setQueryData`; do not call `window.location.reload()` to refresh data.
- Pass the query's `signal` (`AbortSignal`) to the API function for cancellation. Set `retry: false` for lookups where retries do not help, such as version, diff, or block detail. Keep defaults in the app's query provider; only override them with a reason.
- Debounce or gate rapid requests such as search instead of fetching on every keystroke.

## React testing

- When using Vitest with jsdom, keep configuration in the project's Vite or Vitest config and use the shared setup file. With Testing Library, prefer `userEvent` over `fireEvent` and use `@testing-library/jest-dom` matchers where configured. If using `axe-core`, run it against key surfaces when adding or changing interactive UI.
- In Vitest, mock at the boundary: stub `fetch` with `vi.stubGlobal('fetch', ...)` or mock the feature API module with `vi.mock`. In `afterEach`, call `vi.unstubAllGlobals()` and `vi.restoreAllMocks()` and reset module mock state changed by the test.
- Use the shared `render` helper rather than duplicating router, query client, and auth wrappers in tests that need those providers.

## Read Room only

- The frontend package is `web/`, separate from the Rust/Axum backend. Use TanStack Router with one `index.tsx` entry per page or dynamic segment; do not add routes with `react-router-dom`.
- Always compose Tailwind classes with `cn()` from `@/lib/helper/cn` (`clsx` + `tailwind-merge`); do not add a second helper or `classnames`. Import global non-Tailwind CSS from `web/src/lib/styles/` once.
- Read Room uses Vitest with jsdom in `web/vite.config.ts` and `web/src/test/setup.ts`, plus `@testing-library/react`, `@testing-library/user-event`, `@testing-library/jest-dom`, and `axe-core`. Before hand-off run `npm run typecheck` and `npm run test -- <affected paths>` in `web/`; run the full `npm run test` before merge and `npm run build` when routes, Vite config, environment, or dependencies change.
- The OpenAPI migration target runs `./scripts/generate-openapi.sh` from the repo root to write `docs/openapi.json`, then `npm run api:generate` in `web/` using `@hey-api/openapi-ts`. On REST contract or codegen changes, run `./scripts/check-openapi.sh` from the root and `npm run api:check` in `web/`. See `.ppm/frontend-openapi-migration/plan.objective.md`; `docs/openapi.yaml` is a migration baseline, not a second maintained contract.
- Configure the generated client in `web/src/api/client.ts` with a same-origin base URL. Generated paths already include `/api/v1`. Preserve `credentials: 'include'` and centralized `setCsrfToken` / `getCsrfToken`. Branch on API codes such as `VERSION_CONFLICT` and `REFERENCE_IN_USE`.
- Keep TanStack Query defaults in `web/src/app/providers.tsx`: `staleTime: 30_000` and `retry: 1`.
