/** Server-rendered HTML for the local overview (no front-end framework needed). */
import type { PanelConfig } from './config.js';
import type { SiteSnapshot } from './collect.js';

const esc = (s: unknown) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

const ago = (iso: string | null | undefined, now = Date.now()) => {
  if (!iso) return '—';
  const s = Math.round((now - new Date(iso).getTime()) / 1000);
  if (s < 90) return 'just now';
  if (s < 5400) return `${Math.round(s / 60)} min ago`;
  if (s < 129600) return `${Math.round(s / 3600)} h ago`;
  return `${Math.round(s / 86400)} days ago`;
};

const n = (x: number | undefined) => (x ?? 0).toLocaleString('en-GB');
const bytes = (b: number) => (b > 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.round(b / 1024)} KB`);

const CSS = `
:root{--bg:#fff;--fg:#191919;--mut:#666;--line:#e6e6e6;--s1:#257de0;--s2:#f47230;--ok:#008a17;--warn:#b26b00;--crit:#c62828;--chip:#f3f5f8}
@media (prefers-color-scheme:dark){:root{--bg:#191919;--fg:#efefef;--mut:#9c9c9c;--line:#333;--s1:#338ced;--s2:#e76624;--ok:#0aac23;--warn:#f2a600;--crit:#eb6263;--chip:#262a30}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--fg);font:14px/1.45 system-ui,"Segoe UI",sans-serif}
main{max-width:1200px;margin:0 auto;padding:20px}
h1{font-size:22px;margin:0}h2{font-size:17px;margin:0 0 4px}h3{font-size:14px;margin:16px 0 6px}
a{color:var(--s1)}.mut{color:var(--mut);font-size:12px}
.top{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:16px}
table{width:100%;border-collapse:collapse}th,td{text-align:left;padding:7px 8px;border-bottom:1px solid var(--line);vertical-align:top}
th{font-size:12px;color:var(--mut);font-weight:600}td.num{text-align:right;font-variant-numeric:tabular-nums}
.badge{display:inline-flex;align-items:center;gap:4px;padding:1px 8px;border-radius:999px;font-size:12px;background:var(--chip)}
.ok{color:var(--ok)}.warning{color:var(--warn)}.critical{color:var(--crit)}
.card{border:1px solid var(--line);border-radius:10px;padding:14px;margin:12px 0}
ul.w{margin:6px 0 0;padding-left:18px}
button{font:inherit;padding:6px 12px;border-radius:6px;border:1px solid var(--line);background:var(--chip);color:var(--fg);cursor:pointer}
.legend{font-size:12px;color:var(--mut)}.legend i{display:inline-block;width:10px;height:10px;border-radius:2px;margin:0 4px 0 10px;vertical-align:-1px}
`;

function layout(title: string, body: string): string {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><style>${CSS}</style></head><body><main>${body}</main></body></html>`;
}

function status(s: SiteSnapshot) {
  const crit = s.warnings.some((w) => w.level === 'critical');
  const warn = s.warnings.length > 0;
  const cls = crit ? 'critical' : warn ? 'warning' : 'ok';
  const icon = crit ? '✖' : warn ? '▲' : '✔';
  const label = crit ? 'Action needed' : warn ? `${s.warnings.length} warning(s)` : 'OK';
  return `<span class="badge ${cls}">${icon} ${label}</span>`;
}

/** Sparkline for 30 days: pageviews and visitors on one shared axis. */
function spark(daily: { pageviews: number; visits: number }[], w = 160, h = 34): string {
  if (!daily.length) return '';
  const max = Math.max(1, ...daily.map((d) => d.pageviews));
  const pts = (k: 'pageviews' | 'visits') =>
    daily.map((d, i) => `${((i + 0.5) * w) / daily.length},${h - 2 - ((h - 4) * d[k]) / max}`).join(' ');
  return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="30-day traffic"><polyline points="${pts('pageviews')}" fill="none" stroke="var(--s1)" stroke-width="2" stroke-linejoin="round"/><polyline points="${pts('visits')}" fill="none" stroke="var(--s2)" stroke-width="2" stroke-linejoin="round"/></svg>`;
}

export function renderOverview(cfg: PanelConfig, snaps: (SiteSnapshot | null)[], lastRun: { at: string; summary: string } | null): string {
  const rows = cfg.sites
    .map((site, i) => {
      const s = snaps[i];
      if (!s) return `<tr><td><b>${esc(site.name)}</b></td><td colspan="7" class="mut">Not collected yet</td></tr>`;
      return `<tr>
        <td><a href="/site/${encodeURIComponent(site.id)}"><b>${esc(s.name)}</b></a><div class="mut">${esc(s.url)}</div></td>
        <td>${status(s)}${s.warnings.length ? `<ul class="w">${s.warnings.map((w) => `<li class="${w.level}">${esc(w.message)}</li>`).join('')}</ul>` : ''}</td>
        <td>${s.lastEdit ? `${esc(ago(s.lastEdit.at))}<div class="mut">${esc(s.lastEdit.by ?? '')} · ${esc(s.lastEdit.page)}</div>` : '<span class="mut">never</span>'}</td>
        <td class="num">${n(s.stats?.today.visits)}<div class="mut">${n(s.stats?.today.pageviews)} views</div></td>
        <td class="num">${n(s.stats?.d7.visits)}<div class="mut">${n(s.stats?.d7.pageviews)} views</div></td>
        <td class="num">${n(s.stats?.d30.visits)}<div class="mut">${n(s.stats?.d30.pageviews)} views</div></td>
        <td>${spark(s.stats?.daily ?? [])}</td>
        <td>${s.uptime?.ok ? `<span class="ok">up</span> <span class="mut">${s.uptime.ms} ms</span>` : '<span class="critical">down</span>'}<div class="mut">SSL ${s.tls?.daysLeft ?? '—'} days</div></td>
      </tr>`;
    })
    .join('');
  return layout(
    'Website overview',
    `<div class="top"><div><h1>Website overview</h1><div class="mut">Last collection: ${esc(lastRun ? `${new Date(lastRun.at).toLocaleString('en-GB')} (${ago(lastRun.at)}) · ${lastRun.summary}` : 'never')}</div></div>
     <form method="post" action="/collect"><button>Collect now</button></form></div>
     <div class="legend">Traffic: <i style="background:var(--s1)"></i>Pageviews <i style="background:var(--s2)"></i>Visitors</div>
     <table><thead><tr><th>Site</th><th>Status</th><th>Last text edit</th><th class="num">Visitors today</th><th class="num">7 days</th><th class="num">30 days</th><th>30-day traffic</th><th>Health</th></tr></thead><tbody>${rows}</tbody></table>
     <p class="mut">Visitors are counted without cookies (referrer method), so they are estimates. Data refreshes once a day.</p>`,
  );
}

export function renderSite(s: SiteSnapshot): string {
  const pages = s.pages
    .map(
      (p) => `<tr><td>${esc(p.pageId)}</td><td>${esc(p.locale)}</td><td>${esc(ago(p.lastEditAt))}<div class="mut">${esc(p.lastEditAt ? new Date(p.lastEditAt).toLocaleString('en-GB') : '')}</div></td>
      <td>${esc(p.lastEditBy ?? '—')}</td><td class="num">${p.keys}</td><td class="num">${p.revisions}</td>
      <td>${p.missingTranslations.length ? `<span class="warning">${p.missingTranslations.length} missing</span><div class="mut">${esc(p.missingTranslations.slice(0, 6).join(', '))}</div>` : '<span class="ok">—</span>'}</td></tr>`,
    )
    .join('');
  const list = (rows: [string, number][] | undefined) =>
    rows?.length ? `<table>${rows.map(([k, v]) => `<tr><td>${esc(k)}</td><td class="num">${n(v)}</td></tr>`).join('')}</table>` : '<div class="mut">None</div>';
  return layout(
    s.name,
    `<div class="top"><div><a href="/">← All sites</a><h1>${esc(s.name)}</h1><div class="mut"><a href="${esc(s.url)}">${esc(s.url)}</a> · collected ${esc(ago(s.takenAt))}</div></div>${status(s)}</div>
     ${s.warnings.length ? `<div class="card"><h2>Needs attention</h2><ul class="w">${s.warnings.map((w) => `<li class="${w.level}">${esc(w.message)}</li>`).join('')}</ul></div>` : ''}
     ${s.error ? `<div class="card critical">${esc(s.error)}</div>` : ''}
     <div class="card"><h2>Traffic</h2>
       <div>Today <b>${n(s.stats?.today.visits)}</b> visitors / ${n(s.stats?.today.pageviews)} views · 7 days <b>${n(s.stats?.d7.visits)}</b> / ${n(s.stats?.d7.pageviews)} · 30 days <b>${n(s.stats?.d30.visits)}</b> / ${n(s.stats?.d30.pageviews)}</div>
       <div class="legend"><i style="background:var(--s1)"></i>Pageviews <i style="background:var(--s2)"></i>Visitors</div>${spark(s.stats?.daily ?? [], 600, 80)}
       <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:16px">
         <div><h3>Top pages</h3>${list(s.stats?.topPages)}</div><div><h3>Sources</h3>${list(s.stats?.topSources)}</div><div><h3>404s</h3>${list(s.stats?.notFound)}</div>
       </div></div>
     <div class="card"><h2>Pages and text edits</h2><table><thead><tr><th>Page</th><th>Lang</th><th>Last edit</th><th>By</th><th class="num">Edited texts</th><th class="num">Revisions</th><th>Translations</th></tr></thead><tbody>${pages || '<tr><td colspan="7" class="mut">No texts edited yet; the site shows its default texts.</td></tr>'}</tbody></table></div>
     <div class="card"><h2>Free quota headroom (estimated, peak day of last 7)</h2><table>${s.quota
       .map((q) => `<tr><td>${esc(q.name)}</td><td class="num">${q.name.includes('transfer') ? bytes(q.used) : n(q.used)} / ${q.name.includes('transfer') ? bytes(q.limit) : n(q.limit)}</td><td class="num ${q.share >= 0.9 ? 'critical' : q.share >= 0.7 ? 'warning' : 'ok'}">${(q.share * 100).toFixed(1)}%</td></tr>`)
       .join('')}</table></div>
     <div class="card"><h2>Health</h2><table>
       <tr><td>Uptime</td><td>${s.uptime?.ok ? `<span class="ok">up</span> · HTTP ${s.uptime.status} · ${s.uptime.ms} ms` : `<span class="critical">down</span> ${esc(s.uptime?.error ?? s.uptime?.status)}`}</td></tr>
       <tr><td>SSL certificate</td><td>${s.tls?.validTo ? `valid until ${esc(new Date(s.tls.validTo).toLocaleDateString('en-GB'))} (${s.tls.daysLeft} days)` : esc(s.tls?.error ?? '—')}</td></tr>
       <tr><td>Crawled pages</td><td>${s.crawledPages}</td></tr>
       <tr><td>Broken links</td><td>${s.brokenLinks.length ? `<table>${s.brokenLinks.map((b) => `<tr><td class="critical">${esc(b.to)}</td><td>${b.status || esc(b.error)}</td><td class="mut">on ${esc(b.from)}</td></tr>`).join('')}</table>` : '<span class="ok">none</span>'}</td></tr>
     </table></div>
     <div class="card"><h2>Editors</h2>${s.editors.length ? `<table>${s.editors.map((e) => `<tr><td>${esc(e.email)}</td><td>${esc(e.role)}</td></tr>`).join('')}</table>` : '<div class="mut">None. Add one with <code>wf-panel invite</code>.</div>'}</div>`,
  );
}
