/**
 * Cookieless analytics model (R4, R5, D-002).
 * No cookies, no browser storage, no fingerprint, no IP address. Each event is anonymous and stands alone.
 */

export type EventType = 'pageview' | 'engagement' | 'outbound' | 'notfound' | 'custom' | 'vital';
export type DeviceClass = 'mobile' | 'tablet' | 'desktop';

export interface AnalyticsEvent {
  /** Event type. */
  t: EventType;
  /** Page path without query string or fragment, e.g. `/en/about/`. */
  p: string;
  /** Locale of the page. */
  l: string;
  /** Day in UTC, `YYYY-MM-DD`. Stored for cheap range queries. */
  d: string;
  /** Hour of day 0-23 in UTC. */
  h: number;
  /** Unique visit: referrer empty or from another host (Simple Analytics method). Pageviews only. */
  u?: boolean;
  /** Referrer host, without path (`google.com`). Empty for direct/internal. */
  r?: string;
  /** utm_source / utm_medium / utm_campaign. */
  us?: string;
  um?: string;
  uc?: string;
  /** Browser family, OS family, device class. */
  b?: string;
  o?: string;
  dv?: DeviceClass;
  /** Visitor language, 2-letter (`el`). */
  vl?: string;
  /** Country (ISO 3166-1 alpha-2) derived from the time zone. Approximate. */
  c?: string;
  /** Engagement: seconds visible on the page. */
  s?: number;
  /** Outbound: target host. Custom: event name. Vital: metric name (LCP, CLS, INP). */
  n?: string;
  /** Vital: value (ms, or CLS x1000). */
  v?: number;
}

export const EVENT_TYPES: readonly EventType[] = ['pageview', 'engagement', 'outbound', 'notfound', 'custom', 'vital'];

const short = (s: unknown, n: number) => typeof s === 'string' && s.length <= n;

/** Same checks the Firestore security rules enforce; keep them in sync with firestore.rules. */
export function validateEvent(e: unknown): e is AnalyticsEvent {
  if (!e || typeof e !== 'object') return false;
  const ev = e as Record<string, unknown>;
  const allowed = new Set(['t', 'p', 'l', 'd', 'h', 'u', 'r', 'us', 'um', 'uc', 'b', 'o', 'dv', 'vl', 'c', 's', 'n', 'v']);
  if (Object.keys(ev).some((k) => !allowed.has(k))) return false;
  if (!EVENT_TYPES.includes(ev.t as EventType)) return false;
  if (!short(ev.p, 300) || !(ev.p as string).startsWith('/')) return false;
  if (!short(ev.l, 12)) return false;
  if (typeof ev.d !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(ev.d)) return false;
  if (typeof ev.h !== 'number' || !Number.isInteger(ev.h) || ev.h < 0 || ev.h > 23) return false;
  if (ev.u !== undefined && typeof ev.u !== 'boolean') return false;
  for (const k of ['r', 'us', 'um', 'uc', 'n']) if (ev[k] !== undefined && !short(ev[k], 100)) return false;
  for (const k of ['b', 'o', 'vl', 'c']) if (ev[k] !== undefined && !short(ev[k], 20)) return false;
  if (ev.dv !== undefined && !['mobile', 'tablet', 'desktop'].includes(ev.dv as string)) return false;
  if (ev.s !== undefined && (typeof ev.s !== 'number' || ev.s < 0 || ev.s > 86_400)) return false;
  if (ev.v !== undefined && (typeof ev.v !== 'number' || ev.v < 0 || ev.v > 1e7)) return false;
  return true;
}

/** Unique-visit heuristic: no referrer, or a referrer from a different host. */
export function isUniqueVisit(referrer: string, currentHost: string): boolean {
  const host = referrerHost(referrer);
  return !host || host !== stripWww(currentHost.toLowerCase());
}

const stripWww = (h: string) => h.replace(/^www\./, '');

export function referrerHost(referrer: string): string {
  if (!referrer) return '';
  try {
    return stripWww(new URL(referrer).hostname.toLowerCase());
  } catch {
    return '';
  }
}

export function deviceClass(viewportWidth: number, ua = ''): DeviceClass {
  if (/iPad|Tablet|PlayBook|Silk|Android(?!.*Mobile)/i.test(ua)) return 'tablet';
  if (/Mobi|iPhone|iPod|Android.*Mobile/i.test(ua)) return 'mobile';
  if (viewportWidth && viewportWidth < 640) return 'mobile';
  if (viewportWidth && viewportWidth < 1024) return 'tablet';
  return 'desktop';
}

/** Coarse browser and OS family from a user agent. Never stores the UA itself. */
export function parseUserAgent(ua: string): { browser: string; os: string } {
  const browser = /Edg\//.test(ua)
    ? 'Edge'
    : /OPR\/|Opera/.test(ua)
      ? 'Opera'
      : /SamsungBrowser/.test(ua)
        ? 'Samsung'
        : /Firefox\/|FxiOS/.test(ua)
          ? 'Firefox'
          : /CriOS|Chrome\//.test(ua)
            ? 'Chrome'
            : /Safari\//.test(ua)
              ? 'Safari'
              : /bot|crawl|spider|slurp/i.test(ua)
                ? 'Bot'
                : 'Other';
  const os = /Windows/.test(ua)
    ? 'Windows'
    : /iPhone|iPad|iPod/.test(ua)
      ? 'iOS'
      : /Mac OS X|Macintosh/.test(ua)
        ? 'macOS'
        : /Android/.test(ua)
          ? 'Android'
          : /CrOS/.test(ua)
            ? 'ChromeOS'
            : /Linux/.test(ua)
              ? 'Linux'
              : 'Other';
  return { browser, os };
}

