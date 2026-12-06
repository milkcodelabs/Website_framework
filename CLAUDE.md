# Instructions for Claude sessions

This repo is a website framework (see `docs/context/requirements.md`). Project memory is off, so the repo is the memory.

Before working:
1. Read `docs/context/requirements.md`, `docs/context/gotchas.md`, `docs/decisions/README.md` and `docs/architecture/overview.md`.

While working:
2. Record every new decision as `docs/decisions/D-NNN-*.md` and add it to the index. Never edit an accepted record; supersede it.
3. Add useful context (verified facts, quotas, gotchas, links) to `docs/context/` with the date it was verified.
4. Keep Firebase-specific code inside `packages/firebase` (and the one loader in `packages/astro/components/backends.ts`); everything else talks to the interfaces in `packages/core`.
5. The visitor runtime must never touch cookies or browser storage (R5, D-013). The e2e test checks this.
6. Keep `validateEvent()` in `packages/core/src/analytics.ts` and `validEvent()` in `packages/firebase/firestore.rules` in sync.
7. Keep `docs/architecture/overview.md` current when structure changes.

Workflow: push straight to `main` (Michael, 2026-12-06: private repo, no PRs needed). Use a branch + PR only for risky changes he should review first.

Commands: `pnpm build`, `pnpm test`, `pnpm test:rules`, `pnpm test:e2e`, `pnpm site:build`.
