# D-001: Record all decisions and context in this repo

- Status: Accepted
- Date: 2026-12-04
- Decided by: Michael (kickoff message)

## Context
Requirement R8: every decision and useful context must be tracked and not lost. Claude's project
memory is off for this project, so chat history is not a reliable store.

## Options
1. Keep notes in chat / external docs.
2. Keep notes in the repo next to the code.

## Decision
Option 2. `docs/context/requirements.md` holds requirements and facts, `docs/decisions/` holds numbered
decision records with an index, `docs/architecture/` holds the design. `CLAUDE.md` instructs every
future session to read these first and update them as part of any change.

## Consequences
Decisions are versioned and reviewable in PRs. Every PR that changes a decision must touch the log.
