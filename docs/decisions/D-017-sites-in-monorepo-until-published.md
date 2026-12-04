# D-017: Migrated sites live in `sites/<name>` in this repo until the packages are published

- Status: Proposed (Michael to confirm; alternatives offered: separate repo now, or a folder on his PC)
- Date: 2026-12-04
- Decided by: Claude, pending Michael

## Context
D-005 says each site gets its own repo, but the `@wf/*` packages are not published yet (`workspace:*` only).
The notary site (first real site) needs to build and be tested against the framework now.

## Options
1. `sites/<name>/` inside the monorepo, as a pnpm workspace package (`sites/*` in `pnpm-workspace.yaml`).
2. A separate repo now, linking the packages from a local checkout or a git dependency.
3. A new folder on Michael's PC next to the original project.

## Decision
Option 1 (recommended). When packages are published (see overview "next steps"), each `sites/<name>` moves to its
own repo with history (`git subtree split`), replacing `workspace:*` with versions, as D-005 intends.

## Consequences
One `pnpm install` builds framework and sites together, and framework changes are tested against real sites.
The original site folders on Michael's PC are never modified; migration copies from them.
