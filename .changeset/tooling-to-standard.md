---
'@b-jones-rfd/tea-set': minor
---

Runs on Node 22.12 and later, is MIT licensed, and is tested in browsers.

- **Node 22.12 and later.** `engines.node` is now `>=22.12.0` (was `>=24`). CI tests 22.12.0 and the latest 22, 24 and 26.
- **License** is now MIT. Versions before 2.1.0 stay Apache-2.0.
- **`exports` uses the `default` condition** instead of `import`, so a CommonJS caller on Node 22.12+ can `require()` the package.
- **Browsers.** The test suite now also runs in Chromium and WebKit in CI.
- **TypeScript floor.** The published declarations are checked against TypeScript 5.8, the oldest release inside the two-year support window.
