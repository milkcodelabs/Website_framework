# Requirements and context

Source: Michael's kickoff message, 2026-12-04. This file is the canonical statement of what we are building.
Change it only together with a decision-log entry (see `docs/decisions/`).

## Goal

A reusable **website framework** that individual, fully custom websites are built on top of.

## Functional requirements

| ID | Requirement | Notes |
|----|-------------|-------|
| R1 | Support building **completely custom websites** on top of the framework. | Framework must not dictate design, layout or UI library. |
| R2 | **All text** on a site is **editable on the fly in the deployed site** by an **authenticated user**. | No redeploy needed for an edit to show up. |
| R3 | **Lightweight**: Firebase hosting cost negligible, preferably **$0**, at **1k+ visits/month** per site. | Drives most of the architecture. |
| R4 | Each site **tracks and displays all basic statistics it can** in a **dashboard for authenticated users**. | |
| R5 | Statistics collection must **not require a cookie banner / consent notice**. | Means: no cookies, no localStorage/sessionStorage IDs, no fingerprinting, no raw IP storage. |
| R6 | **Easiest to deploy on Firebase**, but must be able to **move to other deploy targets later**. | Keep Firebase behind adapters. |
| R7 | A **local overview panel** for Michael that reports the status of **all sites/pages**: last text edit, statistics, etc. **Polls once a day.** | Runs on Michael's machine (Windows 11 laptop as of 2026-12-04). |
| R8 | **Every decision and useful context is recorded** in the repo so nothing is lost. | Project memory in Claude is off, so the repo is the memory. |

## Constraints and facts (verified 2026-12-04)

Firebase **Spark (free) plan** no-cost quotas, from <https://firebase.google.com/pricing>:

- Hosting: 10 GB storage, **360 MB transfer per day** (~10.8 GB/month). No cookies set by Hosting.
- Cloud Firestore (Standard): 1 GiB stored, **50K reads/day, 20K writes/day, 20K deletes/day**, 10 GiB/month egress.
- Authentication: 50K monthly active users free (phone/SMS auth is always paid).
- **Cloud Functions: not available on Spark.** Needs Blaze (pay as you go), which has a free tier of 2M invocations/month.
- **Cloud Storage: not available on Spark** any more (Blaze only, with free tier).
- On Spark, when a quota is exceeded the product **stops for the rest of the day/month**; you are never billed.
- On Blaze, budgets only **alert**; they do not cap spend.

Back-of-envelope for one site at 1k visits/month (~3k pageviews):

- Transfer: 3k pageviews x ~300 KB worst case = ~0.9 GB/month, about 8% of the free Hosting transfer.
- Firestore: ~1 read (page text) + ~1 write (analytics event) per pageview = ~100 reads and ~100 writes per day, under 1% of quota.
- Conclusion: $0 on Spark is realistic with headroom to roughly 10-20k visits/month per site, as long as pages stay light and images are optimised.

## Cookieless analytics reference

- Simple Analytics counts a **unique visit** when the referrer is empty or from another host, with no identifier at all:
  <https://docs.simpleanalytics.com/explained/unique-visits>
- Plausible's legal assessment of cookieless analytics under GDPR/ePrivacy:
  <https://plausible.io/blog/legal-assessment-gdpr-eprivacy>
- This is not legal advice. Each site still needs a short privacy policy that describes what is collected.

## Audience and users (from Michael, 2026-12-04)

- Visitors of all sites are mostly in the **EU, mainly Greece**. GDPR applies (Greek authority: HDPA).
- **Editors are the clients** who own each site, not only Michael. They are non-technical and mostly Greek-speaking.
- Some sites need **several languages** (per-site choice). The framework must support it from the start.
- Michael has enabled Claude's account memory, but the repo stays the source of truth for decisions.

## Glossary

- **Site**: one custom website built on the framework, with its own domain and Firebase project.
- **Editor**: an authenticated user allowed to edit text and see the dashboard of a site.
- **Text key**: the stable id of an editable piece of text, e.g. `home.hero.title`.
- **Overview panel**: Michael's local app that summarises all sites.
