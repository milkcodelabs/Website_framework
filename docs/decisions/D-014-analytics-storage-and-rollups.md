# D-014: Analytics = raw events in Firestore + daily rollups written by the overview panel

- Status: Accepted
- Date: 2026-12-04
- Decided by: Claude during implementation (follows from D-002, D-011)

## Decision
- Each pageview writes one small anonymous doc to `analytics_events` (plus one `engagement` doc on page hide,
  and optional `outbound`/`notfound`/`vital` docs). Fields are whitelisted by the security rules.
- The overview panel's daily run (Admin SDK) writes one `analytics_daily/{YYYY-MM-DD}` rollup per finished day and
  deletes raw events older than 7 days.
- The `/admin` dashboard reads rollups and aggregates raw events in the browser for days without a rollup (today,
  or if the panel has not run), so it works without the panel too.
- Unique visits use the referrer heuristic; bounce = unique entry pageview with < 10 s visible time (approximation).
- Country comes from the browser time zone (approximate); real IP geolocation would need Blaze (D-002).

## Consequences
About 2 writes and 2 reads per pageview. At 1k visits/month that is < 1 % of Spark quotas.
If the panel does not run for a long time, raw events accumulate (still tiny) and the dashboard does more reads.
