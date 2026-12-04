# Architecture proposal (v1, 2026-12-04)

Status: **Proposed, waiting for Michael's choices.** Each open choice is listed in
[Decisions to make](#decisions-to-make) and mirrored as `Proposed` in the [decision log](../decisions/README.md).

## TL;DR

Static sites built with **Astro + TypeScript**, deployed to **Firebase Hosting on the free Spark plan**.
Editable text and analytics events live in **Cloud Firestore**, editors sign in with **Firebase Auth**.
Public visitors never load the Firebase SDK: they get a ~3 KB script that reads page text and
sends one analytics event through the Firestore REST API. Editors lazily load the full editor and dashboard.
A **local Node app** on Michael's PC (scheduled daily by Windows Task Scheduler) pulls every site's
stats and edit history via the Firebase Admin SDK, stores snapshots in SQLite, and serves an overview on `localhost`.
All Firebase use sits behind three small interfaces (`ContentStore`, `AnalyticsSink`, `AuthProvider`)
so a site can move to another host or backend by swapping one adapter.

```
                     build (astro build)                        deploy
 site repo  ─────────────────────────────────►  static HTML/CSS/JS ─────► Firebase Hosting (CDN)
                                                                              │
 Visitor browser ──GET page──────────────────────────────────────────────────┘
      │  ~3 KB runtime (no cookies, no storage)
      ├── REST: read  sites/{site}/pages/{page}  (text overrides)  ─► Firestore
      └── REST: write analytics_events/{auto}  (1 per pageview)    ─► Firestore

 Editor browser  ── signs in (Firebase Auth) ─► loads editor + dashboard bundle (lazy)
      ├── edits text in place (contenteditable on [data-edit] elements) ─► Firestore (+ revision history)
      └── dashboard reads events/rollups ─► Firestore

 Michael's PC: overview-panel (Node)
      ├── daily via Task Scheduler: Admin SDK per site ─► rollup events, read last edits ─► SQLite
      └── http://localhost:4321  overview UI
```

## How each requirement is met

### R1 Custom sites
- **Astro** is the base: any layout/design, any UI library per component (React, Svelte, Vue or none),
  zero JS shipped by default, static output by default. Docs for Firebase deploy:
  <https://docs.astro.build/en/guides/deploy/firebase/>.
- The framework is a set of packages a site imports: an Astro integration, an `<Editable>` component,
  the runtime, the editor, the dashboard. A site is just an Astro project plus a `site.config.ts`.

### R2 On-the-fly text editing
- Authors mark text in templates: `<Editable k="home.hero.title">Default title</Editable>` (renders a normal
  element with `data-edit="home.hero.title"`). Default text lives in the code, so the site works with an empty database.
- Overrides live in Firestore, **one document per page**: `pages/{pageId}` = `{ texts: { key: value }, updatedAt, updatedBy }`.
  Shared texts (nav, footer) live in `pages/_global`. That is 1-2 reads per pageview.
- **Publish model (recommended: live overlay + nightly bake)**: the runtime fetches the page doc and swaps in
  newer text. Edits are visible immediately. A rebuild (on demand, or daily from the overview panel / CI)
  bakes current text into the HTML so search engines and no-JS visitors see it too, and the overlay
  becomes a no-op until the next edit (the doc carries a `version` the HTML also knows).
- Editing UX: signed-in editors get a small toolbar; clicking "Edit" makes every `[data-edit]` element
  `contenteditable`; "Save" writes changed keys. Every save also appends `pages/{pageId}/revisions/{id}`
  for history and undo.
- Text format: **plain text plus a small inline set** (bold, italic, link), sanitised on save and render.
- Access: Firestore security rules allow writes only for users in `editors/{uid}` (or a custom claim).

### R3 Near-zero cost
- Static HTML on the CDN, no server code, so the Spark plan suffices. See numbers in
  [requirements](../context/requirements.md#constraints-and-facts-verified-2026-12-04).
- Public visitors do **not** download the Firebase JS SDK (~100 KB+). They use `fetch` against the
  Firestore REST API. The SDK is loaded only after an editor signs in.
- Astro image optimisation at build time keeps transfer low.
- **One Firebase project per site**, so each site gets its own free quota and a problem on one site
  cannot exhaust another's.

### R4 + R5 Cookieless statistics and dashboard
Collected per pageview, with **no cookies, no localStorage/sessionStorage, no fingerprint, no IP stored**:

| Metric | How, without identifiers |
|--------|--------------------------|
| Pageviews, top pages | one event per pageview |
| Unique visits | referrer heuristic (empty or external referrer = new visit), like Simple Analytics |
| Referrers / sources | `document.referrer` hostname + `utm_*` params |
| Entry / exit pages, bounce (approx.) | derived from the referrer heuristic and `visibilitychange` |
| Time on page | sent with `fetch(..., {keepalive:true})` on page hide |
| Browser, OS, device type | parsed from user agent client-side, stored coarse |
| Screen size class | `mobile / tablet / desktop` |
| Language | `navigator.language` |
| Country (approx.) | from time zone (`Intl` time zone mapped to country) on Spark; real IP geo only on Blaze |
| 404s, outbound link clicks, custom events | small event types |
| Core Web Vitals (optional) | `web-vitals` library, a few hundred bytes |

- Storage: raw events in `analytics_events` (tiny docs), plus daily **rollup** docs `analytics_daily/{yyyy-mm-dd}`.
  The dashboard reads rollups for past days and raw events for today, so a 30-day view is ~30 reads.
- Rollups are produced by the overview panel's daily run (Admin SDK). If it has not run, the dashboard
  falls back to aggregating raw events in the browser, which is fine at this traffic.
- Abuse protection: security rules allow **create only**, validate every field and size, and forbid reads
  to non-editors. App Check with reCAPTCHA is deliberately **not** used, because reCAPTCHA sets cookies.
  Residual risk: someone could spam events up to the daily write quota; mitigated by rules and,
  if it ever happens, by moving collection behind a Cloud Function (Blaze).
- Dashboard: a protected route `/admin` in every site (same login as editing), charts rendered client-side.

### R6 Portability
- Output is plain static files: deploys to Netlify, Cloudflare Pages, Vercel, GitHub Pages, S3, nginx with no changes.
- Backend calls go through interfaces in `@wf/core`:
  - `ContentStore` (get page texts, save texts, list revisions)
  - `AnalyticsSink` (send event) and `AnalyticsSource` (query stats)
  - `AuthProvider` (sign in, current user, is editor)
- v1 ships a **Firebase adapter**. Later adapters could be Supabase, PocketBase or Cloudflare D1/Workers.
- Deploy config is generated per target from `site.config.ts` (`firebase.json` first).

### R7 Local overview panel
- `apps/overview-panel`: Node + TypeScript CLI with two commands:
  - `collect`: for each site in `sites.local.json`, uses that project's service-account key with the Admin SDK to
    roll up yesterday's events, read last edit per page, check the site is up (HTTP status, response time, TLS expiry),
    and record Firebase usage against quota. Writes a snapshot to local **SQLite**.
  - `serve`: a small local web UI on `http://localhost:4321` (built with the same Astro stack) listing every site
    and page: last text edit (when, by whom), views today/7d/30d, uptime, quota headroom, warnings.
- Daily polling: **Windows Task Scheduler** runs `collect` once a day; `serve` also runs `collect`
  on start if the last snapshot is older than 24h, so a missed day self-heals.
- Service-account keys stay on Michael's machine only, git-ignored.

### R8 Decision tracking
- `docs/context/requirements.md`: what and why.
- `docs/decisions/`: numbered decision records (ADR style) plus an index table.
- `docs/architecture/`: this proposal, later the living architecture doc.
- A `CLAUDE.md` at the root will tell any future Claude session to read and update these.

## Proposed repo layout (after decisions)

```
Website_framework/
├── packages/
│   ├── core/              # interfaces, text-key model, sanitiser, analytics event schema
│   ├── firebase-adapter/  # Firestore REST (public) + SDK (editor) + rules + indexes
│   ├── runtime/           # ~3 KB visitor script: text overlay + analytics beacon
│   ├── editor/            # lazy-loaded in-place editor + login
│   ├── dashboard/         # /admin stats UI
│   └── astro/             # Astro integration + <Editable> component
├── apps/
│   └── overview-panel/    # local daily collector + localhost UI
├── templates/
│   └── starter-site/      # minimal site to copy for each new website
├── docs/                  # requirements, decisions, architecture
└── CLAUDE.md
```

Tooling: **pnpm workspaces**, **TypeScript** everywhere, **Vitest** for unit tests, **Playwright** for
end-to-end tests against the **Firebase Emulator Suite** (no real project needed to develop).

## Alternatives considered

| Area | Recommended | Alternatives and why not (for now) |
|------|-------------|------------------------------------|
| Site framework | **Astro** | **SvelteKit** (static adapter): great, but ships a JS runtime on every page and is less "any UI library". **Next.js**: heavy for static sites, best features want a server, Firebase support for it needs App Hosting (Blaze). **Eleventy / plain Vite**: lighter but less component tooling for complex custom sites. |
| Hosting plan | **Spark ($0, hard cap)** | **Blaze** (card on file, same free tier plus Cloud Functions and Storage): unlocks IP-based country stats, server-side event validation, scheduled rollups, rebuild on edit. Still ~$0 at this traffic but no hard spend cap. |
| Text storage | **Firestore, one doc per page** | Realtime Database (cheaper reads but awkward rules and querying); text in Git with a rebuild on every edit (needs CI + delay of minutes, no Spark-only path). |
| Analytics | **Self-built, Firestore** | Hosted cookieless tools (Plausible, Simple Analytics, Fathom) cost ~$9+/month per site; GoatCounter is free for non-commercial use but external; self-hosted Umami/Plausible need a server. Google Analytics needs consent. |
| Panel polling | **Task Scheduler + CLI** | Always-on tray app (more moving parts); cloud scheduled function (needs Blaze and isn't "local"). |

## Decisions to make

Recommendations in bold. These are mirrored in the decision log as `Proposed`.

1. **D-002 Firebase plan**: **Spark only, design Blaze features as optional add-ons** vs Blaze from day one.
2. **D-003 Site framework**: **Astro + TypeScript** vs SvelteKit vs Next.js.
3. **D-004 Publish model for edits**: **live overlay + scheduled/on-demand rebuild that bakes text in** vs overlay only vs rebuild only.
4. **D-005 Where sites live**: **framework monorepo publishes packages; each site is its own repo created from the starter template** vs all sites inside this monorepo under `sites/`.
5. **D-006 Firebase projects**: **one Firebase project per site** vs one project hosting several sites (shared quota).
6. **D-007 Who edits and how they sign in**: **email + password or Google sign-in, editors allow-listed per site by Michael**; does a site ever have several editors with different rights?
7. **D-008 Text format**: **plain text + bold/italic/link** vs plain text only vs full rich text (lists, headings).
8. **D-009 Multiple languages per site**: needed now, later, or never? (Affects the text-key model; cheap to plan for now.)
9. **D-010 Data region**: where are most visitors? (EU visitors suggest an EU Firestore location such as `eur3`.)
10. **D-011 Overview panel scope**: anything beyond last edit, views, uptime and quota headroom? (e.g. SSL expiry alerts, broken links, email/desktop notification when something is wrong.)
