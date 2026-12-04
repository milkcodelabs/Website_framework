# Migrating an existing Astro site

Learned on the notary site (2026-12-04, `sites/notary`).

1. **Never modify the original folder.** Copy from it into `sites/<name>/` (D-017).
2. Start from `templates/starter-site` config files (`firebase.json`, `astro.config.mjs` with `wf(site)` + `i18nFor(site)`, `site.config.ts`), and keep the site's own Vite plugins (e.g. Tailwind).
3. Fix filename case to match imports (gotchas).
4. Keep the site's translation tables as the default texts. Add a small `<T k>` wrapper around `<Editable>` that takes the default from them.
   Move hardcoded texts into the tables. Mark nav/footer/contact details `global`, headings and button labels `plain`.
5. Collapse per-language copies of pages into one component plus `src/pages/[lang]/*.astro` with `getStaticPaths`. Diff the copies first: they drift.
6. Put `<WfHead />` in the layout head and drop the site's own hreflang links (WfHead emits them, trailing-slash URLs).
7. Apply D-018: self-host fonts, click-to-load embeds.
8. Verify: build the original and the migrated site with the same images, compare page text and screenshots per locale,
   and run an emulator check of edit → live overlay (see `sites/notary/test/editor-check.mjs`).
