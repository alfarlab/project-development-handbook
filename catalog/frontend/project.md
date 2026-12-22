# Frontend Project Prompt

Build only the requested behavior. This standard and the selected language, framework, and architecture references apply to new and touched frontend files, not backend code. Reuse existing patterns that meet the standard. Where existing code conflicts, follow the standard for touched files and flag the conflict in review. Do not restructure unrelated code. Paths under `src/` and frontend commands are relative to the frontend package unless noted otherwise.

## Coding behavior

- Inspect relevant existing UI, state, routing, and API patterns before editing. Reuse established components and utilities when suitable; do not duplicate them or introduce abstractions for one use.
- Keep presentation, state, and effects as simple as the behavior allows. Keep data access behind the repository's existing client or integration boundary.
- Handle loading, empty, success, and error states where applicable. Validate user input at the UI boundary.
- Avoid unrelated changes, new dependencies, scaffolding, and speculative flexibility. Never hand-edit generated code; follow the repository's generation workflow when required.

## Accessibility

- Use semantic HTML. Use `<button>` for actions and `<a>` for navigation instead of clickable `<div>`s. Use ARIA only when native semantics are insufficient.
- All interactive elements must work by keyboard and have a visible focus indicator.
- Give images an `alt` attribute (empty for decorative images) and associate a `<label>` with each form control.

## Testing

- Test behavior, not implementation. Query UI by role and accessible name. Name tests after visible outcomes. Avoid CSS-class assertions and markup snapshots unless the snapshot itself is the contract.
- Add a regression test for every bug fix. Cover main paths and error states for every new component or feature. Run accessibility checks against key user-facing surfaces when adding or changing interactive UI.

## Enforcement and hand-off

- Before hand-off, run focused tests and applicable type, format, and lint checks using the project's scripts. Run the full suite before merge, and run a build when routes, build configuration, environment, or dependencies change.
- If the project generates a REST contract and SDK, check both for drift on contract or codegen changes. Each check must fail on differences without rewriting committed outputs.
- For UI changes, verify responsive and interaction behavior in the available browser or project checks. Report checks that could not run and their exact blocker.
- Review naming, placement and reuse, styling, type safety, derived state, semantic HTML and accessibility, generated API access and types, and tests in the diff, as applicable. Missing automation does not relax the standard; enforce it in review.
- Exceptions require an inline justification and reviewer approval. If the rule is wrong, update the standard instead. Never disable checks, comment out tests, or weaken types to get a passing result.
- Summarize changed files and actual verification outcomes. Do not claim a check passed unless it ran successfully. Do not commit or push unless explicitly requested.
