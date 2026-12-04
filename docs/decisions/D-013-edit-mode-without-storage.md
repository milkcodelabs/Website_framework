# D-013: Edit mode is entered via the URL (`#edit`), never via stored flags

- Status: Accepted
- Date: 2026-12-04
- Decided by: Claude during implementation (follows from R5)

## Context
The visitor runtime must decide whether to load the editor. Checking a localStorage flag would mean
reading the terminal equipment of every visitor (ePrivacy Art. 5(3)), which we avoid entirely for R5.

## Decision
- The runtime touches no cookies and no storage. Edit mode starts only when the URL has `#edit` (or `?wf-edit`),
  or from the "Edit the site" link on `/admin`.
- While editing, the editor appends `#edit` to internal links so the editor can browse the site in edit mode.
- Firebase Auth keeps the session in IndexedDB **only on editors' devices after they sign in** (a service they asked for).

## Consequences
Editors bookmark `https://site/#edit` or `/admin`. Visitors never load any editor code or Firebase SDK.
