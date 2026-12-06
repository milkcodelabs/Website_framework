import { createServer, type Server } from 'node:http';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { checkUptime, crawl, checkTls } from '../src/checks.js';
import { estimateQuota, SPARK } from '../src/quota.js';
import { renderOverview, renderSite } from '../src/render.js';
import { Store } from '../src/store.js';
import type { SiteSnapshot } from '../src/collect.js';

const pages: Record<string, string> = {
  '/': '<html><head><script src="/_astro/a.js"></script></head><a href="/about/">About</a> <a href="/gone/">Gone</a> <a href="mailto:x@y.gr">m</a> <a href="https://external.example/">ext</a>',
  '/about/': '<html><a href="/">Home</a> <a href="/about/#team">team</a> <a href="/file.pdf">pdf</a>',
  '/file.pdf': 'PDF',
  '/_astro/a.js': 'x'.repeat(1000),
};
let server: Server;
let base = '';

beforeAll(async () => {
  server = createServer((req, res) => {
    const body = pages[req.url ?? ''];
    if (!body) {
      res.writeHead(404);
      return res.end('nope');
    }
    res.writeHead(200, { 'content-type': req.url!.endsWith('.js') ? 'text/javascript' : req.url!.endsWith('.pdf') ? 'application/pdf' : 'text/html' });
    res.end(body);
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
});
afterAll(() => server.close());

describe('checks', () => {
  it('uptime', async () => {
    expect((await checkUptime(base + '/')).ok).toBe(true);
    expect((await checkUptime('http://127.0.0.1:1/')).ok).toBe(false);
  });
  it('crawls internal pages and finds broken links', async () => {
    const r = await crawl(base + '/');
    expect(r.pages.sort()).toEqual([base + '/', base + '/about/']);
    expect(r.broken).toEqual([{ from: base + '/', to: base + '/gone/', status: 404 }]);
    expect(r.assetBytes).toBe(1000);
    expect(r.checkedLinks).toBe(4); // /, /about/, /gone/, /file.pdf (external skipped)
  });
  it('tls skips plain http', async () => {
    expect((await checkTls(base)).error).toBe('not https');
  });
});

describe('quota', () => {
  it('estimates usage against Spark limits', () => {
    const q = estimateQuota({ peakPageviews: 100, peakVisits: 40, peakEvents: 220, avgHtmlBytes: 20_000, assetBytes: 100_000 });
    expect(q[0]!.used).toBe(100 * 20_000 + 40 * 100_000);
    expect(q[1]!.used).toBe(200);
    expect(q[2]!.share).toBeCloseTo(220 / SPARK.firestoreWritesPerDay);
  });
});

const snap: SiteSnapshot = {
  siteId: 's1', name: 'Taverna <Nikos>', url: 'https://nikos.gr', takenAt: new Date().toISOString(), rolledUpDays: [],
  stats: {
    today: { pageviews: 5, visits: 3 }, d7: { pageviews: 50, visits: 30 }, d30: { pageviews: 200, visits: 120 },
    daily: [{ day: '2026-12-03', pageviews: 5, visits: 3 }], topPages: [['/', 100]], topSources: [['google.com', 50]], notFound: [],
  },
  pages: [{ pageId: 'home', locale: 'el', lastEditAt: new Date().toISOString(), lastEditBy: 'nikos@x.gr', version: 3, revisions: 3, keys: 4, missingTranslations: [] }],
  lastEdit: { at: new Date().toISOString(), by: 'nikos@x.gr', page: 'el/home' },
  editors: [{ email: 'nikos@x.gr', role: 'editor' }], uptime: { ok: true, status: 200, ms: 120 }, tls: { validTo: null, daysLeft: 50 },
  brokenLinks: [], crawledPages: 4, quota: [], warnings: [{ level: 'warning', message: '1 broken link(s)' }],
};

describe('store and render', () => {
  it('stores snapshots and runs', () => {
    const store = new Store(mkdtempSync(join(tmpdir(), 'wfp-')));
    store.save(snap);
    store.recordRun(true, 'ok');
    expect(store.latest('s1')?.name).toBe(snap.name);
    expect(store.lastRun()?.summary).toBe('ok');
    expect(store.history('s1')).toHaveLength(1);
    store.close();
  });
  it('renders escaped HTML', () => {
    const cfg = { port: 1, notify: false, quotaWarnAt: 0.7, sslWarnDays: 21, checkExternalLinks: false, maxCrawlPages: 10, dataDir: '', sites: [{ id: 's1', name: 'x', url: 'https://nikos.gr', locales: ['el'], defaultLocale: 'el' }] };
    const html = renderOverview(cfg, [snap], null);
    expect(html).toContain('Taverna &lt;Nikos&gt;');
    expect(html).toContain('1 warning(s)');
    expect(renderSite(snap)).toContain('nikos@x.gr');
  });
});
