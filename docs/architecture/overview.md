# Architecture overview (living document)

Last updated: 2026-12-06. Requirements: [requirements.md](../context/requirements.md). Why things are this way: [decision log](../decisions/README.md).

## Packages

| Package | Role | Runs where |
|---------|------|-----------|
| `packages/core` (`@wf/core`) | Interfaces (`ContentStore`, `AnalyticsSource`, `AuthProvider`), text model, sanitiser, analytics schema, rollups, `SiteConfig` | everywhere |
| `packages/firebase` (`@wf/firebase`) | The only Firebase-specific code: `rest` (visitors, no SDK), `client` (editors, SDK), `admin` (panel, Admin SDK), `firestore.rules` | browser / Node |
| `packages/runtime` (`@wf/runtime`) | Visitor script: live text overlay + cookieless analytics. No storage access. | every page |
| `packages/editor` (`@wf/editor`) | Lazy in-place editor (login, edit, bold/italic/link, save, history/undo), Greek + English UI | editors only |
| `packages/dashboard` (`@wf/dashboard`) | `/admin` statistics dashboard | editors only |
| `packages/astro` (`@wf/astro`) | Astro integration, `<Editable>`, `<WfHead>`, injected `/admin` route, build-time text baking | build |
| `apps/overview-panel` (`@wf/overview-panel`) | `wf-panel` CLI: daily collect, local UI, notifications, editor management | Michael's PC |
| `templates/starter-site` | Copy this to start a new site (D-005) | — |
| `sites/notary` | Paraskevi Apostolou notary site, migrated from a standalone Astro site (D-017, D-018) | Firebase Hosting |
| `sites/sef` | Shaping Education Forum, migrated from static HTML (D-017, D-019) | Firebase Hosting |
| `scripts/standalone.mjs` | Copies `sites/<name>` into its own folder that links the framework from a `framework/` clone (D-020) | Michael's PC |
| `e2e` | Browser end-to-end test against the emulators (`test`: starter, `test:sef`: SEF smoke test), and `pnpm demo` (`e2e/demo.mjs`): local demo with seeded editors and the panel, data in `.demo/` | CI / dev |

## Data model (Firestore, one project per site)

```
pages/{locale}__{pageId}            public read; editors write (version must be +1, updatedBy = signed-in uid, D-023)
  { locale, pageId, version, texts: { key: html }, updatedAt, updatedBy }
  revisions/{auto}                  editors read/create; immutable
    { locale, pageId, version, changes: { key: { from, to } }, at, by }
editors/{uid}                       { email, role: 'owner' | 'editor' }   written only by Admin SDK (wf-panel invite);
                                    the token email must equal `email` (D-021)
analytics_events/{auto}             public create (whitelisted fields, character limits, date within -2..+1 days, D-022),
                                    editors read; deleted after 7 days once rolled up
analytics_daily/{YYYY-MM-DD}        DailyRollup; written by the panel; editors read
```
`pageId` comes from the URL without the locale prefix (`/en/about/` → `about`, `/` → `home`).
`_global` holds texts shared by all pages (nav, footer). An empty text value means "use the default text from code".

## Request flow per page view (visitor)

1. Static HTML from Firebase Hosting with texts baked at build time (D-004) and a JSON config block.
2. Visitor script (~6 KB gzip incl. shared code) → Firestore REST: read `pages/{locale}__{page}` and `…___global`
   (2 reads), apply texts newer than the baked version.
3. One `pageview` event write, one `engagement` write when the page is hidden. Bots and webdriver are skipped.
No cookies, no localStorage/sessionStorage, no IP, no fingerprint (verified in the e2e test).

## Editor flow
`https://site/#edit` → editor chunk + Firebase SDK load lazily (~170 KB gzip, editors only) → sign in →
`[data-edit]` elements become editable → Save runs a transaction (page doc + revision) → visitors see it on next load.

## Overview panel flow
Task Scheduler → `wf-panel collect` → for each site: uptime, TLS expiry, crawl + broken links, rollup of finished
days, stats, last edit per page, missing translations, editors, quota estimate → SQLite snapshot → Windows toast if
anything needs attention. `wf-panel serve` shows it on http://localhost:4800.

## Measured (2026-12-04, starter site)
- Visitor JS: 0.35 KB entry + 5.4 KB shared chunk (gzip). Editor/dashboard chunks and Firebase SDK load only for editors.
- Tests (2026-12-06): 35 unit, 18 emulator (rules + adapters + invite), 6-step browser e2e. All passing.

## Not built yet / next steps
- Triggering the rebuild from the panel (postponed by Michael, D-011). Rebuild is manual: `pnpm deploy` in the site.
- Package publishing for separate site repos (D-005): decide npm vs GitHub Packages when the first real site starts.
- Cloud Monitoring API for exact quota usage (currently estimated).
- Optional Blaze add-ons (IP country, server-side collection) per D-002.
