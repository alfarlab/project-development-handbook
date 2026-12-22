# Backend Project Prompt

Build only the requested backend behavior. This reference applies across languages and frameworks. Use the selected language reference for language standards and the architecture reference for file placement and dependency boundaries. Follow existing conventions where they meet these standards; do not restructure unrelated code.

## Coding behavior

- Inspect relevant handlers, domain logic, persistence, and tests before editing. Reuse established services and utilities when suitable. Prefer concrete implementations; add abstractions only for a real need such as substitution, external dependency isolation, or a stable shared contract. The number of similar implementations is a signal, not a rule.
- Keep transport, business rules, and persistence concerns separate where their responsibilities differ. Make failures explicit and map them at the boundary that owns the external contract.
- Reuse a persistence model as an API response only when shape, sensitivity, and lifecycle match. Use separate models when contracts, validation, or versioning differ. Leave sensitive fields out of response models.
- Avoid unrelated changes, unnecessary dependencies, and speculative scaffolding. Follow existing migration and generated-code workflows.

## Security and API boundaries

- Validate and normalize untrusted input on the server before use. Separate parsing and format checks from business rules. Limit request bodies, uploads, and collections, and validate and bound pagination, sorting, and filtering. Never pass raw input to SQL, commands, filesystem paths, or templates without safeguards appropriate to that boundary.
- Authenticate identity and authorize actions separately. Apply least privilege and verify role, permission, ownership, and tenant scope on relevant access. Do not trust unchecked client claims or treat unguessable IDs as authorization.
- Never commit credentials or log passwords, tokens, keys, or sensitive payloads. Where the backend stores passwords, use an established password-hashing algorithm with workload-appropriate cost, not a general-purpose fast hash.
- Return appropriate HTTP statuses and a consistent response contract without exposing stack traces or internal error details. Do not add a generic wrapper without a concrete benefit. Define a versioning policy when the contract must evolve independently.

## Data integrity and external calls

- Use bound parameters for SQL values. Select only needed columns, avoid unintended N+1 access, and keep migrations versioned and reproducible. Keep complex business rules out of queries written solely to save code.
- Use constraints and transactions where needed for data integrity. Have the use case or service that owns the operation start the transaction and pass it to the related data operations. Commit only after required steps succeed; roll back on failure. Keep the transaction short and avoid external calls inside it unless justified and time-bounded.
- Set explicit timeouts for external calls and database operations that can wait. Bound server request and background job execution. Retry only when safe, with a limit and backoff and jitter where appropriate. Make repeatable client, webhook, and queue operations idempotent where needed. For external effects that cannot share a database transaction, consider idempotency, an outbox, or compensation as the workflow requires.

## Observability and operations

- Use structured logs and correlation IDs for important requests, data operations, and jobs. Skip large or sensitive fields when instrumenting; redact sensitive values before writing logs or returning errors. Use JSON logs when the production platform benefits from them.
- Parse configuration into explicit values, distinguish required and optional settings, and fail at startup if required settings are invalid. Avoid reading environment variables repeatedly from business logic or including secrets in printable configuration.
- Handle termination signals such as `SIGTERM` and `SIGINT` where supported. Stop accepting new work, drain active requests within a deadline, stop workers, and release resources. Set connection pool and concurrency limits, including for queue consumers, based on workload and deployment capacity.

## Testing and enforcement

- Test behavior according to risk. Use unit tests for meaningful rules, transformations, state transitions, and error mapping. Use integration tests for important queries, migrations, transactions, access controls, API contracts, and external adapters as applicable. Cover success and important failures for data-changing or critical flows.
- Keep tests independent of execution order and isolate shared state and test data. Clean up resources. Mock only boundaries that need isolation; provide real backing services in CI when integration tests require them.
- Run focused tests for changed behavior, then applicable formatting, lint, type, and test commands defined by the repository. Enforce automatable rules in CI. Review boundaries, data integrity, failure behavior, diagnostics, and test coverage in the diff where relevant.
- **MUST** is required; **SHOULD** is the expected default unless justified; **MAY** is optional. For a deviation, explain why the default does not fit, keep the scope narrow, and document decisions affecting multiple modules or teams. Revisit the decision if its context changes. Do not weaken checks to bypass a local issue.
- Report checks run and exact blockers for checks that could not run. Summarize changed files and actual outcomes. Do not commit or push unless explicitly requested.
