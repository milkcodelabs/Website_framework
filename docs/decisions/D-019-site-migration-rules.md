# D-019: How existing sites are migrated

- Status: Proposed
- Date: 2026-12-04
- Decided by: Claude during the SEF migration (Michael to confirm)

## Context
Builds on D-017 (migrated sites live in `sites/` until packages are published) and D-018 (self-hosted fonts),
both logged by the notary migration.

Existing hand-written sites must keep their look and URLs working while all visible text becomes editable (R2) and
statistics stay cookieless (R5).

## Decision
- **Original folder is read-only.** Files are copied out, never changed in place (Michael, 2026-12-04).
- **Design is copied as is**: CSS, images, JS behaviour. Pixel comparison against the original must show no layout change.
- **Every visible text becomes an `<Editable>`**; nav and footer texts are `global`. Headings, labels and buttons are
  `plain`; paragraphs allow bold/italic/links (D-008).
- **Not editable**: link targets, images/alt texts, page `<title>`/description, and values that must match a link
  (email, phone, Instagram handle shown in contact cards and footer).
- **URLs** move to the framework's directory style (`/about/`); every old `*.html` URL gets a 301 redirect in `firebase.json`.
- **Fonts are self-hosted** (`@fontsource/*`) instead of Google Fonts, so visitors' IPs are not sent to Google (R5 spirit).
- **Same Firebase project** as before when the site already has one (D-006); Firestore is added in eur3 (D-010).
- A smoke test per migrated site runs against the emulators (redirects, no cookies, edit + live overlay).

## Consequences
- The sanitiser drops classes and `target`/`data-*` on links inside editable text, so per-site CSS/JS must not depend on
  them (see gotchas).
