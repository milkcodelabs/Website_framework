# D-009: Multi-language support is built into the framework, enabled per site

- Status: Accepted
- Date: 2026-12-04
- Decided by: Michael ("a per-site requirement but we should plan for it in the framework")

## Context
Some sites will need several languages (likely Greek plus English); others only one.

## Decision
- `site.config.ts` declares `locales` and `defaultLocale`. A single-language site just lists one.
- URL scheme: Astro i18n routing, default locale without prefix, others prefixed (`/en/...`).
- Every editable text key has a value per locale. Firestore stores **one document per page per locale**
  (`pages/{locale}__{pageId}`), so a pageview still costs one read.
- Default (fallback) text in code is the default locale's; missing translations fall back to it and are flagged
  in the dashboard and overview panel.
- Editors edit the locale they are viewing.
- Fonts must include the Greek subset; `<html lang>` and `hreflang` tags are generated per locale.

## Consequences
The text-key model, content adapter and editor are locale-aware from day one, even for single-language sites.
