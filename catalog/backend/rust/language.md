# Rust coding reference

Use this reference for Rust backend code regardless of framework. Follow the project guidance in `SKILL.md` for shared backend practices and the selected architecture reference for file placement, dependency boundaries, and stack-specific examples.

## Coding rules

- Follow the repository's Rust edition, toolchain, and Cargo conventions. Prefer concrete types and ordinary functions. Add traits or generic bounds when they clarify a contract or enable real substitution. Use established derive or ecosystem macros when helpful; do not write macros to save a few lines.
- Keep items private by default. Use `pub(super)` for parent-only access and `pub(crate)` only when the whole crate needs access. Reserve `pub` for the intended public API. Name types and functions for their roles and behavior; use newtypes for IDs that are easy to mix up, with private fields when constructors enforce invariants.

## Ownership and asynchronous work

- Use owned data such as `String` for values that must outlive the caller, and borrows such as `&str` or slices for read-only local inputs. Use `Arc<T>` when tasks or components need shared ownership. Prefer owned data over complex lifetimes when it makes long-lived or async values easier to reason about.
- Clone only when independent ownership is needed. Consider size, frequency, and hot paths; avoid both repeated large clones and complicated borrowing with no useful benefit.
- Keep blocking I/O and heavy CPU work off executor threads. On Tokio, use `tokio::task::spawn_blocking` as appropriate and cap concurrency for costly jobs. Do not hold a `std::sync::MutexGuard` across `.await`; use an async lock only when a lock genuinely must span an await.

## Errors and diagnostics

- Use `Result` for expected failures and `Option` for meaningful absence. Do not panic on untrusted input or expected runtime failures. Preserve error context and map errors at the boundary that owns the response.
- Use typed errors when callers need to distinguish failure cases; derive them with `thiserror` where that crate is already used. Use `From` for direct conversions and an explicit `match` when mapping needs context or a decision. Do not create an error enum without a meaningful distinction.
- Where used, keep `anyhow` at bootstrap, tasks, or internal application boundaries that do not need a stable error contract. Do not expose `anyhow::Error` from public domain functions or fields.
- Use the project's structured logging implementation, typically `tracing` in Rust, instead of `println!`, `eprintln!`, or `dbg!` on production paths. In `#[tracing::instrument]`, skip sensitive or large arguments and add only useful, safe fields.

## Formatting, linting, and tests

CI MUST check formatting and SHOULD run lint and tests. Use the repository's documented commands or this local and CI baseline from the crate or workspace root:

```sh
cargo fmt --all -- --check
cargo clippy --workspace --all-targets -- -D warnings
cargo test --workspace
```

Omit `--workspace` for a standalone crate if needed. Test each supported feature combination explicitly; do not use `--all-features` as the baseline when features are mutually exclusive.

For new workspaces, configure lints centrally in the root `Cargo.toml`:

```toml
[workspace.lints.rust]
unsafe_code = "forbid"

[workspace.lints.clippy]
unwrap_used = "deny"
expect_used = "deny"
panic = "deny"
todo = "deny"
dbg_macro = "deny"
print_stdout = "deny"
print_stderr = "deny"
```

Each member crate opts in with `[lints]` and `workspace = true`. For a standalone crate, use `[lints.rust]` and `[lints.clippy]` in the package manifest. Respect existing lint configuration; do not weaken it to pass checks.

- Keep lint exceptions at the narrowest scope with a reason. `expect()` can be appropriate for fatal startup failures if the message explains the cause. `unwrap()` and `expect()` can be appropriate in tests or examples where the condition is deliberate. Use a local `#[allow(...)]` only when the lint level permits it; do not relax workspace policy for one case.
- Follow existing unit and integration test conventions and test changed behavior, invalid inputs, and expected failures. Report checks that could not run.
