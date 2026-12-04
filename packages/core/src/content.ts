/** Editable text model (D-004, D-008, D-009). */

export type Locale = string;
/** Stable id of an editable piece of text, e.g. `home.hero.title`. Dots and dashes allowed. */
export type TextKey = string;
/** Page id. `_global` holds texts shared by all pages (nav, footer). */
export type PageId = string;

export const GLOBAL_PAGE: PageId = '_global';

export interface PageTexts {
  locale: Locale;
  pageId: PageId;
  /** Monotonic counter, bumped on every save. Baked into the HTML at build time. */
  version: number;
  texts: Record<TextKey, string>;
  updatedAt: string | null; // ISO timestamp
  updatedBy: string | null; // editor email or uid
}

export interface Revision {
  id: string;
  locale: Locale;
  pageId: PageId;
  version: number;
  /** Only the keys that changed, with old and new value. */
  changes: Record<TextKey, { from: string | null; to: string }>;
  at: string;
  by: string;
}

const KEY_RE = /^[A-Za-z0-9_][A-Za-z0-9_.-]{0,127}$/;
const ID_RE = /^[A-Za-z0-9_][A-Za-z0-9_-]{0,99}$/;
const LOCALE_RE = /^[a-z]{2,3}(-[A-Za-z0-9]{2,8})?$/;

export function isValidTextKey(k: string): boolean {
  return KEY_RE.test(k);
}
export function isValidPageId(p: string): boolean {
  return ID_RE.test(p);
}
export function isValidLocale(l: string): boolean {
  return LOCALE_RE.test(l);
}

/** Firestore doc id for a page in a locale: one doc per page per locale (D-009). */
export function pageDocId(locale: Locale, pageId: PageId): string {
  if (!isValidLocale(locale)) throw new Error(`Invalid locale: ${locale}`);
  if (!isValidPageId(pageId)) throw new Error(`Invalid page id: ${pageId}`);
  return `${locale}__${pageId}`;
}

export function parsePageDocId(id: string): { locale: Locale; pageId: PageId } | null {
  const i = id.indexOf('__');
  if (i < 0) return null;
  const locale = id.slice(0, i);
  const pageId = id.slice(i + 2);
  return isValidLocale(locale) && isValidPageId(pageId) ? { locale, pageId } : null;
}

/**
 * Derive a page id from a URL path, ignoring the locale prefix.
 * `/` -> `home`, `/en/about/team/` -> `about-team`.
 */
export function pageIdFromPath(path: string, locales: Locale[] = []): PageId {
  const parts = path.split(/[?#]/)[0]!.split('/').filter(Boolean);
  if (parts.length && locales.includes(parts[0]!)) parts.shift();
  if (parts.length && /\.html?$/.test(parts[parts.length - 1]!)) {
    parts[parts.length - 1] = parts[parts.length - 1]!.replace(/\.html?$/, '');
    if (parts[parts.length - 1] === 'index') parts.pop();
  }
  const id = parts.join('-').replace(/[^A-Za-z0-9_-]/g, '_');
  return id || 'home';
}

/** Keys present in the reference locale texts but missing or empty in another locale. */
export function missingTranslations(
  reference: Record<TextKey, string>,
  other: Record<TextKey, string>,
): TextKey[] {
  return Object.keys(reference)
    .filter((k) => reference[k] && !other[k]?.trim())
    .sort();
}
