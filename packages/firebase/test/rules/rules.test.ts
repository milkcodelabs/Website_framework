import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { addDoc, collection, doc, getDoc, getDocs, serverTimestamp, setDoc, deleteDoc, query, where } from 'firebase/firestore';

let env: RulesTestEnvironment;
const dayOffset = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);
const TODAY = dayOffset(0);
const event = { t: 'pageview', p: '/', l: 'el', d: TODAY, h: 9, u: true, r: 'google.com', c: 'GR', dv: 'mobile' };

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-wf',
    firestore: { rules: readFileSync(new URL('../../firestore.rules', import.meta.url), 'utf8') },
  });
});
afterAll(() => env.cleanup());
beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, 'editors/client1'), { role: 'editor', email: 'client@site.gr' });
    await setDoc(doc(db, 'editors/michael'), { role: 'owner', email: 'm@x.gr' });
    await setDoc(doc(db, 'pages/el__home'), { locale: 'el', pageId: 'home', version: 1, texts: { 'hero.title': 'Γεια' }, updatedAt: new Date(), updatedBy: 'm@x.gr' });
  });
});

const anon = () => env.unauthenticatedContext().firestore();
const client = () => env.authenticatedContext('client1', { email: 'client@site.gr' }).firestore();
const stranger = () => env.authenticatedContext('random', { email: 'r@evil.com' }).firestore();
const pageUpdate = (version: number, by = 'client1') => ({
  locale: 'el', pageId: 'home', version, texts: { 'hero.title': 'Καλώς ήρθατε' }, updatedAt: serverTimestamp(), updatedBy: by,
});

describe('pages', () => {
  it('anyone can read page texts', async () => {
    await assertSucceeds(getDoc(doc(anon(), 'pages/el__home')));
    await assertSucceeds(getDocs(collection(anon(), 'pages')));
  });
  it('editors can update with version + 1', async () => {
    await assertSucceeds(setDoc(doc(client(), 'pages/el__home'), pageUpdate(2)));
  });
  it('rejects wrong version, spoofed author, or anonymous/stranger edits', async () => {
    await assertFails(setDoc(doc(client(), 'pages/el__home'), pageUpdate(5)));
    await assertFails(setDoc(doc(client(), 'pages/el__home'), pageUpdate(2, 'michael')));
    await assertFails(setDoc(doc(anon(), 'pages/el__home'), pageUpdate(2)));
    await assertFails(setDoc(doc(stranger(), 'pages/el__home'), pageUpdate(2, 'random')));
  });
  it('public page docs record the uid, not the email (D-023)', async () => {
    await assertFails(setDoc(doc(client(), 'pages/el__home'), pageUpdate(2, 'client@site.gr')));
  });
  it('an editor whose account email changed loses access (D-021)', async () => {
    const moved = env.authenticatedContext('client1', { email: 'attacker@evil.com' }).firestore();
    await assertFails(setDoc(doc(moved, 'pages/el__home'), pageUpdate(2)));
    await assertFails(getDocs(collection(moved, 'analytics_daily')));
  });
  it('doc id must match locale and page', async () => {
    await assertFails(setDoc(doc(client(), 'pages/en__home'), { ...pageUpdate(1) }));
    await assertSucceeds(setDoc(doc(client(), 'pages/el__about'), { ...pageUpdate(1), pageId: 'about' }));
  });
  it('only the owner can delete', async () => {
    await assertFails(deleteDoc(doc(client(), 'pages/el__home')));
    await assertSucceeds(deleteDoc(doc(env.authenticatedContext('michael', { email: 'm@x.gr' }).firestore(), 'pages/el__home')));
  });
  it('revisions: editors create and read, public cannot', async () => {
    const rev = { locale: 'el', pageId: 'home', version: 2, changes: { a: { from: null, to: 'x' } }, at: serverTimestamp(), by: 'client@site.gr' };
    await assertSucceeds(addDoc(collection(client(), 'pages/el__home/revisions'), rev));
    await assertFails(addDoc(collection(anon(), 'pages/el__home/revisions'), rev));
    await assertFails(getDocs(collection(anon(), 'pages/el__home/revisions')));
  });
});

