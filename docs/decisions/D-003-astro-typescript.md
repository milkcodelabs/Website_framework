# D-003: Sites are built with Astro + TypeScript

- Status: Accepted
- Date: 2026-12-04
- Decided by: Michael (accepted Claude's recommendation)

## Context
R1 (fully custom sites), R3 (lightweight), R6 (portable), D-009 (i18n).

## Options
1. Astro: zero JS by default, any UI library per component, built-in i18n routing, static output, official Firebase guide.
2. SvelteKit: app-like, ships a runtime per page, Svelte only.
3. Next.js: heavy for content sites; server features need App Hosting (Blaze), conflicts with D-002.

## Decision
Astro + TypeScript, static output. Framework client code (runtime, editor, dashboard) is framework-agnostic
TypeScript so it is not locked to Astro.

## Consequences
Highly interactive parts of a site are built as Astro islands. A site can still use React/Svelte/Vue components.
