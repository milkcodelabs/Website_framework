# D-022: Analytics events are treated as hostile input

- Status: Accepted
- Date: 2026-12-06
- Decided by: Michael (approved the security audit fixes, 2026-12-06)

## Context
Security audit, findings H2 and M1. Anyone can write analytics events. A referrer of `__x__` made the daily
rollup fail forever (Firestore reserves `__.*__` field names), `__proto__` polluted prototypes in the panel, the
error text reached a PowerShell notification escaped only for ASCII quotes, any date (`9999-12-31`) was accepted,
and a flood of events turned each dashboard load into tens of thousands of reads. Spark has no rate limiting
and App Check is out (it sets cookies, R5).

## Decision
- Rollups: counter keys go through `safeKey()` (prefix `~` for `__proto__` and `__…__`), own-property checks,
  finite numbers only. Each day's rollup is tried on its own; a failure is reported by date only and does not stop
  the panel from collecting the rest.
- Rules (`validEvent`) and `validateEvent()`: `r` lowercase host characters; `b`/`o` letters; `vl` lowercase;
  `c` uppercase; vital `n` in LCP/CLS/INP; `us`/`um`/`uc`/other `n` reject control chars, quotes (incl. U+2018-U+201F),
  backtick, `<>` and backslash; `p` has no line breaks; `d` must be a real date from two days ago to tomorrow (UTC).
  The runtime strips those characters from UTM values so real visits are not dropped.
- The browser dashboard reads at most 3,000 raw events per day not yet rolled up.
- Notifications pass text to PowerShell in an environment variable and to osascript as arguments, never as script.

## Consequences
- Flooding is still possible; it now costs the attacker the same writes but cannot plant data on other days,
  break the panel or run code. On Blaze, real rate limiting needs a Function or Hosting rewrite plus a budget
  kill-switch (not built).
- Days with more than 3,000 events show capped numbers in the dashboard until the panel rolls them up.
- Events from visitors whose clock is off by more than a day are dropped.
