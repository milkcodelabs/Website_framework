# D-016: Testing: unit (Vitest), security rules + adapter on the Firestore emulator, browser end-to-end (Playwright)

- Status: Accepted
- Date: 2026-12-04
- Decided by: Claude during implementation

## Decision
- `pnpm test`: unit tests for core (sanitiser, analytics, rollups, content model) and the panel.
- `pnpm test:rules`: security rules and the REST/Admin adapters against the Firestore emulator (needs Java 11+).
- `pnpm test:e2e`: builds the starter site against the Auth + Firestore emulators and drives Chromium through the
  visitor, editor, overlay, dashboard, 404 and overview-panel flows.
No real Firebase project is needed for development or tests.
