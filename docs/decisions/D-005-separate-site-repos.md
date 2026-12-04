# D-005: Framework is a monorepo of versioned packages; each site lives in its own repo

- Status: Accepted
- Date: 2026-12-04
- Decided by: Michael (accepted Claude's recommendation)

## Decision
- This repo holds the framework packages, the overview panel and a starter template.
- Each site is its own repository created from `templates/starter-site`, depending on pinned versions of the packages.
- Package distribution (npm public, GitHub Packages or git dependencies) is decided when the first real site is created.

## Consequences
Framework upgrades are opt-in per site; a framework bug never breaks all sites at once. Client repos can be handed over.
The starter template inside this repo uses workspace links so the framework can be developed and tested end to end.
