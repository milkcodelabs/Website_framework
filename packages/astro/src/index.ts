/**
 * Astro integration for the website framework.
 *   import wf from '@wf/astro';
 *   import site from './site.config';
 *   export default defineConfig({ integrations: [wf(site)], i18n: i18nFor(site) });
 */
import type { AstroIntegration } from 'astro';
import type { SiteConfig } from '@wf/core';

const VIRTUAL = 'virtual:wf/config';

export default function wf(site: SiteConfig): AstroIntegration {
  return {
    name: '@wf/astro',
    hooks: {
      'astro:config:setup': ({ updateConfig, injectRoute, config }) => {
        updateConfig({
          site: config.site ?? site.url,
          vite: {
            ssr: { noExternal: ['@wf/astro'] },
            plugins: [
              {
                name: 'wf-config',
                resolveId: (id: string) => (id === VIRTUAL ? '\0' + VIRTUAL : undefined),
                load: (id: string) => (id === '\0' + VIRTUAL ? `export default ${JSON.stringify(site)};` : undefined),
              },
            ],
          },
        });
        injectRoute({ pattern: '/admin', entrypoint: '@wf/astro/AdminPage.astro', prerender: true });
      },
    },
  };
}

/** Astro i18n config matching the site's locales (default locale without URL prefix, D-009). */
export function i18nFor(site: SiteConfig) {
  return { locales: site.locales, defaultLocale: site.defaultLocale, routing: { prefixDefaultLocale: false } };
}

export type { SiteConfig } from '@wf/core';
export { defineSite } from '@wf/core';
