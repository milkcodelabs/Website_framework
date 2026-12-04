import { describe, expect, it } from 'vitest';
import {
  countryFromTimeZone, deviceClass, isUniqueVisit, parseUserAgent, referrerHost, utmFromSearch, validateEvent,
  type AnalyticsEvent,
} from '../src/analytics.js';
import { daysBetween, mergeRollups, rollupDay, topN } from '../src/rollup.js';
import { missingTranslations, pageDocId, pageIdFromPath, parsePageDocId } from '../src/content.js';
import { defineSite } from '../src/config.js';

const pv = (p: Partial<AnalyticsEvent> = {}): AnalyticsEvent => ({ t: 'pageview', p: '/', l: 'el', d: '2026-12-01', h: 10, ...p });

describe('analytics helpers', () => {
  it('unique visit heuristic', () => {
    expect(isUniqueVisit('', 'site.gr')).toBe(true);
    expect(isUniqueVisit('https://google.com/search', 'site.gr')).toBe(true);
    expect(isUniqueVisit('https://www.site.gr/about', 'site.gr')).toBe(false);
    expect(isUniqueVisit('https://site.gr/', 'www.site.gr')).toBe(false);
    expect(referrerHost('not a url')).toBe('');
  });
  it('user agent parsing', () => {
    const chromeWin = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
    const safariIos = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
    const edge = chromeWin + ' Edg/131.0';
    expect(parseUserAgent(chromeWin)).toEqual({ browser: 'Chrome', os: 'Windows' });
    expect(parseUserAgent(safariIos)).toEqual({ browser: 'Safari', os: 'iOS' });
    expect(parseUserAgent(edge).browser).toBe('Edge');
    expect(deviceClass(390, safariIos)).toBe('mobile');
    expect(deviceClass(1440, chromeWin)).toBe('desktop');
    expect(deviceClass(800, '')).toBe('tablet');
  });
  it('time zone to country', () => {
    expect(countryFromTimeZone('Europe/Athens')).toBe('GR');
    expect(countryFromTimeZone('Mars/Base')).toBe('');
    expect(countryFromTimeZone(undefined)).toBe('');
  });
  it('utm parsing', () => {
    expect(utmFromSearch('?utm_source=fb&utm_medium=social&x=1')).toEqual({ us: 'fb', um: 'social' });
  });
  it('event validation mirrors the rules', () => {
    expect(validateEvent(pv({ u: true, r: 'google.com', b: 'Chrome', o: 'Windows', dv: 'desktop', c: 'GR', vl: 'el' }))).toBe(true);
    expect(validateEvent({ ...pv(), ip: '1.2.3.4' })).toBe(false);
    expect(validateEvent(pv({ p: 'no-slash' }))).toBe(false);
    expect(validateEvent(pv({ h: 24 }))).toBe(false);
    expect(validateEvent(pv({ t: 'evil' as never }))).toBe(false);
    expect(validateEvent(pv({ r: 'x'.repeat(101) }))).toBe(false);
  });
});

describe('rollups', () => {
  const events: AnalyticsEvent[] = [
    pv({ u: true, r: 'google.com', c: 'GR', b: 'Chrome', dv: 'mobile' }),
    pv({ p: '/about/' }),
    pv({ u: true, p: '/en/', l: 'en', c: 'DE', h: 11 }),
    { t: 'engagement', p: '/', l: 'el', d: '2026-12-01', h: 10, s: 5, u: true },
    { t: 'engagement', p: '/about/', l: 'el', d: '2026-12-01', h: 10, s: 40 },
    { t: 'notfound', p: '/missing', l: 'el', d: '2026-12-01', h: 10 },
    { t: 'vital', p: '/', l: 'el', d: '2026-12-01', h: 10, n: 'LCP', v: 1200 },
    pv({ d: '2026-12-02' }),
  ];
  it('rolls up one day', () => {
    const r = rollupDay('2026-12-01', events);
    expect(r.pageviews).toBe(3);
    expect(r.visits).toBe(2);
    expect(r.bounces).toBe(1);
    expect(r.engagedSeconds).toBe(45);
    expect(r.pages).toEqual({ '/': 1, '/about/': 1, '/en/': 1 });
    expect(r.referrers).toEqual({ 'google.com': 1, '(direct)': 1 });
    expect(r.countries).toEqual({ GR: 1, DE: 1 });
    expect(r.hours[10]).toBe(2);
    expect(r.notFound).toEqual({ '/missing': 1 });
    expect(r.vitals.LCP).toEqual({ sum: 1200, count: 1 });
  });
  it('merges and ranks', () => {
    const t = mergeRollups([rollupDay('2026-12-01', events), rollupDay('2026-12-02', events)]);
    expect(t.pageviews).toBe(4);
    expect(topN(t.pages, 1)).toEqual([['/', 2]]);
  });
  it('lists days', () => {
    expect(daysBetween('2026-12-30', '2027-01-02')).toEqual(['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02']);
  });
});

describe('content model', () => {
  it('doc ids', () => {
    expect(pageDocId('el', 'home')).toBe('el__home');
    expect(parsePageDocId('en__about-team')).toEqual({ locale: 'en', pageId: 'about-team' });
    expect(() => pageDocId('el', '../x')).toThrow();
  });
  it('page ids from paths', () => {
    expect(pageIdFromPath('/', ['el', 'en'])).toBe('home');
    expect(pageIdFromPath('/en/', ['el', 'en'])).toBe('home');
    expect(pageIdFromPath('/en/about/team/', ['el', 'en'])).toBe('about-team');
    expect(pageIdFromPath('/contact.html?x=1', [])).toBe('contact');
  });
  it('missing translations', () => {
    expect(missingTranslations({ a: 'A', b: 'B', c: '' }, { a: 'Α', b: ' ' })).toEqual(['b']);
  });
  it('site config validation', () => {
    expect(() =>
      defineSite({ id: 'x', name: 'x', url: 'https://x', locales: ['el'], defaultLocale: 'en', backend: { kind: 'firebase', apiKey: 'k', projectId: 'p' } }),
    ).toThrow();
  });
});
