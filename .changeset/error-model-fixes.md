---
'@b-jones-rfd/tea-set': patch
---

`stop()` now tears down every subscription when one teardown throws, and the docs say what happens when your code throws.

- **`stop()` no longer leaks subscriptions.** If a teardown throws, the others still run. The error goes to `onError`, or without it the first one is rethrown after all teardowns. Before, the first throwing teardown left the rest running.
- **`assertNever` always throws its own error.** A cyclic or `BigInt` value no longer makes it throw a `TypeError` from `JSON.stringify` instead of `Unhandled variant: …`.
- **Docs.** The `Task` type, `ErrorStep`, `onError` and the `Maybe`, `Result`, `RemoteData` and `Task` namespaces now say what happens when a function you pass in throws. `assertNever` and `runCmd` carry `@throws`.
