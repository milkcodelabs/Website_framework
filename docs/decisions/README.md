# Decision log

Every decision that shapes the framework gets a numbered record here, so context survives across
sessions and people. Status values: `Proposed`, `Accepted`, `Superseded by D-xxx`, `Rejected`.

How to add one: copy `_template.md` to `D-NNN-short-title.md`, fill it in, add a row below.
Never rewrite an accepted record; supersede it with a new one.

| ID | Title | Status | Date |
|----|-------|--------|------|
| [D-001](D-001-record-decisions-in-repo.md) | Record all decisions and context in this repo | Accepted | 2026-12-04 |
| [D-002](D-002-firebase-plan-spark.md) | Firebase plan: Spark only, Blaze features optional | Accepted | 2026-12-04 |
| D-003 | Site framework: Astro vs SvelteKit vs Next.js | Proposed | 2026-12-04 |
| D-004 | Publish model for text edits | Proposed | 2026-12-04 |
| D-005 | Where site code lives (separate repos vs monorepo) | Proposed | 2026-12-04 |
| D-006 | One Firebase project per site vs shared | Proposed | 2026-12-04 |
| [D-007](D-007-clients-edit-their-own-sites.md) | Clients edit their own sites; invite-only editors | Accepted | 2026-12-04 |
| D-008 | Editable text format | Proposed | 2026-12-04 |
| [D-009](D-009-multi-language-per-site.md) | Multi-language built in, enabled per site | Accepted | 2026-12-04 |
| [D-010](D-010-eu-data-region.md) | Data in the EU (Firestore eur3 default) | Accepted | 2026-12-04 |
| D-011 | Overview panel scope | Proposed | 2026-12-04 |

Options and recommendations for the proposed items are in
[architecture/proposal.md](../architecture/proposal.md#decisions-to-make).
