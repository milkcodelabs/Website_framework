# Decision log

Every decision that shapes the framework gets a numbered record here, so context survives across
sessions and people. Status values: `Proposed`, `Accepted`, `Superseded by D-xxx`, `Rejected`.

How to add one: copy `_template.md` to `D-NNN-short-title.md`, fill it in, add a row below.
Never rewrite an accepted record; supersede it with a new one.

| ID | Title | Status | Date |
|----|-------|--------|------|
| [D-001](D-001-record-decisions-in-repo.md) | Record all decisions and context in this repo | Accepted | 2026-12-04 |
| [D-002](D-002-firebase-plan-spark.md) | Firebase plan: Spark only, Blaze features optional | Accepted | 2026-12-04 |
| [D-003](D-003-astro-typescript.md) | Sites built with Astro + TypeScript | Accepted | 2026-12-04 |
| [D-004](D-004-live-overlay-plus-rebuild.md) | Edits via live overlay; rebuild bakes text in (trigger deferred) | Accepted | 2026-12-04 |
| [D-005](D-005-separate-site-repos.md) | Framework monorepo; each site its own repo | Accepted | 2026-12-04 |
| [D-006](D-006-one-firebase-project-per-site.md) | One Firebase project per site | Accepted | 2026-12-04 |
| [D-007](D-007-clients-edit-their-own-sites.md) | Clients edit their own sites; invite-only editors | Accepted | 2026-12-04 |
| [D-008](D-008-text-format.md) | Text format: plain + bold/italic/link | Accepted | 2026-12-04 |
| [D-009](D-009-multi-language-per-site.md) | Multi-language built in, enabled per site | Accepted | 2026-12-04 |
| [D-010](D-010-eu-data-region.md) | Data in the EU (Firestore eur3 default) | Accepted | 2026-12-04 |
| [D-011](D-011-overview-panel-scope.md) | Overview panel scope (all extras except rebuild trigger) | Accepted | 2026-12-04 |
| [D-012](D-012-sign-in-email-password.md) | Editor sign-in: email + password, invite-only | Accepted | 2026-12-04 |
| [D-013](D-013-edit-mode-without-storage.md) | Edit mode via `#edit` URL, never stored flags | Accepted | 2026-12-04 |
| [D-014](D-014-analytics-storage-and-rollups.md) | Analytics: raw events + daily rollups by the panel | Accepted | 2026-12-04 |
| [D-015](D-015-panel-node-sqlite.md) | Panel: Node CLI + local page + node:sqlite | Accepted | 2026-12-04 |
| [D-016](D-016-testing-strategy.md) | Testing: Vitest, emulator rules tests, Playwright e2e | Accepted | 2026-12-04 |
| [D-017](D-017-sites-in-monorepo-until-published.md) | Migrated sites live in `sites/<name>` until packages are published | Accepted | 2026-12-04 |
| [D-018](D-018-no-third-party-requests-before-consent.md) | No third-party requests on load (self-hosted fonts, click-to-load maps) | Proposed | 2026-12-04 |
| [D-019](D-019-site-migration-rules.md) | How existing sites are migrated (read-only source, editable scope, redirects) | Proposed | 2026-12-04 |
| [D-020](D-020-standalone-site-folders.md) | A site can live in its own folder with the framework cloned into `framework/` | Accepted | 2026-12-06 |
| [D-021](D-021-invite-only-fresh-accounts.md) | Invites never reuse a self-registered account; token email must match | Accepted | 2026-12-06 |
| [D-022](D-022-analytics-abuse-limits.md) | Analytics events are hostile input (safe keys, field limits, date window, read cap) | Accepted | 2026-12-06 |
| [D-023](D-023-page-docs-store-uid.md) | Public page docs record the editor's uid, not their email | Accepted | 2026-12-06 |

Options considered are in
[architecture/proposal.md](../architecture/proposal.md#decisions-to-make).
