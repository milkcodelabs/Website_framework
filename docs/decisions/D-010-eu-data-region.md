# D-010: Keep data in the EU (Firestore multi-region eur3 by default)

- Status: Accepted
- Date: 2026-12-04
- Decided by: Michael (visitors mostly EU, mainly Greece); region choice recommended by Claude

## Context
Most visitors of all sites are in the EU, mostly Greece. GDPR applies; the Greek authority is the HDPA.
Google announced a Greek cloud region in 2022 (https://datacenterdynamics.com/en/news/google-planning-new-greek-cloud-region);
whether Firestore is offered there was not verified on 2026-12-04. **A Firestore location cannot be changed after creation.**

## Decision
- Default Firestore location: **eur3** (EU multi-region), unless a Greek region is available for Firestore when the site's project is created.
  Check the Firestore locations page at that time.
- Location is a per-site setting in the site setup checklist.
- Hosting is served from Firebase's global CDN regardless (static files, no personal data).

## Consequences
- Analytics data and editor content stay in the EU. Firebase Auth processes data in the US under Google's DPA; mention this in each site's privacy policy.
- Latency is not a concern: visitors make only one small Firestore read per page.
