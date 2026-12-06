/** Statistics dashboard (R4), mounted on the /admin page of every site. */
import type { DailyRollup, EditorBackend, RuntimeConfig } from '@wf/core';
import { mergeRollups, topN } from '@wf/core';
import { strings, type Strings } from '@wf/editor';
import { BASE_CSS, h, requireUser } from '@wf/editor/ui';
import { loadDailyRollups } from './data.js';

export { loadDailyRollups } from './data.js';

const CSS = `
.viz-root{--surface-1:#fff;--text-primary:#191919;--text-secondary:#666;--grid:#e6e6e6;--series-1:#257de0;--series-2:#f47230;--track:#eef3fb;
 color:var(--text-primary);background:var(--surface-1);max-width:1100px;margin:0 auto;padding:16px}
@media (prefers-color-scheme: dark){.viz-root{--surface-1:#191919;--text-primary:#efefef;--text-secondary:#9c9c9c;--grid:#333;--series-1:#338ced;--series-2:#e76624;--track:#232b36}}
h1{font-size:22px;margin:0 0 4px}
h2{font-size:15px;margin:0 0 8px}
.top{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:12px}
.tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px;margin:12px 0}
.tile{border:1px solid var(--grid);border-radius:10px;padding:12px}
.tile .v{font-size:28px;font-weight:650;font-variant-numeric:tabular-nums}
.tile .l{color:var(--text-secondary);font-size:13px}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:12px}
.card{border:1px solid var(--grid);border-radius:10px;padding:12px;min-width:0}
.bars{list-style:none;margin:0;padding:0}
.bars li{position:relative;display:flex;justify-content:space-between;gap:8px;padding:4px 8px;margin:2px 0;font-size:13px;border-radius:4px;overflow:hidden}
.bars li .fill{position:absolute;inset:0 auto 0 0;background:var(--track);border-radius:4px;z-index:0}
.bars li span{position:relative;z-index:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.bars li .n{font-variant-numeric:tabular-nums;color:var(--text-secondary)}
.legend{display:flex;gap:14px;font-size:12px;color:var(--text-secondary);margin-bottom:4px}
.legend i{display:inline-block;width:10px;height:10px;border-radius:2px;margin-right:4px;vertical-align:-1px}
svg text{fill:var(--text-secondary);font-size:11px}
.tip{position:absolute;pointer-events:none;background:var(--surface-1);border:1px solid var(--grid);border-radius:6px;padding:6px 8px;font-size:12px;box-shadow:0 2px 8px rgba(0,0,0,.15);display:none;white-space:nowrap}
.chartwrap{position:relative}
.muted{color:var(--text-secondary);font-size:12px}
select{font:inherit;padding:5px;border-radius:6px}
`;

type Loader = (cfg: RuntimeConfig) => Promise<EditorBackend>;

export async function startDashboard(mount: HTMLElement, cfg: RuntimeConfig, loadBackend: Loader, siteName = ''): Promise<void> {
  const t = strings(cfg.adminLocale);
  const root = mount.attachShadow({ mode: 'open' });
  root.append(h('style', { textContent: BASE_CSS + CSS }));
  const wrap = h('div', { class: 'viz-root' });
  root.append(wrap);
  const login = h('div', { class: 'panel', style: 'max-width:360px;margin:40px auto' } as never);
  wrap.append(login);
  login.textContent = t.loading;
  const backend = await loadBackend(cfg);
  const user = await requireUser(backend.auth, t, login);
  login.remove();

  const range = h('select');
  for (const d of [7, 30, 90]) range.append(h('option', { value: String(d), textContent: `${d} ${t.days}`, selected: d === 30 }));
  const signOut = h('button', { textContent: t.signOut });
  signOut.addEventListener('click', async () => {
    await backend.auth.signOut();
    location.reload();
  });
  const editLink = h('a', { href: `/${cfg.locale === cfg.locales[0] ? '' : cfg.locale + '/'}#edit`, textContent: t.editSite });
  const body = h('div', { textContent: t.loading });
  wrap.append(
    h('div', { class: 'top' },
      h('div', {}, h('h1', { textContent: `${t.stats}${siteName ? ' · ' + siteName : ''}` }), h('div', { class: 'muted', textContent: user.email ?? '' })),
      h('div', { class: 'row' }, h('label', { textContent: t.range }), range, editLink, signOut)),
    body,
    h('p', { class: 'muted', textContent: t.privacyNote }),
  );
  const render = async () => {
    body.textContent = t.loading;
    const days = await loadDailyRollups(backend.analytics, Number(range.value));
    body.replaceChildren(...renderStats(days, t, cfg.adminLocale));
  };
  range.addEventListener('change', render);
  await render();
}

