/**
 * Minimal Firestore REST client for public visitors (R3): no Firebase SDK, a few hundred bytes minified.
 * Reads page texts and creates analytics events. Both are allowed for anonymous users by firestore.rules.
 */
import type { AnalyticsEvent, Locale, PageId, PageTexts } from '@wf/core';
import { pageDocId } from '@wf/core';

export interface RestConfig {
  projectId: string;
  apiKey: string;
  databaseId?: string;
  emulator?: { host: string; firestorePort: number } | undefined;
}

type FsValue =
  | { stringValue: string }
  | { integerValue: string }
  | { doubleValue: number }
  | { booleanValue: boolean }
  | { timestampValue: string }
  | { nullValue: null }
  | { mapValue: { fields?: Record<string, FsValue> } }
  | { arrayValue: { values?: FsValue[] } };

export function documentsUrl(cfg: RestConfig): string {
  const base = cfg.emulator ? `http://${cfg.emulator.host}:${cfg.emulator.firestorePort}` : 'https://firestore.googleapis.com';
  return `${base}/v1/projects/${cfg.projectId}/databases/${encodeURIComponent(cfg.databaseId ?? '(default)')}/documents`;
}

export function fromFs(v: FsValue | undefined): unknown {
  if (!v) return undefined;
  if ('stringValue' in v) return v.stringValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return v.doubleValue;
  if ('booleanValue' in v) return v.booleanValue;
  if ('timestampValue' in v) return v.timestampValue;
  if ('nullValue' in v) return null;
  if ('mapValue' in v) {
    const o: Record<string, unknown> = {};
    for (const [k, x] of Object.entries(v.mapValue.fields ?? {})) o[k] = fromFs(x);
    return o;
  }
  if ('arrayValue' in v) return (v.arrayValue.values ?? []).map(fromFs);
  return undefined;
}

export function toFs(x: unknown): FsValue {
  if (x === null || x === undefined) return { nullValue: null };
  if (typeof x === 'string') return { stringValue: x };
  if (typeof x === 'boolean') return { booleanValue: x };
  if (typeof x === 'number') return Number.isInteger(x) ? { integerValue: String(x) } : { doubleValue: x };
  if (Array.isArray(x)) return { arrayValue: { values: x.map(toFs) } };
  const fields: Record<string, FsValue> = {};
  for (const [k, v] of Object.entries(x as object)) if (v !== undefined) fields[k] = toFs(v);
  return { mapValue: { fields } };
}

export function docToPageTexts(doc: { name?: string; fields?: Record<string, FsValue> }): PageTexts | null {
  const f = fromFs({ mapValue: { fields: doc.fields ?? {} } }) as Record<string, unknown>;
  if (typeof f.locale !== 'string' || typeof f.pageId !== 'string') return null;
  return {
    locale: f.locale,
    pageId: f.pageId,
    version: typeof f.version === 'number' ? f.version : 0,
    texts: (f.texts as Record<string, string>) ?? {},
    updatedAt: (f.updatedAt as string) ?? null,
    updatedBy: (f.updatedBy as string) ?? null,
  };
}

export async function restGetPageTexts(cfg: RestConfig, locale: Locale, pageId: PageId, fetchImpl: typeof fetch = fetch): Promise<PageTexts | null> {
  const res = await fetchImpl(`${documentsUrl(cfg)}/pages/${pageDocId(locale, pageId)}?key=${cfg.apiKey}`);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Firestore read failed: ${res.status}`);
  return docToPageTexts(await res.json());
}

/** Lists every page text doc. Used at build time to bake texts into the HTML (D-004). */
export async function restListPages(cfg: RestConfig, fetchImpl: typeof fetch = fetch): Promise<PageTexts[]> {
  const out: PageTexts[] = [];
  let token = '';
  for (let i = 0; i < 100; i++) {
    const url = `${documentsUrl(cfg)}/pages?pageSize=300&key=${cfg.apiKey}${token ? `&pageToken=${encodeURIComponent(token)}` : ''}`;
    const res = await fetchImpl(url);
    if (!res.ok) throw new Error(`Firestore list failed: ${res.status}`);
    const body = (await res.json()) as { documents?: { fields?: Record<string, FsValue> }[]; nextPageToken?: string };
    for (const d of body.documents ?? []) {
      const p = docToPageTexts(d);
      if (p) out.push(p);
    }
    if (!body.nextPageToken) break;
    token = body.nextPageToken;
  }
  return out;
}

/** Fire-and-forget event write. `keepalive` lets it survive page unload. Never throws. */
export function restSendEvent(cfg: RestConfig, event: AnalyticsEvent, fetchImpl: typeof fetch = fetch): void {
  const fields = (toFs(event) as { mapValue: { fields: Record<string, FsValue> } }).mapValue.fields;
  // Event fields `s` and `v` may be integers; the rules accept any number.
  try {
    fetchImpl(`${documentsUrl(cfg)}/analytics_events?key=${cfg.apiKey}`, {
      method: 'POST',
      keepalive: true,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ fields }),
      credentials: 'omit',
    }).catch(() => {});
  } catch {
    /* analytics must never break the page */
  }
}
