# D-012: Editors sign in with email + password (invite-only)

- Status: Accepted
- Date: 2026-12-04
- Decided by: Michael (accepted Claude's recommendation; completes D-007)

## Decision
Firebase Auth email/password. The owner creates the account and sends a password-reset link as the invite.
Self sign-up is disabled at the rules level (a user without an `editors/{uid}` doc can do nothing).
Google sign-in may be enabled per site later as an addition.