const fmt = (n: number, loc: string) => n.toLocaleString(loc === 'el' ? 'el-GR' : 'en-GB');

export function renderStats(days: DailyRollup[], t: Strings, loc: 'el' | 'en'): HTMLElement[] {
  const total = mergeRollups(days);
  const avg = total.engagementSamples ? total.engagedSeconds / total.engagementSamples : 0;
  const bounce = total.visits ? Math.round((total.bounces / total.visits) * 100) : 0;
  const tile = (v: string, l: string) => h('div', { class: 'tile' }, h('div', { class: 'v', textContent: v }), h('div', { class: 'l', textContent: l }));
  const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
  const tiles = h('div', { class: 'tiles' },
    tile(fmt(total.visits, loc), t.visitors),
    tile(fmt(total.pageviews, loc), t.pageviews),
    tile(mmss(avg), t.avgTime),
    tile(`${bounce}%`, t.bounce));

  const vitals: Record<string, number> = {};
  for (const [k, v] of Object.entries(total.vitals)) vitals[k === 'CLS' ? 'CLS ×1000' : `${k} (ms)`] = Math.round(v.sum / v.count);

  const lists: [string, Record<string, number>][] = [
    [t.topPages, total.pages], [t.entryPages, total.entryPages], [t.sources, total.referrers], [t.campaigns, total.utmSources],
    [t.countries, total.countries], [t.devices, total.devices], [t.browsers, total.browsers], [t.os, total.os],
    [t.languages, total.languages], [t.locales, total.locales], [t.notFound, total.notFound], [t.outbound, total.outbound],
    [t.vitals, vitals],
  ];
  const grid = h('div', { class: 'grid' });
  grid.append(h('div', { class: 'card', style: 'grid-column:1/-1' } as never, h('h2', { textContent: t.daily }), dailyChart(days, t, loc)));
  for (const [title, counter] of lists) {
    if (!Object.keys(counter).length && [t.campaigns, t.notFound, t.outbound, t.vitals, t.locales].includes(title)) continue;
    grid.append(barList(title, counter, t, loc));
  }
  grid.append(h('div', { class: 'card' }, h('h2', { textContent: t.hours }), hoursChart(total.hours, loc)));
  return [tiles, grid];
}

function barList(title: string, c: Record<string, number>, t: Strings, loc: string): HTMLElement {
  const rows = topN(c, 10);
  const max = rows[0]?.[1] ?? 1;
  const ul = h('ul', { class: 'bars' });
  for (const [k, v] of rows) {
    const li = h('li', { title: `${k}: ${v}` });
    const fill = h('div', { class: 'fill' });
    fill.style.width = `${(v / max) * 100}%`;
    li.append(fill, h('span', { textContent: k }), h('span', { class: 'n', textContent: fmt(v, loc) }));
    ul.append(li);
  }
  return h('div', { class: 'card' }, h('h2', { textContent: title }), rows.length ? ul : h('div', { class: 'muted', textContent: t.noData }));
}

const SVG = 'http://www.w3.org/2000/svg';
function s<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number>): SVGElementTagNameMap[K] {
  const el = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  return el;
}

