# TypeScript coding reference

Use this reference for backend TypeScript code. Follow the project guidance in `SKILL.md` and the selected framework and architecture references for responsibilities and boundaries.

## Coding rules

- Keep types precise at module boundaries. Prefer inferred local types; add explicit types to exported APIs, public class members, and values whose intent is not clear from context.
- Model valid states directly with discriminated unions and literal types. Avoid `any`; use `unknown` for untrusted or not-yet-narrowed values, then validate or narrow before use.
- Prefer immutable bindings (`const`, `readonly`) unless reassignment is required. Keep functions small, focused, and explicit about side effects.
- Handle nullable values deliberately. Do not silence type errors with casts or non-null assertions unless an established invariant proves the value exists; keep that proof close to the assertion.
- Preserve useful error context when handling failures. Do not catch and discard errors or return success-shaped values after failure.
- Avoid unnecessary dependencies and abstractions. Reuse existing project utilities and conventions.

## Imports and modules

- Follow the repository's module system and import conventions. Do not mix ESM and CommonJS in a module unless project tooling explicitly requires it.
- Import only what the module uses. Prefer named imports where they make dependencies clear; preserve established barrel-import conventions when present.
- Keep module initialization free of avoidable side effects. Export a narrow, stable public surface and keep implementation details private.
- Use project path aliases only when configured and already used by neighboring code.

## Tests and verification

- Inspect nearby tests and follow the repository's existing test style. Add or update tests for changed behavior, especially boundary cases and failure paths; avoid tests that only restate implementation details.
- Use the project's documented commands and scripts first. Run the narrow relevant test, then applicable type-check, lint, or build commands when available.
- If no project command exists, use installed tooling rather than adding a dependency. Report commands run and any checks that could not run.
- Treat type-check, test, lint, and build failures as real findings. Do not weaken checks or suppress diagnostics to make verification pass.
