# D-023: Public page docs record the editor's uid, not their email

- Status: Accepted
- Date: 2026-12-06
- Decided by: Michael (approved the security audit fixes, 2026-12-06)

## Context
Security audit, finding M2. `pages/*` is publicly readable (the visitor runtime needs it) and `updatedBy` held the
editor's email, so anyone could list every client's email address (GDPR exposure, and login names for attacks).

## Decision
`updatedBy` on page docs is `request.auth.uid` (enforced by the rules). Revisions, which only editors can read, keep
the email in `by`. The panel maps uid to email through `editors/`.

## Consequences
Existing page docs keep the old email until their next edit. To clear it sooner, re-save each page once or
overwrite `updatedBy` with the Admin SDK.
