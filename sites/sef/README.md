# Shaping Education Forum website

Student-run, MUN-style local forum on education (Thessaloniki, 06–07 Feb 2027). Greek only (`el`).
Migrated on 2026-12-04 from the static site in `C:\Users\micha\Desktop\Projects\SEF_website` (left unchanged;
see D-017, D-019). The look is identical to the original (checked by full-page screenshot comparison, desktop and mobile).

## Layout
- `src/pages/*.astro`: the 7 pages + 404. Every visible text is an `<Editable>`; the text in code is the default.
- `src/layouts/Base.astro`: `<head>`, header (nav) and footer. Nav/footer texts are `global` (shared by all pages).
- `src/site.ts`: nav items, page titles and descriptions (not editable on the page).
- `src/styles/styles.css`: the original CSS, with two migration tweaks marked `migration:`.
- `src/scripts/main.js`: the original JS. **Registration form URL**: `SITE.registrationFormUrl` at the top.
- `public/assets/`: logo, partner logos, team photos (keep photos 720×900 WebP ~40 KB for the Spark transfer cap).
- Fonts (Commissioner, Manrope) are self-hosted via `@fontsource`, not Google Fonts.

## Commands (from this folder)
- `pnpm dev`, `pnpm build`, `pnpm deploy` (Hosting + Firestore rules).
- `pnpm --filter @wf/e2e test:sef`: smoke test against the emulators (redirects, no cookies, edit + live view).
- `pnpm format` after editing `.astro` files.

## URLs
Old `/about.html` style URLs redirect (301) to `/about/` (`firebase.json`). Domain stays `shaping-education-forum.web.app`.

## Firebase
Project `shaping-education-forum` (Spark). Before live editing works:
1. Create Firestore `(default)` in **eur3**.
2. Enable Authentication → Email/Password.
3. Put the web `apiKey` in `site.config.ts`.
4. `pnpm deploy`, then `wf-panel invite sef <email>` for each editor.
Until then the build warns "could not load texts" and uses the texts in code, which is fine.

## Content rules (carried over from the original project)
- Copy came from the team's Google Doc. After go-live the editors' text in Firestore is the source of truth.
- Novus Mente is the only partner ("Σε συνεργασία με τη Novus Mente"). Δήμος Θεσσαλονίκης is always
  **"υπό την αιγίδα"**, never "σε συνεργασία".
- No contact form. Contact: email, phone, Instagram @shapingeducationforum.
- Brand: coral `#FE4A49`, teal `#2AB7CA`, sun `#FED766`, ink `#16252D`; ink text on coloured backgrounds, never white.
- Not editable on purpose: links, images, page titles, the email/phone/Instagram values (they must match their links).
