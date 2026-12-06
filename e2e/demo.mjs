// Local demo: everything on your own machine, no Firebase project or account needed.
//   pnpm demo            (from the repo root, after `pnpm install` and `pnpm build`): the starter site
//   pnpm demo notary     a real site from sites/ instead (notary, sef)
// Starts the Firebase emulators, creates a demo editor, builds and serves the starter site against
// the emulators, and starts the overview panel on the same data. Works on Windows, macOS and Linux.
// Edits and statistics are kept in .demo/ between runs. Delete that folder to start fresh.
// Stop with Ctrl+C (the emulators save their data on the way out).
import { spawn, execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import net from 'node:net';
import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, normalize } from 'node:path';

const root = fileURLToPath(new URL('..', import.meta.url));
// Sites the demo can run. `project` must match the site's site.config.ts emulator projectId.
const SITES = {
  starter: { dir: 'templates/starter-site', project: 'demo-starter', name: 'Starter site (demo)', locales: ['el', 'en'] },
  notary: { dir: 'sites/notary', project: 'demo-notary', name: 'Notary (demo)', locales: ['el', 'en', 'bg', 'sq', 'fr', 'de', 'he'] },
  sef: { dir: 'sites/sef', project: 'demo-sef', name: 'Shaping Education Forum (demo)', locales: ['el'] },
};
const SITE_ID = process.argv[2] ?? 'starter';
const chosen = SITES[SITE_ID];
if (!chosen) {
  console.error(`Unknown site "${SITE_ID}". Use one of: ${Object.keys(SITES).join(', ')}  (e.g. pnpm demo notary)`);
  process.exit(1);
}
const site = join(root, ...chosen.dir.split('/'));
// Each site keeps its own demo data; the starter keeps the original .demo/ layout.
const demoDir = SITE_ID === 'starter' ? join(root, '.demo') : join(root, '.demo', SITE_ID);
const emuData = join(demoDir, 'emulators');
const panelDir = join(demoDir, 'panel');
const PROJECT = chosen.project;
const SITE_PORT = 4321;
const PANEL_PORT = 4800;
const EDITOR = { email: 'editor@demo.gr', password: 'demo-password' };
const OWNER = { email: 'owner@demo.gr', password: 'demo-password' };

// A tiny static server for the built site, like Firebase Hosting with cleanUrls + trailingSlash.
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.avif': 'image/avif',
  '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml', '.woff2': 'font/woff2' };
function serveStatic(dir, port) {
  const srv = http.createServer(async (req, res) => {
    const path = decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname);
    const file = normalize(join(dir, path));
    if (!file.startsWith(dir)) { res.writeHead(400).end(); return; }
    const send = async (f, status = 200) => {
      res.writeHead(status, { 'content-type': TYPES[extname(f)] ?? 'application/octet-stream', 'cache-control': 'no-cache' });
      res.end(await readFile(f));
    };
    const isFile = async (f) => (await stat(f).catch(() => null))?.isFile();
    if (await isFile(file)) return send(file);
    if (await isFile(join(file, 'index.html'))) {
      if (!path.endsWith('/')) { res.writeHead(301, { location: path + '/' }).end(); return; }
      return send(join(file, 'index.html'));
    }
    return send(join(dir, '404.html'), 404);
  });
  srv.listen(port, 'localhost');
  return { kill: () => srv.close() };
}

// The emulators must be addressed before firebase-admin is loaded.
process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8080';
process.env.FIREBASE_AUTH_EMULATOR_HOST = '127.0.0.1:9099';
process.env.GCLOUD_PROJECT = PROJECT;

const siteRequire = createRequire(join(site, 'package.json'));
const bin = (pkg, rel) => join(siteRequire.resolve(`${pkg}/package.json`), '..', rel);
const firebaseBin = bin('firebase-tools', 'lib/bin/firebase.js');
const astroBin = bin('astro', 'bin/astro.mjs');

const portOpen = (port) => new Promise((ok) => {
  const s = net.connect({ port, host: 'localhost', autoSelectFamily: true }, () => { s.destroy(); ok(true); });
  s.on('error', () => ok(false));
});
async function waitFor(port, label, seconds = 90) {
  for (let i = 0; i < seconds * 2; i++) {
    if (await portOpen(port)) return;
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`${label} did not start on port ${port}. See the output above.`);
}

for (const [port, what] of [[8080, 'Firestore emulator'], [9099, 'Auth emulator'], [SITE_PORT, 'site'], [PANEL_PORT, 'overview panel']]) {
  if (await portOpen(port)) {
    console.error(`Port ${port} (${what}) is already in use. Is another demo or emulator still running?`);
    process.exit(1);
  }
}

mkdirSync(emuData, { recursive: true });
mkdirSync(panelDir, { recursive: true });
const children = [];
let stopping = false;
let preview, server, store;

