# D-020: A site can also live in its own folder, with the framework cloned into `framework/`

- Status: Accepted
- Date: 2026-12-06
- Decided by: Michael asked for the notary site in its own folder (`Projects\notary2`), deployed from there; layout by Claude

## Context
D-017 keeps sites in `sites/<name>` until the `@wf/*` packages are published. Michael wants a site as its own folder
next to his other projects, deployable on its own, before publishing exists.

## Options
1. Copy the built `dist/` only (no editing workflow, no rebuilds from that folder).
2. Own folder + `framework/` as a git clone, packages linked through a pnpm workspace (`framework/packages/*`).
3. Publish the packages now (npm or GitHub Packages) and depend on versions.

## Decision
Option 2, created with `node framework/scripts/standalone.mjs <site>` (see `docs/guides/standalone-site.md`).
`pnpm run framework:update` pulls and rebuilds the framework. `sites/<name>` stays in this repo as the tested copy
(emulator tests, `pnpm demo <site>`). Option 3 replaces this once packages are published.

## Consequences
- Two copies of the site can drift: change site code in `sites/<name>` and copy it over, or decide which one is the master
  (follow-up, ask Michael). Editable texts are not affected: they live in Firestore, not in either copy.
- Does not supersede D-017: the monorepo copy remains.