function text(x: number, y: number, anchor: string, content: string): SVGTextElement {
  const el = s('text', { x, y, 'text-anchor': anchor });
  el.textContent = content;
  return el;
}

/** Two series on one shared axis (pageviews and visitors are the same unit), with a hover tooltip. */
function dailyChart(days: DailyRollup[], t: Strings, loc: string): HTMLElement {
  const W = 1000, H = 220, L = 40, B = 24, T = 10;
  const max = Math.max(1, ...days.map((d) => d.pageviews));
  const step = (W - L) / Math.max(1, days.length);
  const y = (v: number) => H - B - ((H - B - T) * v) / max;
  const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, width: '100%', role: 'img', 'aria-label': t.daily });
  for (const frac of [0, 0.5, 1]) {
    const v = Math.round(max * frac);
    svg.append(s('line', { x1: L, x2: W, y1: y(v), y2: y(v), stroke: 'var(--grid)', 'stroke-width': 1 }));
    svg.append(text(L - 6, y(v) + 4, 'end', fmt(v, loc)));
  }
  const line = (key: 'pageviews' | 'visits', color: string) =>
    s('polyline', {
      points: days.map((d, i) => `${L + step * (i + 0.5)},${y(d[key])}`).join(' '),
      fill: 'none', stroke: color, 'stroke-width': 2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round',
    });
  svg.append(line('pageviews', 'var(--series-1)'), line('visits', 'var(--series-2)'));
  const labelEvery = Math.ceil(days.length / 8);
  days.forEach((d, i) => {
    if (i % labelEvery === 0) svg.append(text(L + step * (i + 0.5), H - 6, 'middle', d.day.slice(5)));
  });
  const cross = s('line', { y1: T, y2: H - B, stroke: 'var(--text-secondary)', 'stroke-width': 1, visibility: 'hidden' });
  svg.append(cross);
  const tip = h('div', { class: 'tip' });
  const wrap = h('div', { class: 'chartwrap' },
    h('div', { class: 'legend' },
      h('span', {}, legendDot('var(--series-1)'), t.pageviews),
      h('span', {}, legendDot('var(--series-2)'), t.visitors)),
    svg, tip);
  svg.addEventListener('mousemove', (e) => {
    const r = svg.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * W;
    const i = Math.min(days.length - 1, Math.max(0, Math.floor((x - L) / step)));
    const d = days[i];
    if (!d) return;
    const cx = L + step * (i + 0.5);
    cross.setAttribute('x1', String(cx));
    cross.setAttribute('x2', String(cx));
    cross.setAttribute('visibility', 'visible');
    tip.style.display = 'block';
    tip.style.left = `${(cx / W) * r.width + 8}px`;
    tip.style.top = '20px';
    tip.textContent = `${d.day} · ${t.pageviews}: ${fmt(d.pageviews, loc)} · ${t.visitors}: ${fmt(d.visits, loc)}`;
  });
  svg.addEventListener('mouseleave', () => {
    cross.setAttribute('visibility', 'hidden');
    tip.style.display = 'none';
  });
  return wrap;
}

function legendDot(color: string) {
  const i = h('i');
  i.style.background = color;
  return i;
}

function hoursChart(hours: number[], loc: string): SVGSVGElement {
  const W = 480, H = 120, B = 18;
  const max = Math.max(1, ...hours);
  const bw = W / 24;
  const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, width: '100%', role: 'img' });
  hours.forEach((v, i) => {
    const bh = ((H - B - 4) * v) / max;
    const r = s('rect', { x: i * bw + 1, y: H - B - bh, width: bw - 2, height: Math.max(0, bh), rx: 2, fill: 'var(--series-1)' });
    r.append(s('title', {}));
    r.lastChild!.textContent = `${String(i).padStart(2, '0')}:00 · ${fmt(v, loc)}`;
    svg.append(r);
    if (i % 6 === 0) svg.append(text(i * bw + bw / 2, H - 4, 'middle', String(i).padStart(2, '0')));
  });
  return svg;
}
