// End-to-end: build the starter site against the emulators, then drive it in Chromium as a
// visitor, an editor and on the /admin dashboard. Run via `pnpm --filter @wf/e2e test`.
import { spawn, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { createAdminClient } from '@wf/firebase/admin';
import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_PATH ?? 'playwright');
const site = fileURLToPath(new URL('../templates/starter-site/', import.meta.url));
const shots = process.env.SHOTS_DIR;
const PORT = 4329;
const base = `http://localhost:${PORT}`;
const EMAIL = 'client@site.gr';
const PASSWORD = 'test-password-123';

const app = initializeApp({ projectId: 'demo-starter' }, 'seed');
const db = getFirestore(app);
const user = await getAuth(app).createUser({ email: EMAIL, password: PASSWORD });
await db.doc(`editors/${user.uid}`).set({ email: EMAIL, role: 'editor' });

const env = { ...process.env, WF_EMULATOR: '1' };
execFileSync('npx', ['astro', 'build'], { cwd: site, env, stdio: 'inherit' });
const preview = spawn('npx', ['astro', 'preview', '--port', String(PORT), '--host', 'localhost'], { cwd: site, env, stdio: 'ignore' });
for (let i = 0; i < 60; i++) {
  try { if ((await fetch(base + '/')).ok) break; } catch {}
  await new Promise((r) => setTimeout(r, 500));
}

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
const browser = await chromium.launch({ args: ['--disable-blink-features=AutomationControlled'] });
const ctx = () => browser.newContext({ userAgent: UA, locale: 'el-GR', timezoneId: 'Europe/Athens', viewport: { width: 1280, height: 900 } });
const errors = [];
const watch = (page) => {
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && !m.text().includes('404') && errors.push(m.text()));
};
let failed = false;