describe('analytics', () => {
  it('anyone can create a valid event', async () => {
    await assertSucceeds(addDoc(collection(anon(), 'analytics_events'), event));
  });
  it('rejects invalid or identifying events', async () => {
    await assertFails(addDoc(collection(anon(), 'analytics_events'), { ...event, ip: '1.2.3.4' }));
    await assertFails(addDoc(collection(anon(), 'analytics_events'), { ...event, h: 24 }));
    await assertFails(addDoc(collection(anon(), 'analytics_events'), { ...event, p: 'x'.repeat(301) }));
    await assertFails(addDoc(collection(anon(), 'analytics_events'), { ...event, t: 'hack' }));
    await assertFails(addDoc(collection(anon(), 'analytics_events'), { t: 'pageview', p: '/' }));
    await assertFails(addDoc(collection(anon(), 'analytics_events'), { ...event, p: '/a\nb' }));
  });
  it('accepts dates from two days ago to tomorrow only (D-022)', async () => {
    for (const n of [-2, -1, 0, 1]) await assertSucceeds(addDoc(collection(anon(), 'analytics_events'), { ...event, d: dayOffset(n) }));
    for (const d of [dayOffset(-4), dayOffset(2), '9999-12-31', '2026-99-99', '2026-00-10']) {
      await assertFails(addDoc(collection(anon(), 'analytics_events'), { ...event, d }));
    }
  });
  it('restricts free-text and structured fields (D-022)', async () => {
    const add = (x: object) => addDoc(collection(anon(), 'analytics_events'), { ...event, ...x });
    await assertSucceeds(add({ us: 'newsletter', um: 'email', uc: 'Χριστούγεννα 2026', b: 'Chrome', o: 'Windows', vl: 'el' }));
    await assertSucceeds(add({ r: 'xn--hxajbheg2az3al.gr' }));
    await assertFails(add({ r: 'Evil.com' }));
    await assertFails(add({ r: "a'b" }));
    await assertFails(add({ us: "a'b" }));
    await assertFails(add({ us: 'a\u2019b' }));
    await assertFails(add({ um: 'a"b' }));
    await assertFails(add({ uc: '<script>' }));
    await assertFails(add({ uc: 'a\\b' }));
    await assertFails(add({ uc: 'a\tb' }));
    await assertFails(add({ b: 'Chr ome' }));
    await assertFails(add({ c: 'gr' }));
    await assertSucceeds(add({ t: 'vital', n: 'LCP', v: 1200 }));
    await assertFails(add({ t: 'vital', n: '__proto__', v: 1 }));
    await assertSucceeds(add({ t: 'outbound', n: 'maps.google.com' }));
    await assertFails(add({ t: 'outbound', n: "x'y" }));
  });
  it('only editors can read events and rollups; nobody writes rollups', async () => {
    await assertFails(getDocs(query(collection(anon(), 'analytics_events'), where('d', '==', TODAY))));
    await assertFails(getDocs(collection(stranger(), 'analytics_events')));
    await assertSucceeds(getDocs(query(collection(client(), 'analytics_events'), where('d', '==', TODAY))));
    await assertSucceeds(getDocs(collection(client(), 'analytics_daily')));
    await assertFails(setDoc(doc(client(), 'analytics_daily/2026-12-03'), { pageviews: 1 }));
  });
});

describe('editors', () => {
  it('users read only their own editor doc and cannot grant roles', async () => {
    await assertSucceeds(getDoc(doc(client(), 'editors/client1')));
    await assertFails(getDoc(doc(client(), 'editors/michael')));
    await assertFails(setDoc(doc(stranger(), 'editors/random'), { role: 'owner' }));
  });
});
