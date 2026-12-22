# React Framework Prompt

Keep the repository's existing React setup, routing, and data-fetching conventions. Use the selected architecture guide when there is no established home for the code. Do not move existing files just to match it.

## React coding rules

- Render components through JSX. Keep renders pure and treat props and state as immutable. Call ordinary Hooks at the top level of function components or custom Hooks, before early returns.
- Keep state in the smallest owner that needs it. Lift it to the nearest common parent when components need to coordinate. Derive values during render instead of storing synchronized copies in state.
- Run user-triggered work in event handlers. Use Effects to synchronize with external systems; include reactive dependencies and clean up subscriptions, timers, or connections when needed.
- Keep reusable stateful logic in custom Hooks when it has a clear purpose. Do not add a global store, provider, or new library by default.

References: [Rules of React](https://react.dev/reference/rules), [You Might Not Need an Effect](https://react.dev/learn/you-might-not-need-an-effect).
