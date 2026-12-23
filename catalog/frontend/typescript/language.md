# TypeScript coding reference

Use this reference for frontend TypeScript code. Follow the project guidance in `SKILL.md` and the selected framework and architecture references for responsibilities and boundaries.

## Naming

| Item | Convention | Example |
| --- | --- | --- |
| JSX component file | `PascalCase.tsx`, except page entries | `ProjectHeader.tsx` |
| Non-component source file | `kebab-case.ts` | `format-date.ts` |
| Custom hook file (when using hooks) | `use-*.ts` in `kebab-case` | `use-search-filter.ts` |
| Test file | `<name>.test.ts(x)`, matching the subject | `ProjectHeader.test.tsx`, `use-search-filter.test.ts` |
| Class, type, interface | `PascalCase` | `DateFormatter`, `ProjectSummary` |
| Component props type | `<Component>Props` | `ProjectHeaderProps` |
| Function, variable | `camelCase` | `loadProject`, `projectCount` |
| Immutable module-level constant | `UPPER_SNAKE_CASE` | `MAX_RETRY_COUNT` |

Use `UPPER_SNAKE_CASE` for fixed runtime values such as limits, keys, regexes, and fixed config, not values derived during render. Non-component source files use `.ts` even if they import JSX framework types. Use `.test.tsx` for tests that render JSX.

## Coding rules

- Keep types precise at module boundaries. Prefer inferred local types; add explicit types to exported APIs, public class members, and values whose intent is not clear from context.
- Model valid states directly with discriminated unions and literal types. Never use `any`; use `unknown` with narrowing or proper generics.
- Prefer `type` for props and unions; use `interface` only for declaration merging or a class extension contract.
- When the project generates a REST SDK, use its generated response and DTO types. Do not redefine wire types by hand.
- Prefer immutable bindings (`const`, `readonly`) unless reassignment is required. Keep functions small, focused, and explicit about side effects.
- Handle nullable values deliberately. Do not silence type errors with casts or non-null assertions unless an established invariant proves the value exists; keep that proof close to the assertion.
- Preserve useful error context when handling failures. Do not catch and discard errors or return success-shaped values after failure.
- Avoid unnecessary dependencies and abstractions. Reuse existing project utilities and conventions.

## Imports and modules

- Follow the repository's module system and import conventions. Do not mix ESM and CommonJS in a module unless project tooling explicitly requires it.
- Import only what the module uses. Prefer named imports where they make dependencies clear. Use explicit named exports, not `export *` barrels.
- Keep module initialization free of avoidable side effects. `export` controls visibility; use `_` prefixes on identifiers only for intentionally unused parameters per ESLint rules. Export a narrow, stable public surface and keep implementation details private.
- Use project path aliases only when configured and already used by neighboring code.

## Tests and verification

- Inspect nearby tests and follow the repository's existing test style. Add or update tests for changed behavior, especially boundary cases and failure paths; avoid tests that only restate implementation details.
- Use the project's documented commands and scripts first. Run the narrow relevant test, then applicable type-check, lint, or build commands when available.
- If no project command exists, use installed tooling rather than adding a dependency. Report commands run and any checks that could not run.
- Treat type-check, test, lint, and build failures as real findings. Do not weaken checks or suppress diagnostics to make verification pass.
