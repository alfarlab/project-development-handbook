# Rust coding reference

Use this reference for backend Rust code. Follow the selected architecture guide for file placement, dependency boundaries, and any stack-specific standards.

## Coding rules

- Follow the repository's Rust edition, toolchain, and Cargo conventions. Prefer concrete types and ordinary functions before introducing traits or macros.
- Use borrowed values when the caller retains ownership. Clone only when a value needs independent ownership and the cost is justified.
- Use `Result` for expected failures and `Option` for meaningful absence. Preserve error context and map errors at the appropriate boundary. Do not panic on untrusted input or expected runtime failures.
- Keep modules private by default and expose only what callers need. Keep blocking I/O and heavy CPU work off async executor threads.

## Tests and verification

- Add focused tests for changed behavior, including invalid input and expected failures. Follow existing unit and integration test conventions.
- Run the repository's documented formatting, lint, and test commands. If none are documented, use `cargo fmt --all -- --check`, `cargo clippy --workspace --all-targets -- -D warnings`, and `cargo test --workspace` from the crate or workspace root. Test supported feature combinations when relevant.
- Report any check that could not run. Do not weaken lint or test settings to make verification pass.