try {
  // 1. Visitor: no cookies, no storage, one pageview event.
  {
    const c = await ctx();
    const page = await c.newPage();
    watch(page);
    await page.goto(base + '/');
    await page.waitForTimeout(1000);
    await page.click('a[href="/about/"] >> nth=0');
    await page.waitForTimeout(1000);
    const storage = await page.evaluate(() => ({ ls: localStorage.length, ss: sessionStorage.length, cookie: document.cookie }));
    assert.deepEqual(storage, { ls: 0, ss: 0, cookie: '' }, 'visitor must have no cookies or storage');
    assert.equal((await c.cookies()).length, 0);
    await page.close(); // triggers engagement event
    await c.close();
    await new Promise((r) => setTimeout(r, 1000));
    const events = (await db.collection('analytics_events').get()).docs.map((d) => d.data());
    const pvs = events.filter((e) => e.t === 'pageview');
    assert.equal(pvs.length, 2, 'two pageviews');
    assert.equal(pvs.filter((e) => e.u).length, 1, 'one unique visit (second page has internal referrer)');
    assert.equal(pvs.find((e) => e.u).c, 'GR');
    assert.ok(events.some((e) => e.t === 'engagement'), 'engagement event on close');
    console.log('✓ visitor: 2 pageviews, 1 visit, country GR, no cookies/storage');
  }

  // 2. Editor: sign in via #edit, change the title, save.
  const NEW_TITLE = 'Καλώς ήρθατε στη νέα μας σελίδα';
  {
    const c = await ctx();
    const page = await c.newPage();
    watch(page);
    await page.goto(base + '/#edit');
    await page.fill('#wf-editor input[type=email]', EMAIL);
    await page.fill('#wf-editor input[type=password]', PASSWORD);
    await page.click('#wf-editor button[type=submit]');
    await page.waitForSelector('h1[contenteditable]');
    if (shots) await page.screenshot({ path: `${shots}/editor.png` });
    await page.click('h1');
    await page.keyboard.press('ControlOrMeta+A');
    await page.keyboard.type(NEW_TITLE);
    await page.click('#wf-editor button.primary');
    await page.waitForFunction(() => document.querySelector('#wf-editor')?.shadowRoot?.textContent?.includes('Αποθηκεύτηκε'));
    // history shows the change
    await page.click('#wf-editor button:has-text("Ιστορικό")');
    await page.waitForSelector('#wf-editor .rev');
    if (shots) await page.screenshot({ path: `${shots}/history.png` });
    await c.close();
    const docs = await db.doc('pages/el__home').get();
    assert.equal(docs.get('texts').title, NEW_TITLE);
    assert.equal(docs.get('version'), 1);
    assert.equal(docs.get('updatedBy'), user.uid); // uid on the public doc, not the email (D-023)
    console.log('✓ editor: signed in, edited, saved, revision listed');
  }

  // 3. A new visitor sees the edit immediately (live overlay), without a rebuild.
  {
    const c = await ctx();
    const page = await c.newPage();
    watch(page);
    await page.goto(base + '/');
    await page.waitForFunction((t) => document.querySelector('h1')?.textContent === t, NEW_TITLE);
    console.log('✓ overlay: new visitor sees the edited title without a rebuild');
    await c.close();
  }

  // 4. Rollup + dashboard.
  {
    const admin = createAdminClient({ name: 'e2e', projectId: 'demo-starter', emulator: true });
    const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
    const rolled = await admin.rollupPendingDays({ today: tomorrow, retainRawDays: 30 });
    assert.equal(rolled.length, 1);
    await admin.close();
    const c = await ctx();
    const page = await c.newPage();
    watch(page);
    await page.goto(base + '/admin/');
    await page.fill('#wf-dashboard input[type=email]', EMAIL);
    await page.fill('#wf-dashboard input[type=password]', PASSWORD);
    await page.click('#wf-dashboard button[type=submit]');
    await page.waitForSelector('#wf-dashboard .tile');
    const tiles = await page.$$eval('#wf-dashboard .tile', (els) => els.map((e) => e.textContent));
    // Visitor (2 pages) + overlay check visitor (1 page). Editor sessions (#edit) are not counted.
    assert.equal(tiles[0], '2Επισκέπτες', 'visitors tile');
    assert.equal(tiles[1], '3Προβολές σελίδων', 'pageviews tile');
    if (shots) await page.screenshot({ path: `${shots}/dashboard.png`, fullPage: true });
    console.log('✓ dashboard: rollup read, tiles show 2 visitors / 3 pageviews (editor not counted)');
    await c.close();
  }

  // 5. The 404 page is counted as notfound.
  {
    const c = await ctx();
    const page = await c.newPage();
    await page.goto(base + '/does-not-exist/');
    await page.waitForTimeout(800);
    await c.close();
    const nf = await db.collection('analytics_events').where('t', '==', 'notfound').get();
    assert.equal(nf.size, 1);
    console.log('✓ 404 tracked');
  }

  // 6. Overview panel: collect from the emulator + live preview, then render its local UI.
  {
    const { mkdtempSync, writeFileSync } = await import('node:fs');
    const { tmpdir } = await import('node:os');
    const { join } = await import('node:path');
    const dir = mkdtempSync(join(tmpdir(), 'wf-panel-'));
    writeFileSync(join(dir, 'sites.json'), JSON.stringify({
      port: 4831, notify: false,
      sites: [{ id: 'starter', name: 'Starter site', url: base + '/', emulator: true, projectId: 'demo-starter', locales: ['el', 'en'], defaultLocale: 'el' }],
    }));
    process.env.WF_PANEL_CONFIG = join(dir, 'sites.json');
    const { loadConfig } = await import('@wf/overview-panel/dist/config.js');
    const { Store } = await import('@wf/overview-panel/dist/store.js');
    const { collectAll } = await import('@wf/overview-panel/dist/collect.js');
    const { startServer } = await import('@wf/overview-panel/dist/server.js');
    const cfg = loadConfig();
    const store = new Store(cfg.dataDir);
    const [snap] = await collectAll(cfg, store, { quiet: true });
    assert.equal(snap.error, undefined);
    assert.equal(snap.lastEdit.by, EMAIL);
    assert.equal(snap.lastEdit.page, 'el/home');
    assert.equal(snap.stats.d30.pageviews, 3);
    assert.ok(snap.pages.some((p) => p.locale === 'en' && p.missingTranslations.includes('title')), 'missing EN translation flagged');
    assert.equal(snap.uptime.ok, true);
    assert.deepEqual(snap.brokenLinks, []);
    assert.deepEqual(snap.editors, [{ email: EMAIL, role: 'editor' }]);
    const srv = startServer(cfg, store);
    const c = await ctx();
    const page = await c.newPage();
    await page.goto('http://127.0.0.1:4831/');
    if (shots) await page.screenshot({ path: `${shots}/panel.png`, fullPage: true });
    await page.click('text=Starter site');
    await page.waitForSelector('text=Pages and text edits');
    if (shots) await page.screenshot({ path: `${shots}/panel-site.png`, fullPage: true });
    await c.close();
    srv.close();
    store.close();
    console.log('✓ overview panel: last edit, stats, missing translation, uptime, no broken links, UI renders');
  }

  assert.deepEqual(errors, [], 'no page errors');
} catch (e) {
  failed = true;
  console.error('✗', e);
  console.error('page errors:', errors);
} finally {
  await browser.close();
  preview.kill();
}
process.exit(failed ? 1 : 0);
