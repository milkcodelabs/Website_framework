// SEF site smoke test against the emulators (Firestore, Auth, Hosting with the real firebase.json):
// old .html URLs redirect, visitors get no cookies/storage, an editor can change a text and visitors see it.
// Run: pnpm --filter @wf/e2e test:sef
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_PATH ?? 'playwright');
const base = 'http://127.0.0.1:5050';
const EMAIL = 'editor@sef.gr';
const PASSWORD = 'test-password-123';
const app = initializeApp({ projectId: 'demo-sef' }, 'seed');
const db = getFirestore(app);
const user = await getAuth(app).createUser({ email: EMAIL, password: PASSWORD });
await db.doc(`editors/${user.uid}`).set({ email: EMAIL, role: 'editor' });

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
const browser = await chromium.launch({ args: ['--disable-blink-features=AutomationControlled'] });
const ctx = () => browser.newContext({ userAgent: UA, locale: 'el-GR', timezoneId: 'Europe/Athens', viewport: { width: 1280, height: 900 } });
const errors = [];
const watch = (p) => {
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => m.type() === 'error' && !m.text().includes('404') && errors.push(m.text()));
};
let failed = false;
try {
  // 1. Old URLs redirect permanently to the new ones.
  for (const [from, to] of [['/about.html', '/about/'], ['/participate.html', '/participate/'], ['/index.html', '/']]) {
    const r = await fetch(base + from, { redirect: 'manual' });
    assert.equal(r.status, 301, from);
    assert.equal(new URL(r.headers.get('location'), base).pathname, to, from);
  }
  console.log('✓ old .html URLs redirect (301)');

  // 2. Visitor: all pages load, no cookies or storage.
  {
    const c = await ctx();
    const page = await c.newPage();
    watch(page);
    for (const p of ['/', '/about/', '/committees/', '/participate/', '/team/', '/faq/', '/contact/']) {
      const r = await page.goto(base + p);
      assert.equal(r.status(), 200, p);
    }
    const storage = await page.evaluate(() => ({ ls: localStorage.length, ss: sessionStorage.length, cookie: document.cookie }));
    assert.deepEqual(storage, { ls: 0, ss: 0, cookie: '' });
    assert.equal((await c.cookies()).length, 0);
    // Register buttons point to the Google Form.
    assert.match(await page.getAttribute('.nav__cta a', 'href'), /docs\.google\.com\/forms/);
    await c.close();
    console.log('✓ visitor: 7 pages, no cookies/storage, register buttons go to the form');
  }

  // 3. Editor changes the home title; a new visitor sees it without a rebuild.
  const NEW = 'Το σχολείο που θέλουμε';
  {
    const c = await ctx();
    const page = await c.newPage();
    watch(page);
    await page.goto(base + '/#edit');
    await page.fill('#wf-editor input[type=email]', EMAIL);
    await page.fill('#wf-editor input[type=password]', PASSWORD);
    await page.click('#wf-editor button[type=submit]');
    await page.waitForSelector('[data-edit="hero.h1"][contenteditable]');
    await page.click('[data-edit="hero.h1"]');
    await page.keyboard.press('ControlOrMeta+A');
    await page.keyboard.type(NEW);
    await page.click('#wf-editor button.primary');
    await page.waitForFunction(() => document.querySelector('#wf-editor')?.shadowRoot?.textContent?.includes('Αποθηκεύτηκε'));
    await c.close();
    const doc = await db.doc('pages/el__home').get();
    assert.equal(doc.get('texts')['hero.h1'], NEW);
  }
  {
    const c = await ctx();
    const page = await c.newPage();
    watch(page);
    await page.goto(base + '/');
    await page.waitForFunction((t) => document.querySelector('[data-edit="hero.h1"]')?.textContent === t, NEW);
    await c.close();
    console.log('✓ editor: edited the home title, visitors see it live');
  }
  assert.deepEqual(errors, [], 'no page errors');
} catch (e) {
  failed = true;
  console.error('✗', e, errors);
} finally {
  await browser.close();
}
process.exit(failed ? 1 : 0);
