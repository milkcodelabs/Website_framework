# D-018: Sites make no third-party requests on page load (fonts self-hosted, maps click-to-load)

- Status: Proposed (stated in the notary migration plan; applied unless Michael objects)
- Date: 2026-12-04
- Decided by: Claude, pending Michael

## Context
R5: no cookie banner. Migrated sites loaded Google Fonts from fonts.googleapis.com (sends every visitor's IP to Google;
LG München I, 3 O 17493/20, 2022-01-20, found this unlawful without consent) and embedded a Google Maps iframe on load
(Google may set cookies such as NID).

## Decision
- Fonts are self-hosted (`@fontsource-variable/*` packages, bundled by Astro).
- Maps, videos and other embeds show a placeholder with a button and a plain link; the iframe is created only on click.
- The only third-party request on load is the site's own Firestore (EU, D-010).
- Contact forms that post to a third party (e.g. Google Apps Script) are fine: they run only when the visitor submits.

## Consequences
The site's privacy policy can state that nothing is loaded from third parties until the visitor asks for it.
The notary check verified this: the only external host on load is firestore.googleapis.com.
