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

## Photos
Copied on 2026-12-06 from the original `src/assets/pictures/` (office1, 6, 7, 8, 9, 10, 11), renamed to lowercase `.jpg`
and scaled down from 6000 px to 2560 px on the long side (the site never shows them wider than 1920 px), so the repo stays small.
The unused `.png` files and office2-5 were not copied. The gallery shows office7 to office15 when present; add a photo by
dropping `office12.jpg` etc. into `src/assets/pictures/`.

## Deployed
Live since 2026-12-07 at https://notary-deb74.web.app, deployed from `Projects\notary2` (standalone copy, D-020).
Firestore `(default)` in eur3; web app `1:408113148228:web:64511f20962426dcd2a711`. Custom domain paraskeviapostolou.gr not connected yet.

## Deploying (ask Michael first)
1. Firebase project `notary-deb74` (from the original `.firebaserc`): check that Firestore is in an EU location (D-010) and Spark plan; enable Email/Password auth.
2. Put the web `apiKey` in `site.config.ts`.
3. `pnpm deploy` deploys Hosting and the framework's Firestore rules. Invite the client with `wf-panel invite notary <email>`.
4. Privacy policy: mention cookieless statistics in the EU, the click-to-load map, and that the contact form is sent via Google Apps Script.

## Commands
Try it locally with the emulators, editor logins and the overview panel: `pnpm demo notary` from the repo root
(see `docs/guides/local-testing.md`).

`pnpm dev`, `pnpm build`, `pnpm test:e2e` (emulators; editor, live overlay, no cookies/storage).
