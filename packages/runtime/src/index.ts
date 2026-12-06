/**
 * Visitor runtime. Runs on every page for every visitor, so it must stay tiny and must never
 * read or write cookies or browser storage (R5). Edit mode is entered only via the `#edit` hash
 * (or the /admin page), never via a stored flag.
 */
import type { AnalyticsEvent, PageTexts, RuntimeConfig } from '@wf/core';
import {
  GLOBAL_PAGE, countryFromTimeZone, deviceClass, isBot, isUniqueVisit, pageDocId, parseUserAgent, referrerHost,
  sanitizeRichText, utcDay, utmFromSearch,
} from '@wf/core';
import { restGetPageTexts, restSendEvent } from '@wf/firebase/rest';

export interface RuntimeHooks {
  /** Lazily loads and starts the editor. Called only in edit mode. */
  loadEditor?: (cfg: RuntimeConfig) => Promise<void>;
  fetchImpl?: typeof fetch;
}

export function readConfig(doc: Document = document): RuntimeConfig | null {
  const el = doc.getElementById('wf-config');
  if (!el?.textContent) return null;
  try {
    return JSON.parse(el.textContent) as RuntimeConfig;
  } catch {
    return null;
  }
}

export function isEditMode(loc: Location = location): boolean {
  return loc.hash === '#edit' || new URLSearchParams(loc.search).has('wf-edit');
}

/** Applies texts to every `[data-edit]` element of the given page doc. Returns number of elements changed. */
export function applyTexts(root: ParentNode, page: PageTexts, isGlobal: boolean): number {
  let n = 0;
  root.querySelectorAll<HTMLElement>('[data-edit]').forEach((el) => {
    const belongsToGlobal = el.dataset.editPage === GLOBAL_PAGE;
    if (belongsToGlobal !== isGlobal) return;
    const key = el.dataset.edit!;
    const value = page.texts[key];
    // An empty value means "use the default text" (e.g. after undoing the first edit).
    if (!value || el.dataset.editLock === '1') return;
    const html = sanitizeRichText(value, { plain: el.hasAttribute('data-plain') });
    if (el.innerHTML !== html) {
      el.innerHTML = html;
      n++;
    }
  });
  return n;
}

/** Loads newer texts than the ones baked into the HTML and applies them. */
export async function overlay(cfg: RuntimeConfig, fetchImpl: typeof fetch = fetch): Promise<void> {
  const targets: [string, boolean][] = [[cfg.pageId, false]];
  if (document.querySelector(`[data-edit-page="${GLOBAL_PAGE}"]`)) targets.push([GLOBAL_PAGE, true]);
  await Promise.all(
    targets.map(async ([pageId, isGlobal]) => {
      try {
        const page = await restGetPageTexts(cfg, cfg.locale, pageId, fetchImpl);
        if (page && page.version > (cfg.baked[pageDocId(cfg.locale, pageId)] ?? 0)) applyTexts(document, page, isGlobal);
      } catch {
        /* keep baked text */
      }
    }),
  );
}

export function baseEvent(cfg: RuntimeConfig, t: AnalyticsEvent['t'], now = new Date()): AnalyticsEvent {
  return { t, p: location.pathname.slice(0, 300) || '/', l: cfg.locale, d: utcDay(now), h: now.getUTCHours() };
}

export function startAnalytics(cfg: RuntimeConfig, fetchImpl: typeof fetch = fetch): void {
  const ua = navigator.userAgent;
  if (!cfg.analytics || isBot(ua) || (navigator as Navigator & { webdriver?: boolean }).webdriver) return;
  const send = (e: AnalyticsEvent) => restSendEvent(cfg, e, fetchImpl);
  const unique = isUniqueVisit(document.referrer, location.hostname);
  const { browser, os } = parseUserAgent(ua);
  let tz: string | undefined;
  try {
    tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch {
    /* ignore */
  }

  const pv: AnalyticsEvent = {
    ...baseEvent(cfg, cfg.notFound ? 'notfound' : 'pageview'),
    u: unique,
    ...(unique
      ? {
          r: referrerHost(document.referrer),
          ...utmFromSearch(location.search),
          b: browser,
          o: os,
          dv: deviceClass(innerWidth, ua),
          vl: (navigator.language || '').slice(0, 2).toLowerCase(),
          c: countryFromTimeZone(tz),
        }
      : {}),
  };
  for (const k of Object.keys(pv) as (keyof AnalyticsEvent)[]) if (pv[k] === '' || pv[k] === undefined) delete pv[k];
  send(pv);
  if (cfg.notFound) return;

  // Time on page (visible time only), sent once when the page is hidden.
  let visibleSince = document.visibilityState === 'visible' ? performance.now() : 0;
  let visibleMs = 0;
  let sent = false;
  const vitals: Record<string, number> = {};
  const flush = () => {
    if (visibleSince) visibleMs += performance.now() - visibleSince;
    visibleSince = 0;
    if (sent) return;
    sent = true;
    send({ ...baseEvent(cfg, 'engagement'), s: Math.min(86_400, Math.round(visibleMs / 100) / 10), u: unique });
    for (const [n, v] of Object.entries(vitals)) send({ ...baseEvent(cfg, 'vital'), n, v: Math.round(v) });
  };
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flush();
    else if (!visibleSince) visibleSince = performance.now();
  });
  addEventListener('pagehide', flush);

  if (cfg.outbound) {
    document.addEventListener(
      'click',
      (ev) => {
        const a = (ev.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
        if (!a) return;
        try {
          const u = new URL(a.href, location.href);
          if (/^https?:$/.test(u.protocol) && u.hostname !== location.hostname) {
            send({ ...baseEvent(cfg, 'outbound'), n: u.hostname.replace(/^www\./, '').slice(0, 100) });
          }
        } catch {
          /* ignore */
        }
      },
      { capture: true },
    );
  }

  if (cfg.webVitals && typeof PerformanceObserver !== 'undefined') {
    try {
      new PerformanceObserver((l) => {
        const last = l.getEntries().at(-1);
        if (last) vitals.LCP = last.startTime;
      }).observe({ type: 'largest-contentful-paint', buffered: true });
      new PerformanceObserver((l) => {
        for (const e of l.getEntries() as (PerformanceEntry & { value: number; hadRecentInput: boolean })[]) {
          if (!e.hadRecentInput) vitals.CLS = (vitals.CLS ?? 0) + e.value * 1000;
        }
      }).observe({ type: 'layout-shift', buffered: true });
    } catch {
      /* unsupported */
    }
  }
}

export function startRuntime(hooks: RuntimeHooks = {}): void {
  const cfg = readConfig();
  if (!cfg) return;
  const f = hooks.fetchImpl ?? fetch.bind(globalThis);
  void overlay(cfg, f);
  if (isEditMode()) {
    hooks.loadEditor?.(cfg).catch((e) => console.error('[wf] editor failed to load', e));
    return; // editors are not counted
  }
  startAnalytics(cfg, f);
  addEventListener('hashchange', () => {
    if (isEditMode()) hooks.loadEditor?.(cfg);
  });
}
