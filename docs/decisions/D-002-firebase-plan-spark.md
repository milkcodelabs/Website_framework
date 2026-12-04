# D-002: Build on the Firebase Spark plan; Blaze features are optional add-ons

- Status: Accepted
- Date: 2026-12-04
- Decided by: Michael

## Context
R3 asks for negligible, preferably zero, hosting cost at 1k+ visits/month. Spark is free with hard caps
but has no Cloud Functions or Cloud Storage. Blaze has the same free tier plus Functions/Storage, but needs a
card and budgets only alert, they do not cap spend. Quotas verified 2026-12-04 (see requirements.md).

## Options
1. Spark only, with Blaze-dependent features designed as optional add-ons.
2. Blaze from day one.

## Decision
Option 1. The core framework must run entirely on Spark: static Hosting, Firestore, Auth, no server code.

## Consequences
- No Cloud Functions or Cloud Storage in the core. Images ship with the site build.
- Country stats come from the visitor's time zone (approximate). Daily analytics rollups and scheduled rebuilds run from
  the local overview panel or CI, not from a scheduled function.
- Event collection writes straight to Firestore under strict security rules. No App Check/reCAPTCHA, because it sets cookies.
- When a quota is exceeded, the product stops until the quota resets, and nothing is billed. The overview panel should warn before that happens.
- A per-site opt-in Blaze adapter (IP country, server-side collection and validation, rebuild-on-edit) can be added later without changing the core interfaces.
