# Instructions for Claude sessions

This repo is a website framework (see `docs/context/requirements.md`). Project memory is off, so the repo is the memory.

Before working:
1. Read `docs/context/requirements.md`, `docs/decisions/README.md` and the latest `docs/architecture/` doc.

While working:
2. Record every new decision as `docs/decisions/D-NNN-*.md` and add it to the index. Never edit an accepted record; supersede it.
3. Add useful context (verified facts, quotas, gotchas, links) to `docs/context/` with the date it was verified.
4. Keep Firebase-specific code inside the Firebase adapter; everything else talks to the interfaces in `packages/core`.
