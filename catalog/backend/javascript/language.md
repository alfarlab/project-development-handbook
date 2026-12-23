# JavaScript coding reference

Use this reference for backend JavaScript code. Follow the project guidance in `SKILL.md` and the selected framework and architecture references for responsibilities and boundaries.

## Coding rules

- Prefer clear, direct code over clever coercions or compressed expressions. Use `const` by default and `let` only when reassignment is needed; avoid `var` in new code.
- Validate and normalize values at trust boundaries. JavaScript does not enforce declared data shapes, so check external data before relying on properties or types.
- Handle missing values deliberately. Use strict equality (`===`/`!==`) and avoid implicit conversions when they obscure intent.
- Keep functions focused and side effects visible. Avoid shared mutable state unless required by existing behavior.
- Handle asynchronous failures explicitly. Await promises when their result or failure matters; do not leave rejected promises unobserved or swallow errors.
- Avoid unnecessary dependencies and abstractions. Reuse existing project utilities and conventions.

## Imports and modules

- Follow the repository's configured module system. Use ESM or CommonJS consistently with neighboring files and project tooling; do not introduce a mixed module style.
- Import only used values. Keep module initialization free of avoidable side effects, and expose only the module's intended public API.
- Follow existing file-extension and path-alias conventions required by the runtime or build tools. Do not invent aliases.

## Tests and verification

- Inspect nearby tests and follow the repository's existing test style. Add or update tests for changed behavior, including invalid inputs, edge cases, and asynchronous failures where relevant.
- Use the project's documented commands and scripts first. Run the narrow relevant test, then applicable lint or build commands when available.
- If no project command exists, use installed tooling rather than adding a dependency. Report commands run and any checks that could not run.
- Treat test, lint, and build failures as real findings. Do not weaken checks or suppress diagnostics to make verification pass.
