// Browser check against the emulators: editor edits a page text and a shared text on /de/services/,
// a visitor sees them live, Greek stays unchanged, no cookies or storage, pageviews recorded.
// Run: pnpm --filter notary-site test:e2e  (needs Java for the emulators)
import { spawn, execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
const req = createRequire(new URL('../../../e2e/package.json', import.meta.url));
const { initializeApp } = req('firebase-admin/app');
const { getAuth } = req('firebase-admin/auth');
const { getFirestore } = req('firebase-admin/firestore');
const { chromium } = createRequire(import.meta.url)('playwright');
const site = fileURLToPath(new URL('..', import.meta.url));
const base = 'http://localhost:4331';
const EMAIL = 'client@notary.gr', PASSWORD = 'test-password-123';
const app = initializeApp({ projectId: 'demo-notary' });
const db = getFirestore(app);
const user = await getAuth(app).createUser({ email: EMAIL, password: PASSWORD });
await db.doc(`editors/${user.uid}`).set({ email: EMAIL, role: 'editor' });
const env = { ...process.env, WF_EMULATOR: '1' };
execFileSync('npx', ['astro', 'build'], { cwd: site, env, stdio: 'ignore' });
const preview = spawn('npx', ['astro', 'preview', '--port', '4331', '--host', 'localhost'], { cwd: site, env, stdio: 'ignore' });
for (let i = 0; i < 60; i++) { try { if ((await fetch(base + '/')).ok) break; } catch {} await new Promise((r) => setTimeout(r, 500)); }
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
const browser = await chromium.launch({ args: ['--disable-blink-features=AutomationControlled'] });
const ctx = () => browser.newContext({ userAgent: UA, viewport: { width: 1366, height: 900 } });
const errors = [];
try {
  // Editor on the German services page: change a page text and the global phone number.
  let c = await ctx(); let page = await c.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(base + '/de/services/#edit');
  await page.fill('#wf-editor input[type=email]', EMAIL);
  await page.fill('#wf-editor input[type=password]', PASSWORD);
  await page.click('#wf-editor button[type=submit]');
  await page.waitForSelector('[data-edit="srv.c1.i1"][contenteditable]');
  await page.screenshot({ path: (process.env.SHOTS_DIR ?? '/tmp') + '/notary-editor.png' });
  await page.click('[data-edit="srv.c1.i1"]'); await page.keyboard.press('ControlOrMeta+A'); await page.keyboard.type('Kauf und Verkauf von Immobilien');
  await page.click('footer [data-edit="info.phone"]'); await page.keyboard.press('ControlOrMeta+A'); await page.keyboard.type('+30 2310 999 999');
  await page.click('#wf-editor button.primary');
  await page.waitForFunction(() => document.querySelector('#wf-editor')?.shadowRoot?.textContent?.match(/Αποθηκεύτηκε|Saved/));
  await c.close();
  assert.equal((await db.doc('pages/de__services').get()).get('texts')['srv.c1.i1'], 'Kauf und Verkauf von Immobilien');
  assert.equal((await db.doc('pages/de___global').get()).get('texts')['info.phone'], '+30 2310 999 999');
  console.log('✓ editor saved a page text and a shared text on /de/services/');
  // Visitor on German contact page sees the new phone live; Greek page untouched; no cookies/storage.
  c = await ctx(); page = await c.newPage();
  await page.goto(base + '/de/contact/');
  await page.waitForFunction(() => [...document.querySelectorAll('[data-edit="info.phone"]')].every((e) => e.textContent === '+30 2310 999 999'));
  const st = await page.evaluate(() => ({ ls: localStorage.length, ss: sessionStorage.length, cookie: document.cookie }));
  assert.deepEqual(st, { ls: 0, ss: 0, cookie: '' }); assert.equal((await c.cookies()).length, 0);
  await page.goto(base + '/contact/'); await page.waitForTimeout(800);
  assert.equal(await page.textContent('footer [data-edit="info.phone"]'), '+30 2310 272 121');
  console.log('✓ visitor sees the shared edit live on another German page, Greek unchanged, no cookies/storage');
  await page.goto(base + '/he/'); await page.waitForTimeout(800); await c.close();
  const pv = (await db.collection('analytics_events').get()).docs.map((d) => d.data()).filter((e) => e.t === 'pageview');
  assert.ok(pv.length >= 3, 'pageviews recorded'); console.log('✓ cookieless pageviews recorded:', pv.map((e) => e.p).join(', '));
  assert.deepEqual(errors, []);
} finally { await browser.close(); preview.kill(); }
process.exit(0);
