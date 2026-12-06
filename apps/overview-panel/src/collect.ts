/** Daily collection for every site (R7, D-011). */
import type { DailyRollup } from '@wf/core';
import { daysBetween, mergeRollups, missingTranslations, rollupDay, topN, utcDay } from '@wf/core';
import { createAdminClient, type AdminClient } from '@wf/firebase/admin';
import type { PanelConfig, SiteEntry } from './config.js';
import { checkTls, checkUptime, crawl, type BrokenLink, type TlsResult, type UptimeResult } from './checks.js';
import { estimateQuota, type QuotaItem } from './quota.js';
import { notify } from './notify.js';
import type { Store } from './store.js';

export interface PageStatus {
  pageId: string;
  locale: string;
  lastEditAt: string | null;
  lastEditBy: string | null;
  version: number;
  revisions: number;
  keys: number;
  missingTranslations: string[];
}

export interface Warning {
  level: 'warning' | 'critical';
  message: string;
}

export interface SiteSnapshot {
  siteId: string;
  name: string;
  url: string;
  takenAt: string;
  error?: string;
  rolledUpDays: string[];
  stats: {
    today: { pageviews: number; visits: number };
    d7: { pageviews: number; visits: number };
    d30: { pageviews: number; visits: number };
    daily: { day: string; pageviews: number; visits: number }[];
    topPages: [string, number][];
    topSources: [string, number][];
    notFound: [string, number][];
  } | null;
  pages: PageStatus[];
  lastEdit: { at: string; by: string | null; page: string } | null;
  editors: { email: string | null; role: string }[];
  uptime: UptimeResult | null;
  tls: TlsResult | null;
  brokenLinks: BrokenLink[];
  crawledPages: number;
  quota: QuotaItem[];
  warnings: Warning[];
}

const sum = (rs: DailyRollup[]) => {
  const m = mergeRollups(rs);
  return { pageviews: m.pageviews, visits: m.visits };
};

const eventsIn = (r: DailyRollup) =>
  r.pageviews + r.engagementSamples +
  [r.notFound, r.outbound, r.custom].reduce((a, c) => a + Object.values(c).reduce((x, y) => x + y, 0), 0) +
  Object.values(r.vitals).reduce((a, v) => a + v.count, 0);

