/// <reference path="./virtual.d.ts" />
/**
 * Build-time text baking (D-004): fetch every page text doc once per build and render it into the HTML.
 * If the backend is unreachable (offline dev, new project), the default texts in code are used.
 */
import site from 'virtual:wf/config';
import type { PageTexts, RuntimeConfig } from '@wf/core';
import { GLOBAL_PAGE, pageDocId, pageIdFromPath, sanitizeRichText } from '@wf/core';
import { restListPages } from '@wf/firebase/rest';

let cache: Promise<Map<string, PageTexts>> | null = null;
let cachedAt = 0;

export function loadAllTexts(): Promise<Map<string, PageTexts>> {
  // In dev, refresh at most every 10 s so edits made in another tab show after a reload.
  if (cache && (import.meta.env.PROD || Date.now() - cachedAt < 10_000)) return cache;
  cachedAt = Date.now();
  cache = restListPages(site.backend)
    .then((pages) => new Map(pages.map((p) => [pageDocId(p.locale, p.pageId), p])))
    .catch((e) => {
      console.warn(`[wf] could not load texts from ${site.backend.projectId}, using defaults: ${e.message ?? e}`);
      return new Map();
    });
  return cache;
}

export function siteConfig() {
  return site;
}

export function currentLocale(astroLocale: string | undefined): string {
  return astroLocale && site.locales.includes(astroLocale) ? astroLocale : site.defaultLocale;
}

export function currentPageId(pathname: string): string {
  return pageIdFromPath(pathname, site.locales);
}

export async function bakedText(locale: string, pageId: string, key: string, fallbackHtml: string, plain: boolean): Promise<string> {
  const texts = await loadAllTexts();
  const v = texts.get(pageDocId(locale, pageId))?.texts[key];
  return sanitizeRichText(v || fallbackHtml, { plain }); // '' = use the default text
}

export async function runtimeConfig(locale: string, pageId: string, notFound = false, analytics = true): Promise<RuntimeConfig> {
  const texts = await loadAllTexts();
  const baked: Record<string, number> = {};
  for (const p of [pageId, GLOBAL_PAGE]) {
    const id = pageDocId(locale, p);
    baked[id] = texts.get(id)?.version ?? 0;
  }
  const b = site.backend;
  const adminLocale = site.adminLocale ?? (site.defaultLocale === 'el' ? 'el' : 'en');
  return {
    backend: b,
    projectId: b.projectId,
    apiKey: b.apiKey,
    databaseId: b.databaseId ?? '(default)',
    emulator: b.emulator,
    locale,
    locales: site.locales,
    pageId,
    baked,
    analytics: analytics && site.analytics?.enabled !== false,
    webVitals: site.analytics?.webVitals ?? false,
    outbound: site.analytics?.outbound ?? true,
    notFound,
    adminLocale,
  };
}

/** JSON safe to put inside a <script> element. */
export function scriptJson(x: unknown): string {
  return JSON.stringify(x).replace(/</g, '\\u003c').replace(/[\u2028\u2029]/g, (c) => '\\u' + c.charCodeAt(0).toString(16));
}
