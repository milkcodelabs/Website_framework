# D-007: Clients edit their own site's text; invite-only editor accounts

- Status: Accepted (sign-in method part is a recommendation, see below)
- Date: 2026-12-04
- Decided by: Michael ("the goal is for clients to be able to edit the site's text themselves")

## Context
R2 says text is editable by an authenticated user. Michael confirmed the editors are the site's clients,
not only Michael. Clients are non-technical and mostly Greek-speaking (see D-010).

## Decision
- Two roles per site: **owner** (Michael, every site, can manage editors and see everything) and **editor**
  (the client, can edit text and see the stats dashboard of their own site only).
- Accounts are **invite-only**: no public sign-up. Michael adds an editor; the client sets a password from an emailed link.
- Sign-in method (recommended, not yet confirmed): **email + password with password reset**, Google sign-in optional per site.
  Avoid phone/SMS auth (always billed).
- Roles are stored in Firestore `editors/{uid}` (or Auth custom claims, set by the owner's tooling) and enforced by security rules.

## Consequences
- The editor and dashboard UI must be simple and **localised (Greek and English at minimum)**.
- Revision history and one-click undo matter more, since clients will make mistakes.
- The overview panel should show who made the last edit on each page.