// 1. Emulators (Firestore + Auth + emulator UI on :4000), data kept in .demo/emulators.
console.log('▶ Starting the Firebase emulators (needs Java 21+)…');
const emuArgs = [firebaseBin, 'emulators:start', '--only', 'firestore,auth', '--project', PROJECT,
  '--config', join(site, 'firebase.json'), '--export-on-exit', emuData];
if (existsSync(join(emuData, 'firebase-export-metadata.json'))) emuArgs.push('--import', emuData);
const emulators = spawn(process.execPath, emuArgs, { cwd: site, stdio: ['ignore', 'pipe', 'inherit'] });
children.push(emulators);
emulators.stdout.on('data', (b) => { const s = b.toString(); if (/error|⚠/i.test(s)) process.stdout.write(s); });
emulators.on('exit', (code) => {
  if (!stopping) { console.error(`Emulators stopped (code ${code}). Run with Java 21+ installed.`); shutdown(1); }
});
await waitFor(8080, 'Firestore emulator');
await waitFor(9099, 'Auth emulator');
// The UI hub comes up slightly after the emulators.
await new Promise((r) => setTimeout(r, 1500));

// 2. Demo editors: what `wf-panel invite` does on a real project, with a fixed password.
const { initializeApp } = await import('firebase-admin/app');
const { getAuth } = await import('firebase-admin/auth');
const { getFirestore } = await import('firebase-admin/firestore');
const app = initializeApp({ projectId: PROJECT }, 'demo-seed');
for (const [u, role] of [[EDITOR, 'editor'], [OWNER, 'owner']]) {
  const auth = getAuth(app);
  const user = await auth.getUserByEmail(u.email).catch(() => auth.createUser(u));
  await getFirestore(app).doc(`editors/${user.uid}`).set({ email: u.email, role });
}
console.log('✓ Demo editors ready');

// 3. Build the starter site against the emulators and serve the built files (what Hosting would serve).
const siteEnv = { ...process.env, WF_EMULATOR: '1' };
console.log(`▶ Building ${chosen.dir}…`);
execFileSync(process.execPath, [astroBin, 'build'], { cwd: site, env: siteEnv, stdio: ['ignore', 'inherit', 'inherit'] });
preview = serveStatic(join(site, 'dist'), SITE_PORT);
await waitFor(SITE_PORT, 'site');
console.log('✓ Site built and served');

// 4. Overview panel on the same emulator data.
const panelConfig = join(panelDir, 'sites.json');
writeFileSync(panelConfig, JSON.stringify({
  port: PANEL_PORT, notify: false, dataDir: 'data',
  sites: [{ id: SITE_ID, name: chosen.name, url: `http://localhost:${SITE_PORT}/`, emulator: true,
    projectId: PROJECT, locales: chosen.locales, defaultLocale: 'el' }],
}, null, 2));
process.env.WF_PANEL_CONFIG = panelConfig;
const { loadConfig } = await import('@wf/overview-panel/dist/config.js');
const { Store } = await import('@wf/overview-panel/dist/store.js');
const { collectAll } = await import('@wf/overview-panel/dist/collect.js');
const { startServer } = await import('@wf/overview-panel/dist/server.js');
const cfg = loadConfig();
store = new Store(cfg.dataDir);
server = startServer(cfg, store);
await collectAll(cfg, store, { quiet: true });

const S = `http://localhost:${SITE_PORT}`;
console.log(`
┌──────────────────────────────────────────────────────────────────────┐
  Demo of ${chosen.dir} is running. Open these in your normal browser:

  Site (visitor)        ${S}/
  Edit text (client)    ${S}/#edit
  Statistics dashboard  ${S}/admin/
  Overview panel        http://localhost:${PANEL_PORT}/
  Emulator UI (data)    http://127.0.0.1:4000/

  Editor login   ${EDITOR.email} / ${EDITOR.password}
  Owner login    ${OWNER.email} / ${OWNER.password}

  Panel: press "Collect now" on the panel page after you browse or edit.
  Rebuild (bakes edited text into the HTML): stop with Ctrl+C, run again.
  Start fresh: stop, delete ${SITE_ID === 'starter' ? 'the .demo folder' : '.demo/' + SITE_ID}, run again.
  Stop: Ctrl+C (wait a few seconds while the emulators save).
└──────────────────────────────────────────────────────────────────────┘`);

function shutdown(code = 0) {
  if (stopping) return;
  stopping = true;
  console.log('\nStopping… (the emulators save data to .demo/ first)');
  server?.close();
  try { store?.close(); } catch {}
  preview?.kill();
  // Ctrl+C in the terminal also reaches the emulators; send it ourselves for other cases.
  if (emulators.exitCode === null) emulators.kill('SIGINT');
  const done = () => process.exit(code);
  if (emulators.exitCode !== null) done();
  emulators.on('exit', done);
  setTimeout(done, 20000).unref();
}
process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));
