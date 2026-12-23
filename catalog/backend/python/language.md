# Python coding reference

Use this reference for backend Python code. Follow the project guidance in `SKILL.md` and the selected framework and architecture references for responsibilities and boundaries.

## Coding rules

- Follow the Python version and style already established by the project. Use descriptive names and straightforward control flow; avoid clever metaprogramming when ordinary functions suffice.
- Add type annotations to public functions and non-obvious data structures. Use standard collection types and precise return types; do not use `Any` as a shortcut around unclear contracts.
- Validate external input before use and make invalid states explicit. Handle expected failures specifically; preserve useful context and let unexpected failures remain visible.
- Use context managers for resources that need cleanup. Keep mutable state local and avoid mutable default arguments.
- Keep functions focused, document non-obvious behavior, and avoid unnecessary dependencies or abstractions. Reuse existing project utilities and conventions.

## Imports and modules

- Follow the project's package layout and import conventions. Prefer absolute imports within the package when consistent with the repository; use relative imports only where established.
- Group standard-library, third-party, and project imports according to existing style. Import only names the module uses.
- Keep module-level work lightweight and free of avoidable side effects. Expose only intended public names; prefix implementation details with `_` when appropriate.

## Tests and verification

- Inspect nearby tests and follow the repository's existing test style. Add or update tests for changed behavior, including invalid input, edge cases, and expected failures.
- Use the project's documented commands and scripts first. Run the narrow relevant test, then applicable type-check, lint, or build commands when available.
- If no project command exists, use installed tooling rather than adding a dependency. Report commands run and any checks that could not run.
- Treat test, type-check, lint, and build failures as real findings. Do not weaken checks or suppress diagnostics to make verification pass.
