# D-015: Overview panel is a plain Node CLI + server-rendered local page, storing snapshots in node:sqlite

- Status: Accepted
- Date: 2026-12-04
- Decided by: Claude during implementation (refines D-011; the proposal suggested Astro for the panel UI)

## Decision
- `wf-panel collect` (scheduled daily with Windows Task Scheduler, `StartWhenAvailable` so a missed run happens at
  next boot) and `wf-panel serve` (http://localhost:4800, bound to 127.0.0.1, catches up if the last run is > 24 h old).
- UI is server-rendered HTML from Node, no front-end build. Storage is `node:sqlite` (built into Node ≥ 22.13;
  no native module to compile on Windows). Notifications use Windows toast via PowerShell, no dependency.
- `wf-panel invite/editors/remove-editor` manage editor accounts with the Admin SDK (D-012).

## Consequences
Requires Node ≥ 22.13 on Michael's PC (Node 24 LTS recommended; `node:sqlite` prints an experimental warning on 22).
