// @ts-check
import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';
import wf, { i18nFor } from '@wf/astro';
import site from './site.config.ts';

export default defineConfig({
  site: site.url,
  output: 'static',
  trailingSlash: 'always',
  build: { format: 'directory' },
  i18n: i18nFor(site),
  integrations: [wf(site)],
  vite: { plugins: [tailwindcss()] },
});