export function isBot(ua: string): boolean {
  return /bot|crawl|spider|slurp|headless|lighthouse|pagespeed|preview|facebookexternalhit|whatsapp/i.test(ua);
}

/**
 * Approximate country from the IANA time zone, which the browser exposes without any permission.
 * Covers Europe (the main audience, D-010) and common other zones; anything else returns ''.
 */
const TZ_COUNTRY: Record<string, string> = {
  'Europe/Athens': 'GR', 'Asia/Nicosia': 'CY', 'Asia/Famagusta': 'CY', 'Europe/Nicosia': 'CY',
  'Europe/London': 'GB', 'Europe/Dublin': 'IE', 'Europe/Lisbon': 'PT', 'Atlantic/Madeira': 'PT', 'Atlantic/Azores': 'PT',
  'Europe/Madrid': 'ES', 'Atlantic/Canary': 'ES', 'Europe/Paris': 'FR', 'Europe/Brussels': 'BE', 'Europe/Amsterdam': 'NL',
  'Europe/Luxembourg': 'LU', 'Europe/Berlin': 'DE', 'Europe/Zurich': 'CH', 'Europe/Vienna': 'AT', 'Europe/Rome': 'IT',
  'Europe/Malta': 'MT', 'Europe/Copenhagen': 'DK', 'Europe/Oslo': 'NO', 'Europe/Stockholm': 'SE', 'Europe/Helsinki': 'FI',
  'Europe/Tallinn': 'EE', 'Europe/Riga': 'LV', 'Europe/Vilnius': 'LT', 'Europe/Warsaw': 'PL', 'Europe/Prague': 'CZ',
  'Europe/Bratislava': 'SK', 'Europe/Budapest': 'HU', 'Europe/Ljubljana': 'SI', 'Europe/Zagreb': 'HR', 'Europe/Belgrade': 'RS',
  'Europe/Sarajevo': 'BA', 'Europe/Podgorica': 'ME', 'Europe/Skopje': 'MK', 'Europe/Tirane': 'AL', 'Europe/Sofia': 'BG',
  'Europe/Bucharest': 'RO', 'Europe/Chisinau': 'MD', 'Europe/Istanbul': 'TR', 'Europe/Kyiv': 'UA', 'Europe/Kiev': 'UA',
  'Europe/Minsk': 'BY', 'Europe/Moscow': 'RU', 'Atlantic/Reykjavik': 'IS', 'Europe/Monaco': 'MC', 'Europe/Andorra': 'AD',
  'Europe/Vaduz': 'LI', 'Europe/San_Marino': 'SM', 'Europe/Vatican': 'VA', 'Europe/Gibraltar': 'GI',
  'America/New_York': 'US', 'America/Chicago': 'US', 'America/Denver': 'US', 'America/Los_Angeles': 'US', 'America/Phoenix': 'US',
  'America/Anchorage': 'US', 'Pacific/Honolulu': 'US', 'America/Detroit': 'US', 'America/Toronto': 'CA', 'America/Vancouver': 'CA',
  'America/Montreal': 'CA', 'America/Edmonton': 'CA', 'America/Mexico_City': 'MX', 'America/Sao_Paulo': 'BR',
  'America/Argentina/Buenos_Aires': 'AR', 'Australia/Sydney': 'AU', 'Australia/Melbourne': 'AU', 'Australia/Perth': 'AU',
  'Australia/Brisbane': 'AU', 'Australia/Adelaide': 'AU', 'Pacific/Auckland': 'NZ', 'Asia/Tokyo': 'JP', 'Asia/Shanghai': 'CN',
  'Asia/Hong_Kong': 'HK', 'Asia/Singapore': 'SG', 'Asia/Kolkata': 'IN', 'Asia/Calcutta': 'IN', 'Asia/Dubai': 'AE',
  'Asia/Jerusalem': 'IL', 'Asia/Tel_Aviv': 'IL', 'Asia/Beirut': 'LB', 'Africa/Cairo': 'EG', 'Africa/Johannesburg': 'ZA',
  'Asia/Seoul': 'KR', 'Asia/Bangkok': 'TH', 'Asia/Manila': 'PH', 'Asia/Jakarta': 'ID',
};

export function countryFromTimeZone(tz: string | undefined): string {
  return (tz && TZ_COUNTRY[tz]) || '';
}

export function utmFromSearch(search: string): { us?: string; um?: string; uc?: string } {
  const q = new URLSearchParams(search);
  const pick = (k: string) => q.get(k)?.slice(0, 100) || undefined;
  const out: { us?: string; um?: string; uc?: string } = {};
  const us = pick('utm_source') ?? pick('ref');
  const um = pick('utm_medium');
  const uc = pick('utm_campaign');
  if (us) out.us = us;
  if (um) out.um = um;
  if (uc) out.uc = uc;
  return out;
}

export function utcDay(d: Date): string {
  return d.toISOString().slice(0, 10);
}
