# D-006: One Firebase project per site

- Status: Accepted
- Date: 2026-12-04
- Decided by: Michael (accepted Claude's recommendation)

## Decision
Every site gets its own Firebase project (own Spark quota, own Auth users, own Firestore in the EU per D-010).

## Consequences
- A traffic spike or spam on one site cannot exhaust another site's quota.
- Google limits the number of projects per account; watch it past ~10 sites and request more if needed.
- The overview panel holds one service-account key per site, locally only.
