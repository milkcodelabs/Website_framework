# D-021: Invites never reuse a self-registered account; the token email must match

- Status: Accepted
- Date: 2026-12-06
- Decided by: Michael (approved the security audit fixes, 2026-12-06)

## Context
Security audit, finding H1. Firebase Auth lets anyone create an email/password account with any email using the
public web API key. `inviteEditor` reused an existing account with the invited email, so someone who registered the
client's email first got the editor role with a password they chose. They could keep it by moving the account to
another email, because the rules only checked `editors/{uid}`. D-012 and the gotchas assumed self sign-up was harmless.

## Options
1. Disable sign-up in Firebase Auth settings (needs Identity Platform; per-project console step, easy to forget).
2. Delete and recreate any non-editor account at invite time, and bind the role to the invited email in the rules.
3. Require `email_verified` in the rules (depends on the reset flow setting it; not verified).

## Decision
Option 2. `inviteEditor` lowercases the email; if an account exists without an `editors/{uid}` doc it is deleted
and a fresh one is created. `isEditor()` also requires `request.auth.token.email == editors/{uid}.email`.
`removeEditor` revokes refresh tokens. Option 1 stays a recommended extra per site.

## Consequences
- An editor who changes their sign-in email loses access until re-invited.
- Editor docs must store the email lowercase (as Firebase tokens do). Docs written by hand must follow this.
- Re-inviting a removed (disabled) editor now creates a new account and a new uid.
