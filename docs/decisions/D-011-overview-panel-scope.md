# D-011: Overview panel scope

- Status: Accepted
- Date: 2026-12-04
- Decided by: Michael

## Decision
Daily collection (Windows Task Scheduler + catch-up on start), local SQLite, UI on localhost. Per site and page:
- last text edit (when, who), views today / 7 days / 30 days, unique visits
- site up/down and response time
- free-quota headroom, with **warnings when nearing the Spark quota**
- missing translations (D-009)
- **SSL certificate expiry**
- **broken link checks** (internal links of each site)
- **Windows desktop notification** when something needs attention

**Not now:** triggering the nightly rebuild (D-004). Postponed by Michael on 2026-12-04.
