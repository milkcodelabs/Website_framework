// End-to-end against the Firestore emulator: visitor REST calls + Admin rollup, with real security rules.
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, setDoc } from 'firebase/firestore';
import { restGetPageTexts, restListPages, restSendEvent, type RestConfig } from '../../src/rest.js';
import { createAdminClient } from '../../src/admin.js';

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
    restSendEvent(cfg, { t: 'pageview', p: '/', l: 'el', d: '2026-12-02', h: 8, u: true, r: 'google.com', c: 'GR' }, f);
    restSendEvent(cfg, { t: 'pageview', p: '/about/', l: 'el', d: '2026-12-02', h: 8 }, f);
    restSendEvent(cfg, { t: 'engagement', p: '/', l: 'el', d: '2026-12-02', h: 8, s: 12.5, u: true }, f);
    restSendEvent(cfg, { t: 'pageview', p: '/', l: 'el', d: '2026-12-03', h: 8, u: true }, f);
    const results = await Promise.all(sent);
    expect(results.map((r) => r.status)).toEqual([200, 200, 200, 200]);

    const admin = createAdminClient({ name: 'test', projectId: 'demo-wf', emulator: true });
    const days = await admin.rollupPendingDays({ today: '2026-12-04', retainRawDays: 1 });
    expect(days).toEqual(['2026-12-02', '2026-12-03']);
    const [r2] = await admin.getRollups('2026-12-02', '2026-12-02');
    expect(r2?.pageviews).toBe(2);
    expect(r2?.visits).toBe(1);
    expect(r2?.engagedSeconds).toBe(12.5);
    // 2026-12-02 is older than the 1-day retention: raw events deleted. 2026-12-03 kept.
    expect(await admin.getEvents('2026-12-02')).toHaveLength(0);
    expect(await admin.getEvents('2026-12-03')).toHaveLength(1);
    // Idempotent
    expect(await admin.rollupPendingDays({ today: '2026-12-04', retainRawDays: 1 })).toEqual([]);
    const pages = await admin.listPages();
    expect(pages[0]).toMatchObject({ pageId: 'home', updatedBy: 'c@site.gr', updatedAt: '2026-12-01T10:00:00.000Z' });
    await admin.close();
  });
});