export async function collectSite(site: SiteEntry, cfg: PanelConfig, now = new Date()): Promise<SiteSnapshot> {
  const snap: SiteSnapshot = {
    siteId: site.id, name: site.name, url: site.url, takenAt: now.toISOString(), rolledUpDays: [], stats: null,
    pages: [], lastEdit: null, editors: [], uptime: null, tls: null, brokenLinks: [], crawledPages: 0, quota: [], warnings: [],
  };
  const warn = (level: Warning['level'], message: string) => snap.warnings.push({ level, message });

  // Health checks first: they work even when the Firebase side fails.
  const [uptime, tls, crawlRes] = await Promise.all([
    checkUptime(site.url),
    checkTls(site.url),
    crawl(site.url, { maxPages: cfg.maxCrawlPages, external: cfg.checkExternalLinks }).catch(() => null),
  ]);
  snap.uptime = uptime;
  snap.tls = tls;
  if (!uptime.ok) warn('critical', `Site is down: ${uptime.status || uptime.error}`);
  if (tls.daysLeft !== null && tls.daysLeft < cfg.sslWarnDays) warn(tls.daysLeft < 7 ? 'critical' : 'warning', `SSL certificate expires in ${tls.daysLeft} days`);
  if (site.url.startsWith('https:') && tls.error) warn('warning', `SSL check failed: ${tls.error}`);
  if (crawlRes) {
    snap.brokenLinks = crawlRes.broken;
    snap.crawledPages = crawlRes.pages.length;
    if (crawlRes.broken.length) warn('warning', `${crawlRes.broken.length} broken link(s)`);
  }

  let admin: AdminClient | null = null;
  try {
    admin = createAdminClient({
      name: `panel-${site.id}-${now.getTime()}`,
      serviceAccountPath: site.serviceAccount,
      projectId: site.projectId,
      emulator: site.emulator,
    });
    const today = utcDay(now);
    try {
      snap.rolledUpDays = await admin.rollupPendingDays({ today });
    } catch (e) {
      // Keep collecting the rest; the message names only days, never visitor data (D-022).
      warn('warning', String((e as Error).message ?? e).slice(0, 200));
    }

    const from = new Date(now);
    from.setUTCDate(from.getUTCDate() - 29);
    const stored = new Map((await admin.getRollups(utcDay(from), today)).map((r) => [r.day, r]));
    const days: DailyRollup[] = [];
    for (const d of daysBetween(utcDay(from), today)) {
      days.push(stored.get(d) ?? (d === today ? rollupDay(d, await admin.getEvents(d)) : rollupDay(d, [])));
    }
    const last7 = days.slice(-7);
    const total30 = mergeRollups(days);
    snap.stats = {
      today: sum(days.slice(-1)),
      d7: sum(last7),
      d30: sum(days),
      daily: days.map((d) => ({ day: d.day, pageviews: d.pageviews, visits: d.visits })),
      topPages: topN(total30.pages, 10),
      topSources: topN(total30.referrers, 10),
      notFound: topN(total30.notFound, 10),
    };
    if (snap.stats.notFound.length) warn('warning', `${snap.stats.notFound.reduce((a, [, n]) => a + n, 0)} visits to missing pages (404) in 30 days`);

    const pages = await admin.listPages();
    const editorList = await admin.listEditors();
    // Page docs store the editor's uid since D-023 (older docs still hold an email).
    const editorEmail = new Map(editorList.map((e) => [e.uid, e.email]));
    const who = (by: string | null | undefined) => (by ? (editorEmail.get(by) ?? by) : null);
    const byPage = new Map<string, Map<string, (typeof pages)[number]>>();
    for (const p of pages) {
      if (!byPage.has(p.pageId)) byPage.set(p.pageId, new Map());
      byPage.get(p.pageId)!.set(p.locale, p);
    }
    for (const p of pages) {
      const ref = byPage.get(p.pageId)?.get(site.defaultLocale);
      const missing = p.locale !== site.defaultLocale && ref ? missingTranslations(ref.texts, p.texts) : [];
      snap.pages.push({
        pageId: p.pageId, locale: p.locale, lastEditAt: p.updatedAt, lastEditBy: who(p.updatedBy), version: p.version,
        revisions: p.revisionCount ?? 0, keys: Object.keys(p.texts).length, missingTranslations: missing,
      });
    }
    // Pages edited only in the default locale have no doc at all in other locales.
    for (const [pageId, locs] of byPage) {
      const ref = locs.get(site.defaultLocale);
      if (!ref) continue;
      for (const l of site.locales) {
        if (l !== site.defaultLocale && !locs.has(l) && Object.keys(ref.texts).length) {
          snap.pages.push({
            pageId, locale: l, lastEditAt: null, lastEditBy: null, version: 0, revisions: 0, keys: 0,
            missingTranslations: Object.keys(ref.texts).sort(),
          });
        }
      }
    }
    snap.pages.sort((a, b) => (b.lastEditAt ?? '').localeCompare(a.lastEditAt ?? '') || a.pageId.localeCompare(b.pageId));
    const latest = snap.pages.find((p) => p.lastEditAt);
    snap.lastEdit = latest ? { at: latest.lastEditAt!, by: latest.lastEditBy, page: `${latest.locale}/${latest.pageId}` } : null;
    const missingCount = snap.pages.reduce((a, p) => a + p.missingTranslations.length, 0);
    if (missingCount) warn('warning', `${missingCount} edited text(s) not translated yet`);

    snap.editors = editorList.map((e) => ({ email: e.email, role: e.role }));

    const recent = days.slice(-7);
    snap.quota = estimateQuota({
      peakPageviews: Math.max(0, ...recent.map((d) => d.pageviews)),
      peakVisits: Math.max(0, ...recent.map((d) => d.visits)),
      peakEvents: Math.max(0, ...recent.map(eventsIn)),
      avgHtmlBytes: crawlRes?.avgHtmlBytes ?? 50_000,
      assetBytes: crawlRes?.assetBytes ?? 200_000,
    });
    for (const q of snap.quota) {
      if (q.share >= cfg.quotaWarnAt) warn(q.share >= 0.9 ? 'critical' : 'warning', `${q.name} at ${Math.round(q.share * 100)}% of the free quota`);
    }
  } catch (e) {
    snap.error = String((e as Error).message ?? e);
    warn('critical', `Could not read Firebase data: ${snap.error}`);
  } finally {
    await admin?.close().catch(() => {});
  }
  return snap;
}

export async function collectAll(cfg: PanelConfig, store: Store, opts: { quiet?: boolean } = {}): Promise<SiteSnapshot[]> {
  const results: SiteSnapshot[] = [];
  for (const site of cfg.sites) {
    if (!opts.quiet) console.log(`[collect] ${site.name} …`);
    const s = await collectSite(site, cfg);
    store.save(s);
    results.push(s);
    if (!opts.quiet) console.log(`[collect] ${site.name}: ${s.warnings.length ? s.warnings.map((w) => w.message).join('; ') : 'OK'}`);
  }
  const problems = results.filter((r) => r.warnings.length);
  store.recordRun(true, problems.length ? `${problems.length} site(s) need attention` : 'All sites OK');
  if (cfg.notify && problems.length) {
    await notify(
      'Website overview: attention needed',
      problems.map((p) => `${p.name}: ${p.warnings[0]!.message}${p.warnings.length > 1 ? ` (+${p.warnings.length - 1})` : ''}`).join(' | '),
    );
  }
  return results;
}
