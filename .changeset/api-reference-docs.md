---
'@b-jones-rfd/tea-set': patch
---

Every export now has full JSDoc, so editor hovers and the API reference show parameters, return values and an example.

- **JSDoc.** Every export and every namespace member (`Maybe.map`, `Task.attempt`, …) has `@param`, `@returns` and an `@example`. The reference groups them by module.
- **Laws.** The `Maybe`, `Result`, `RemoteData` and `Task` docs state which functor and monad laws `map`, `mapError` and `andThen` obey. Property-based tests check them.
- **README** follows the standard layout: Requirements (Node 22.12, Baseline browsers, the TypeScript window), one Usage section per module, API tables per module, and up-to-date runtime error semantics.
