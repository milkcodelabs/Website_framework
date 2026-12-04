/** Site health checks: uptime, TLS certificate expiry, broken links, page weight. */
import { connect } from 'node:tls';

export interface UptimeResult {
  ok: boolean;
  status: number;
  ms: number;
  error?: string;
}

export async function checkUptime(url: string, timeoutMs = 15_000): Promise<UptimeResult> {
  const t0 = performance.now();
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(timeoutMs), redirect: 'follow' });
    await res.arrayBuffer();
    return { ok: res.ok, status: res.status, ms: Math.round(performance.now() - t0) };
  } catch (e) {
    return { ok: false, status: 0, ms: Math.round(performance.now() - t0), error: String((e as Error).message ?? e) };
  }
}

export interface TlsResult {
  validTo: string | null;
  daysLeft: number | null;
  error?: string;
}

export function checkTls(url: string, timeoutMs = 10_000): Promise<TlsResult> {
  const u = new URL(url);
  if (u.protocol !== 'https:') return Promise.resolve({ validTo: null, daysLeft: null, error: 'not https' });
  return new Promise((resolve) => {
    const socket = connect({ host: u.hostname, port: Number(u.port || 443), servername: u.hostname, timeout: timeoutMs }, () => {
      const cert = socket.getPeerCertificate();
      socket.end();
      if (!cert?.valid_to) return resolve({ validTo: null, daysLeft: null, error: 'no certificate' });
      const validTo = new Date(cert.valid_to);
      resolve({ validTo: validTo.toISOString(), daysLeft: Math.floor((validTo.getTime() - Date.now()) / 86_400_000) });
    });
    socket.on('error', (e) => resolve({ validTo: null, daysLeft: null, error: e.message }));
    socket.on('timeout', () => {
      socket.destroy();
      resolve({ validTo: null, daysLeft: null, error: 'timeout' });
    });
  });
}

export interface BrokenLink {
  from: string;
  to: string;
  status: number;
  error?: string;
}

export interface CrawlResult {
  pages: string[];
  broken: BrokenLink[];
  avgHtmlBytes: number;
  assetBytes: number;
  checkedLinks: number;
}

const HREF_RE = /<a\b[^>]*?\shref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi;
const ASSET_RE = /<(?:script|link|img)\b[^>]*?\s(?:src|href)\s*=\s*"([^"]+)"/gi;

/** Crawls internal pages from the home page and checks every link found. */
export async function crawl(
  startUrl: string,
  opts: { maxPages?: number; external?: boolean; timeoutMs?: number } = {},
): Promise<CrawlResult> {
  const maxPages = opts.maxPages ?? 200;
  const timeout = opts.timeoutMs ?? 15_000;
  const origin = new URL(startUrl).origin;
  const queue = [new URL('/', startUrl).href];
  const seen = new Set(queue);
  const pages: string[] = [];
  const links = new Map<string, string>(); // target -> first page linking to it
  const status = new Map<string, { status: number; error?: string }>();
  const assets = new Set<string>();
  let htmlBytes = 0;

  while (queue.length && pages.length < maxPages) {
    const url = queue.shift()!;
    let res: Response;
    try {
      res = await fetch(url, { signal: AbortSignal.timeout(timeout), redirect: 'follow' });
    } catch (e) {
      status.set(url, { status: 0, error: String((e as Error).message) });
      continue;
    }
    status.set(url, { status: res.status });
    if (!res.ok || !(res.headers.get('content-type') ?? '').includes('html')) continue;
    const html = await res.text();
    htmlBytes += Buffer.byteLength(html);
    pages.push(url);
    for (const m of html.matchAll(ASSET_RE)) {
      try {
        const a = new URL(m[1]!, url);
        if (a.origin === origin) assets.add(a.href);
      } catch {
        /* ignore */
      }
    }
    for (const m of html.matchAll(HREF_RE)) {
      const raw = (m[1] ?? m[2] ?? m[3] ?? '').trim();
      if (!raw || /^(mailto:|tel:|javascript:|#)/i.test(raw)) continue;
      let target: URL;
      try {
        target = new URL(raw, url);
      } catch {
        continue;
      }
      target.hash = '';
      const href = target.href;
      if (!links.has(href)) links.set(href, url);
      if (target.origin === origin && !seen.has(href) && !/\.(pdf|jpe?g|png|webp|gif|svg|zip|docx?|xlsx?)$/i.test(target.pathname)) {
        seen.add(href);
        queue.push(href);
      }
    }
  }

  const broken: BrokenLink[] = [];
  let checked = 0;
  for (const [to, from] of links) {
    const internal = new URL(to).origin === origin;
    if (!internal && !opts.external) continue;
    checked++;
    let st = status.get(to);
    if (!st) {
      try {
        let r = await fetch(to, { method: 'HEAD', signal: AbortSignal.timeout(timeout), redirect: 'follow' });
        if (r.status === 405 || r.status === 403) r = await fetch(to, { signal: AbortSignal.timeout(timeout), redirect: 'follow' });
        st = { status: r.status };
      } catch (e) {
        st = { status: 0, error: String((e as Error).message) };
      }
      status.set(to, st);
    }
    if (st.status === 0 || st.status >= 400) broken.push({ from, to, ...st });
  }

  let assetBytes = 0;
  for (const a of assets) {
    try {
      const r = await fetch(a, { signal: AbortSignal.timeout(timeout) });
      assetBytes += (await r.arrayBuffer()).byteLength;
    } catch {
      /* ignore */
    }
  }
  return { pages, broken, avgHtmlBytes: pages.length ? Math.round(htmlBytes / pages.length) : 0, assetBytes, checkedLinks: checked };
}
