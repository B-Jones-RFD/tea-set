# @b-jones-rfd/tea-set

## 2.1.1

### Patch Changes

- bb81333: Every export now has full JSDoc, so editor hovers and the API reference show parameters, return values and an example.

  - **JSDoc.** Every export and every namespace member (`Maybe.map`, `Task.attempt`, …) has `@param`, `@returns` and an `@example`. The reference groups them by module.
  - **Laws.** The `Maybe`, `Result`, `RemoteData` and `Task` docs state which functor and monad laws `map`, `mapError` and `andThen` obey. Property-based tests check them.
  - **README** follows the standard layout: Requirements (Node 22.12, Baseline browsers, the TypeScript window), one Usage section per module, API tables per module, and up-to-date runtime error semantics.

## 2.1.0

### Minor Changes

- c957e78: Runs on Node 22.12 and later, is MIT licensed, and is tested in browsers.

  - **Node 22.12 and later.** `engines.node` is now `>=22.12.0` (was `>=24`). CI tests 22.12.0 and the latest 22, 24 and 26.
  - **License** is now MIT. Versions before 2.1.0 stay Apache-2.0.
  - **`exports` uses the `default` condition** instead of `import`, so a CommonJS caller on Node 22.12+ can `require()` the package.
  - **Browsers.** The test suite now also runs in Chromium and WebKit in CI.
  - **TypeScript floor.** The published declarations are checked against TypeScript 5.8, the oldest release inside the two-year support window.

### Patch Changes

- e41a057: `stop()` now tears down every subscription when one teardown throws, and the docs say what happens when your code throws.

  - **`stop()` no longer leaks subscriptions.** If a teardown throws, the others still run. The error goes to `onError`, or without it the first one is rethrown after all teardowns. Before, the first throwing teardown left the rest running.
  - **`assertNever` always throws its own error.** A cyclic or `BigInt` value no longer makes it throw a `TypeError` from `JSON.stringify` instead of `Unhandled variant: …`.
  - **Docs.** The `Task` type, `ErrorStep`, `onError` and the `Maybe`, `Result`, `RemoteData` and `Task` namespaces now say what happens when a function you pass in throws. `assertNever` and `runCmd` carry `@throws`.

## 2.0.0

### Major Changes

- 7660f66: Revision 2 of the api

## 1.0.1

### Patch Changes

- b4e8fcc: Test updated publishing config

## 1.0.0

### Major Changes

- 8618462: Initial implementation

## 0.0.2

### Patch Changes

- 6576d8a: Build pipeline setup
