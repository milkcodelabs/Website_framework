# Notary site (paraskeviapostolou.gr)

Paraskevi Apostolou, notary in Thessaloniki. Migrated on 2026-12-04 from the standalone Astro site in
`C:\Users\micha\Desktop\Projects\notary` (left untouched) onto the framework. Same design and texts; every visible text is now editable.

## What changed from the original
- **Editable texts**: all `ui.ts` keys (copied unchanged) plus the texts that were hardcoded (name, phone, email,
  address, footer labels, map button) in `src/i18n/extra.ts`. `<T k="…">` wraps `<Editable>` and takes its default from those tables.
  Shared texts (`global`): nav, brand name, phone, email, footer. Not editable: placeholders, image alt texts, page titles/meta, form alerts.
- **One component per page** (`src/components/*Page.astro`) instead of 7 copies; `src/pages/[lang]/` builds en, bg, sq, fr, de, he.
  The old en/bg/sq/fr/de/he contact pages still showed `2310 000 000` and `info@apostolou-notary.gr`; they now show the real details.
  en/bg/fr/de/he home pages get the newer responsive image sizes the Greek page had.
- **Hebrew** keeps `dir="rtl"` and the mirrored hero.
- **Privacy (D-018)**: Inter is self-hosted (Playfair Display was loaded but never used), the Google map loads only on click.
- **Framework**: `/admin` statistics, `#edit` editing, cookieless analytics, hreflang/canonical with trailing slashes, a 404 page.
- Filenames fixed for case-sensitive builds (`Button.astro`, `officeN.jpg`).

## Before the first build: photos
The photos are not in git yet. Copy from the original `src/assets/pictures/` into `src/assets/pictures/` with lowercase names:
`office1.JPG → office1.jpg`, and the same for office6, 7, 8, 9, 10, 11. (The `.png` files and office1-5 are unused.)
Also copy `public/favicon.ico`.

## Before deploying (ask Michael first)
1. Firebase project `notary-deb74` (from the original `.firebaserc`): check that Firestore is in an EU location (D-010) and Spark plan; enable Email/Password auth.
2. Put the web `apiKey` in `site.config.ts`.
3. `pnpm deploy` deploys Hosting and the framework's Firestore rules. Invite the client with `wf-panel invite notary <email>`.
4. Privacy policy: mention cookieless statistics in the EU, the click-to-load map, and that the contact form is sent via Google Apps Script.

## Commands
`pnpm dev`, `pnpm build`, `pnpm test:e2e` (emulators; editor, live overlay, no cookies/storage).
