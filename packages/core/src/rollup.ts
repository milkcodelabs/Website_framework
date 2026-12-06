/** Aggregation of raw analytics events into daily rollups (R4). Used by the dashboard and the overview panel. */
import type { AnalyticsEvent } from './analytics.js';

export type Counter = Record<string, number>;

export interface DailyRollup {
  day: string; // YYYY-MM-DD (UTC)
  pageviews: number;
  visits: number; // unique visits (referrer heuristic)
  /** Visits that saw exactly one page are not knowable without identifiers; we use entry pageviews with
   * an engagement under 10 s as the bounce proxy. */
  bounces: number;
  engagedSeconds: number;
  engagementSamples: number;
  pages: Counter;
  entryPages: Counter;
  referrers: Counter;
  utmSources: Counter;
  browsers: Counter;
  os: Counter;
  devices: Counter;
  languages: Counter;
  countries: Counter;
  locales: Counter;
  hours: number[]; // 24 buckets of pageviews
  notFound: Counter;
  outbound: Counter;
  custom: Counter;
  vitals: Record<string, { sum: number; count: number }>;
}

export function emptyRollup(day: string): DailyRollup {
  return {
    day, pageviews: 0, visits: 0, bounces: 0, engagedSeconds: 0, engagementSamples: 0,
    pages: {}, entryPages: {}, referrers: {}, utmSources: {}, browsers: {}, os: {}, devices: {},
    languages: {}, countries: {}, locales: {}, hours: new Array(24).fill(0), notFound: {}, outbound: {}, custom: {}, vitals: {},
  };
}

/**
 * Counter keys come from anonymous visitors, so they must be safe as object keys and as Firestore field
 * names: `__proto__` would pollute prototypes and `__x__` is reserved by Firestore (D-022).
 */
export function safeKey(k: string): string {
  return k === '__proto__' || /^__.*__$/.test(k) ? `~${k}` : k;
}
const own = (o: object, k: string) => Object.prototype.hasOwnProperty.call(o, k);

const inc = (c: Counter, k: string | undefined, n = 1) => {
  if (!k) return;
  k = safeKey(k);
  c[k] = (own(c, k) ? c[k]! : 0) + n;
};

/** Rolls up events for one day. Events from other days are ignored. */
export function rollupDay(day: string, events: Iterable<AnalyticsEvent>): DailyRollup {
  const r = emptyRollup(day);
  for (const e of events) {
    if (e.d !== day) continue;
    switch (e.t) {
      case 'pageview':
        r.pageviews++;
        inc(r.pages, e.p);
        inc(r.locales, e.l);
        if (Number.isInteger(e.h) && e.h >= 0 && e.h <= 23) r.hours[e.h] = (r.hours[e.h] ?? 0) + 1;
        if (e.u) {
          r.visits++;
          inc(r.entryPages, e.p);
          inc(r.referrers, e.r || '(direct)');
          inc(r.utmSources, e.us);
          inc(r.browsers, e.b);
          inc(r.os, e.o);
          inc(r.devices, e.dv);
          inc(r.languages, e.vl);
          inc(r.countries, e.c || '??');
        }
        break;
      case 'engagement':
        if (typeof e.s === 'number' && Number.isFinite(e.s)) {
          r.engagedSeconds += e.s;
          r.engagementSamples++;
          if (e.u && e.s < 10) r.bounces++;
        }
        break;
      case 'notfound':
        inc(r.notFound, e.p);
        break;
      case 'outbound':
        inc(r.outbound, e.n);
        break;
      case 'custom':
        inc(r.custom, e.n);
        break;
      case 'vital':
        if (e.n && typeof e.v === 'number' && Number.isFinite(e.v)) {
          const n = safeKey(e.n);
          if (!own(r.vitals, n)) r.vitals[n] = { sum: 0, count: 0 };
          const v = r.vitals[n]!;
          v.sum += e.v;
          v.count++;
        }
        break;
    }
  }
  return r;
}

function mergeCounter(a: Counter, b: Counter) {
  for (const [k, v] of Object.entries(b)) a[k] = (own(a, k) ? a[k]! : 0) + v;
}

/** Sums several daily rollups into one total (for 7/30-day views). */
export function mergeRollups(rollups: DailyRollup[], label = 'total'): DailyRollup {
  const t = emptyRollup(label);
  for (const r of rollups) {
    t.pageviews += r.pageviews;
    t.visits += r.visits;
    t.bounces += r.bounces;
    t.engagedSeconds += r.engagedSeconds;
    t.engagementSamples += r.engagementSamples;
    for (const k of ['pages', 'entryPages', 'referrers', 'utmSources', 'browsers', 'os', 'devices', 'languages', 'countries', 'locales', 'notFound', 'outbound', 'custom'] as const) {
      mergeCounter(t[k], r[k]);
    }
    r.hours.forEach((v, i) => (t.hours[i] = (t.hours[i] ?? 0) + v));
    for (const [k, v] of Object.entries(r.vitals)) {
      if (!own(t.vitals, k)) t.vitals[k] = { sum: 0, count: 0 };
      const x = t.vitals[k]!;
      x.sum += v.sum;
      x.count += v.count;
    }
  }
  return t;
}

export function topN(c: Counter, n = 10): [string, number][] {
  return Object.entries(c).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, n);
}

/** Inclusive list of UTC days between two YYYY-MM-DD dates. */
export function daysBetween(from: string, to: string): string[] {
  const out: string[] = [];
  const d = new Date(from + 'T00:00:00Z');
  const end = new Date(to + 'T00:00:00Z');
  while (d <= end && out.length < 3660) {
    out.push(d.toISOString().slice(0, 10));
    d.setUTCDate(d.getUTCDate() + 1);
  }
  return out;
}
