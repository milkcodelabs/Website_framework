// End-to-end against the Firestore emulator: visitor REST calls + Admin rollup, with real security rules.
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, setDoc } from 'firebase/firestore';
import { restGetPageTexts, restListPages, restSendEvent, type RestConfig } from '../../src/rest.js';
import { createAdminClient } from '../../src/admin.js';

const dayOffset = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);
const TODAY = dayOffset(0);
const D1 = dayOffset(-2);
const D2 = dayOffset(-1);
const [host, port] = (process.env.FIRESTORE_EMULATOR_HOST ?? '127.0.0.1:8080').split(':');
const cfg: RestConfig = { projectId: 'demo-wf', apiKey: 'fake', emulator: { host: host!, firestorePort: Number(port) } };
let env: RulesTestEnvironment;

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-wf',
    firestore: { rules: readFileSync(new URL('../../firestore.rules', import.meta.url), 'utf8') },
  });
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), 'pages/el__home'), {
      locale: 'el', pageId: 'home', version: 3, texts: { 'hero.title': 'Καλώς <b>ήρθατε</b>' }, updatedAt: new Date('2026-12-01T10:00:00Z'), updatedBy: 'c@site.gr',
    });
  });
});
afterAll(() => env.cleanup());

describe('visitor REST client', () => {
  it('reads page texts and lists pages', async () => {
    const p = await restGetPageTexts(cfg, 'el', 'home');
    expect(p?.version).toBe(3);
    expect(p?.texts['hero.title']).toBe('Καλώς <b>ήρθατε</b>');
    expect(await restGetPageTexts(cfg, 'en', 'home')).toBeNull();
    expect((await restListPages(cfg)).map((x) => x.pageId)).toEqual(['home']);
  });

  it('sends events that pass the rules, then the admin rollup aggregates them', async () => {
    const sent: Promise<Response>[] = [];
    const f: typeof fetch = (i, init) => {
      const r = fetch(i, init);
      sent.push(r);
      return r;
    };
    restSendEvent(cfg, { t: 'pageview', p: '/', l: 'el', d: D1, h: 8, u: true, r: 'google.com', c: 'GR' }, f);
    restSendEvent(cfg, { t: 'pageview', p: '/about/', l: 'el', d: D1, h: 8 }, f);
    restSendEvent(cfg, { t: 'engagement', p: '/', l: 'el', d: D1, h: 8, s: 12.5, u: true }, f);
    restSendEvent(cfg, { t: 'pageview', p: '/', l: 'el', d: D2, h: 8, u: true }, f);
    const results = await Promise.all(sent);
    expect(results.map((r) => r.status)).toEqual([200, 200, 200, 200]);

    const admin = createAdminClient({ name: 'test', projectId: 'demo-wf', emulator: true });
    const days = await admin.rollupPendingDays({ today: TODAY, retainRawDays: 1 });
    expect(days).toEqual([D1, D2]);
    const [r2] = await admin.getRollups(D1, D1);
    expect(r2?.pageviews).toBe(2);
    expect(r2?.visits).toBe(1);
    expect(r2?.engagedSeconds).toBe(12.5);
    // D1 is older than the 1-day retention: raw events deleted. D2 kept.
    expect(await admin.getEvents(D1)).toHaveLength(0);
    expect(await admin.getEvents(D2)).toHaveLength(1);
    // Idempotent
    expect(await admin.rollupPendingDays({ today: TODAY, retainRawDays: 1 })).toEqual([]);
    const pages = await admin.listPages();
    expect(pages[0]).toMatchObject({ pageId: 'home', updatedBy: 'c@site.gr', updatedAt: '2026-12-01T10:00:00.000Z' });
    await admin.close();
  });

  it('a visitor value that is a reserved Firestore name does not block the rollup (D-022)', async () => {
    // `_` is allowed in hosts, so `__x__` passes the rules; the rollup must still store it.
    let sent: Promise<Response> | undefined;
    restSendEvent(cfg, { t: 'pageview', p: '/', l: 'el', d: TODAY, h: 8, u: true, r: '__x__' }, (i, init) => (sent = fetch(i, init)));
    expect((await sent!).status).toBe(200);
    const admin = createAdminClient({ name: 'test-reserved', projectId: 'demo-wf', emulator: true });
    const today = dayOffset(1);
    expect(await admin.rollupPendingDays({ today, retainRawDays: 30 })).toEqual([TODAY]);
    const [r] = await admin.getRollups(TODAY, TODAY);
    expect(r?.referrers['~__x__']).toBe(1);
    await admin.close();
  });
});

describe('inviting editors (D-021)', () => {
  const authHost = process.env.FIREBASE_AUTH_EMULATOR_HOST;
  it.runIf(!!authHost)('replaces an account someone registered before the invite', async () => {
    const email = 'victim@site.gr';
    const r = await fetch(`http://${authHost}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=fake`, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email, password: 'attacker-pw', returnSecureToken: true }),
    });
    const attacker = (await r.json()) as { localId: string };
    expect(attacker.localId).toBeTruthy();
    const admin = createAdminClient({ name: 'test-invite', projectId: 'demo-wf', emulator: true });
    const { uid } = await admin.inviteEditor('Victim@Site.gr');
    expect(uid).not.toBe(attacker.localId);
    const editors = await admin.listEditors();
    expect(editors.find((e) => e.uid === attacker.localId)).toBeUndefined();
    expect(editors.find((e) => e.uid === uid)?.email).toBe(email);
    // Re-inviting an existing editor keeps the account.
    expect((await admin.inviteEditor(email, 'owner')).uid).toBe(uid);
    await admin.close();
  });
});
