import { createServer, type Server } from 'node:http';
import type { PanelConfig } from './config.js';
import { collectAll } from './collect.js';
import { renderOverview, renderSite } from './render.js';
import type { Store } from './store.js';

/** Local-only web UI. Binds to 127.0.0.1 so nothing is exposed on the network. */
export function startServer(cfg: PanelConfig, store: Store): Server {
  let collecting: Promise<unknown> | null = null;
  const server = createServer(async (req, res) => {
    const url = new URL(req.url ?? '/', 'http://localhost');
    const html = (code: number, body: string) => {
      res.writeHead(code, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' });
      res.end(body);
    };
    try {
      if (req.method === 'POST' && url.pathname === '/collect') {
        // Only accept same-origin form posts (no cross-site trigger from a web page).
        const origin = req.headers.origin;
        if (origin && !/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) return html(403, 'Forbidden');
        collecting ??= collectAll(cfg, store).finally(() => (collecting = null));
        await collecting;
        res.writeHead(303, { location: '/' });
        return res.end();
      }
      if (url.pathname === '/') {
        return html(200, renderOverview(cfg, cfg.sites.map((s) => store.latest(s.id)), store.lastRun()));
      }
      const m = /^\/site\/([^/]+)$/.exec(url.pathname);
      if (m) {
        const snap = store.latest(decodeURIComponent(m[1]!));
        return snap ? html(200, renderSite(snap)) : html(404, 'Not collected yet');
      }
      html(404, 'Not found');
    } catch (e) {
      html(500, `<pre>${String((e as Error).stack ?? e).replace(/</g, '&lt;')}</pre>`);
    }
  });
  server.listen(cfg.port, '127.0.0.1');
  return server;
}
