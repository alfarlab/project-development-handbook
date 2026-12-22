# React Feature-Based Architecture

Keep each feature's UI, hooks, and tests close to the page that owns them. Do not create a parallel feature tree or move unrelated code.

## Folder structure

Follow the repository's existing feature layout and the selected router's entry paths. Use the layout below as a default for new projects; it is required in Read Room. Here, each page or dynamic segment owns a folder with an `index.tsx` entry. Use `kebab-case` except for the private folders below and router-specific segments. With TanStack Router, preserve the `$` prefix and parameter name, e.g. `$bookId/`.

```text
src/
  app/                    # app entry, router setup, and app-wide providers
  components/             # shared UI
  api/                    # client config, feature API modules, and query hooks
    generated/            # OpenAPI-generated SDK, client, and wire types (when used)
  lib/
    helper/               # shared pure helpers and formatters, including cn.ts
    hook/                 # shared custom hooks
    styles/               # global CSS beyond Tailwind
  test/                   # global setup, shared render, mocks, and fixtures
  pages/
    <page-name>/
      index.tsx
      _components/        # page-local components
      _hook/              # page-local hooks
      _test/              # page-local unit and integration tests
      $bookId/            # example dynamic segment
        index.tsx
        _components/
        _hook/
        _test/
```

## Placement and reuse

In this layout:

- Pages compose their own feature code and shared modules. Never import from another page or segment's `_components/`, `_hook/`, or `_test/`. Shared code must not import page internals. Keep pure business rules independent of React.
- Start page-specific components and hooks in `_components/` and `_hook/`. Promote them to `src/components/` and `src/lib/hook/` only when a second page needs them.
- Give each exported page-local subcomponent its own file in `_components/`.
- Put `*.test.ts(x)` in the nearest `_test/`, e.g. `src/pages/<page>/_test/`, `src/components/_test/`, `src/api/_test/`, or `src/lib/helper/_test/`. Reserve `src/test/` for global setup, the shared `render` helper, and cross-page mocks and fixtures.
