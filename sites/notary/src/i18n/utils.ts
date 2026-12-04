// src/i18n/utils.ts
// ui.ts is copied unchanged from the original site; extra.ts adds keys for texts that were hardcoded.
import { ui, defaultLang } from './ui';
import { extra } from './extra';

export type Lang = keyof typeof ui;
export type UIKey = keyof (typeof ui)[typeof defaultLang];

// Get the current language from the URL (e.g. /en/about -> 'en')
export function getLangFromUrl(url: URL): Lang {
  const [, lang] = url.pathname.split('/');
  if (lang && lang in ui) return lang as Lang;
  return defaultLang;
}

/** Default (fallback) text for a key, falling back to Greek like the original site. Editors override it live. */
export function useTranslations(lang: Lang) {
  return function t(key: UIKey | string): string {
    const l = ui[lang] as Record<string, string>;
    const d = ui[defaultLang] as Record<string, string>;
    return l[key] || extra[lang]?.[key] || d[key] || extra[defaultLang]?.[key] || '';
  };
}

/** Link to a path in the given language (Greek has no prefix). Trailing slash matches the framework build. */
export function localeUrl(lang: Lang, path: string) {
  const p = path === '/' ? '/' : path.replace(/\/?$/, '/');
  return lang === defaultLang ? p : `/${lang}${p}`;
}

/** Path without the language prefix, e.g. /en/services/ -> /services/ */
export function basePathOf(url: URL, lang: Lang) {
  const p = url.pathname;
  return lang !== defaultLang && p.startsWith(`/${lang}/`) ? p.slice(lang.length + 1) : p;
}

/** Static paths for the non-default languages, for src/pages/[lang]/*.astro */
export function otherLangPaths() {
  return (Object.keys(ui) as Lang[]).filter((l) => l !== defaultLang).map((lang) => ({ params: { lang } }));
}
