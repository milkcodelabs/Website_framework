# Gotchas and verified facts

Each entry: what, when verified, source.

- **Cloud Functions and Cloud Storage are not available on Spark** (2026-12-04, firebase.google.com/pricing). Hence no server code and no image uploads in the core (D-002).
- **Firestore location is permanent** per database (2026-12-04). Choose eur3 at creation (D-010).
- **App Check with reCAPTCHA sets cookies**, so it is not used for analytics abuse protection (2026-12-04). Rules validation is the protection.
- **Reading localStorage counts as accessing the visitor's device** under ePrivacy Art. 5(3); the runtime never does it (D-013).
- **Headless browsers are filtered** by the runtime (`isBot` + `navigator.webdriver`). The e2e test launches Chromium with automation flags disabled and a normal UA to be counted.
- **Firestore REST returns 404 for page docs that were never edited.** This shows as a console 404 for visitors on such pages; harmless.
- **Firebase Auth email/password allows anyone to create an account** with any email, using the public API key (corrected 2026-12-06, security audit). It is *not* harmless: an attacker who registers a client's email before the invite used to inherit the editor role. `inviteEditor` now replaces any account that is not already an editor, and the rules require the token email to match `editors/{uid}.email` (D-021).
- **Firestore rejects field names matching `__.*__`** ("field name '__x__' is reserved", emulator 1.22, 2026-12-06). Never use visitor-supplied values as raw map keys; `safeKey()` in `rollup.ts` prefixes them with `~` (D-022).
- **PowerShell treats typographic quotes (U+2018-U+201B) as string delimiters**, so escaping only `'` is not enough. Pass untrusted text to PowerShell through environment variables (D-022, 2026-12-06).
- **Analytics writes cannot be rate-limited on Spark** (2026-12-06). ~20k anonymous requests use the day's 20k free writes, and editors cannot save until the reset. Rules limit what is written, not how often (D-022).
- **Astro 7** (2026-12-04): Vite 8 / Rolldown, Rust compiler is strict about invalid HTML. The integration does not set `i18n`; sites use `i18nFor(site)` from `@wf/astro`.
- **`node:sqlite`** needs Node ≥ 22.13 and prints an ExperimentalWarning on Node 22 (D-015).
- **TypeScript is pinned to 6.0.x**; 7.x (native compiler) was available but not adopted yet.
- **Spark quota exceeded** means the product stops until reset (daily for Firestore/Hosting transfer), never a bill.
- **Links inside editable text lose `class`, `target` and `data-*`** (sanitiser, D-008) (2026-12-04, SEF migration). Style them by
  context or `href` (e.g. `[data-edit] a[href^="https://…"]`) and add behaviour with a delegated click handler.
- **Editable wraps text in spans**, so CSS like `.hero__meta span { … }` written for one decorative span now hits the text too.
  Narrow such selectors when migrating (2026-12-04).
- **Editable default text: source whitespace collapses** (fixed 2026-12-04). Before, line breaks from code formatting in a
  `plain` Editable became `<br>`. Use an explicit `<br />` for a line break.
- **Firebase Hosting emulator** serves `dist/` with the real `firebase.json`, so redirects and headers can be tested locally
  (`--only hosting`, port set in `emulators.hosting`) (2026-12-04).
- **The Firestore emulator needs Java 21+** (2026-12-06, firebase-tools 15.38 prints "no longer supports Java version before 21").
- **A site must depend on `@wf/firebase` directly** (2026-12-06). `firebase.json` points at `node_modules/@wf/firebase/firestore.rules`; without the dependency the emulator silently ran with open rules and `firebase deploy` would fail. Fixed in the starter site.
- **`astro preview` survives being killed by its parent** (2026-12-06): it ends up orphaned and keeps the port. `pnpm demo` serves `dist/` with its own small static server instead.
- **`VAR=1 cmd` in package scripts fails on Windows**; use `cross-env` (2026-12-06).
- **`e2e` needs `playwright` installed separately** (not a dependency); the cloud sessions have it preinstalled.
- **Filename case matters on Linux builds, not on Windows** (2026-12-04, notary migration). `import x from './office1.jpg'` for `office1.JPG`, or `Button.astro` for `button.astro`, builds on Michael's PC and fails in CI/Linux. Rename to the exact case when migrating.
- **Google Fonts via fonts.googleapis.com sends visitor IPs to Google** (2026-12-04). LG München I (3 O 17493/20, 2022) found this needs consent. Self-host fonts (D-018).
- **Tailwind v4 utilities are in a CSS layer**, so an unlayered `<style is:global> body { font-family … }` beats a `font-serif` class on `<body>` (2026-12-04, notary site: body is Inter, only headings with `font-serif` use the serif stack; the Playfair Display font it loaded was unused).
- **Editable text inside attributes** (placeholders, `alt`, `<title>`, meta description) cannot be edited in place; keep those in code per locale.
