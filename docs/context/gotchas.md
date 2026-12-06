# Gotchas and verified facts

Each entry: what, when verified, source.

- **Cloud Functions and Cloud Storage are not available on Spark** (2026-12-04, firebase.google.com/pricing). Hence no server code and no image uploads in the core (D-002).
- **Firestore location is permanent** per database (2026-12-04). Choose eur3 at creation (D-010).
- **App Check with reCAPTCHA sets cookies**, so it is not used for analytics abuse protection (2026-12-04). Rules validation is the protection.
- **Reading localStorage counts as accessing the visitor's device** under ePrivacy Art. 5(3); the runtime never does it (D-013).
- **Headless browsers are filtered** by the runtime (`isBot` + `navigator.webdriver`). The e2e test launches Chromium with automation flags disabled and a normal UA to be counted.
- **Firestore REST returns 404 for page docs that were never edited.** This shows as a console 404 for visitors on such pages; harmless.
- **Firebase Auth email/password allows anyone to create an account** from the client SDK; that is harmless here because every permission requires an `editors/{uid}` doc that only the Admin SDK can write.
- **Astro 7** (2026-12-04): Vite 8 / Rolldown, Rust compiler is strict about invalid HTML. The integration does not set `i18n`; sites use `i18nFor(site)` from `@wf/astro`.
- **`node:sqlite`** needs Node ≥ 22.13 and prints an ExperimentalWarning on Node 22 (D-015).
- **TypeScript is pinned to 6.0.x**; 7.x (native compiler) was available but not adopted yet.
- **Spark quota exceeded** means the product stops until reset (daily for Firestore/Hosting transfer), never a bill.
- **The Firestore emulator needs Java 21+** (2026-12-06, firebase-tools 15.38 prints "no longer supports Java version before 21").
- **A site must depend on `@wf/firebase` directly** (2026-12-06). `firebase.json` points at `node_modules/@wf/firebase/firestore.rules`; without the dependency the emulator silently ran with open rules and `firebase deploy` would fail. Fixed in the starter site.
- **`astro preview` survives being killed by its parent** (2026-12-06): it ends up orphaned and keeps the port. `pnpm demo` serves `dist/` with its own small static server instead.
- **`VAR=1 cmd` in package scripts fails on Windows**; use `cross-env` (2026-12-06).
- **`e2e` needs `playwright` installed separately** (not a dependency); the cloud sessions have it preinstalled.
