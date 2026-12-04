import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { addDoc, collection, doc, getDoc, getDocs, serverTimestamp, setDoc, deleteDoc, query, where } from 'firebase/firestore';

let env: RulesTestEnvironment;
const event = { t: 'pageview', p: '/', l: 'el', d: '2026-12-04', h: 9, u: true, r: 'google.com', c: 'GR', dv: 'mobile' };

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
const pageUpdate = (version: number, email = 'client@site.gr') => ({
  locale: 'el', pageId: 'home', version, texts: { 'hero.title': 'Καλώς ήρθατε' }, updatedAt: serverTimestamp(), updatedBy: email,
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
    await assertFails(setDoc(doc(client(), 'pages/el__home'), pageUpdate(2, 'someone@else.gr')));
    await assertFails(setDoc(doc(anon(), 'pages/el__home'), pageUpdate(2)));
    await assertFails(setDoc(doc(stranger(), 'pages/el__home'), pageUpdate(2, 'r@evil.com')));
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
  });
  it('only editors can read events and rollups; nobody writes rollups', async () => {
    await assertFails(getDocs(query(collection(anon(), 'analytics_events'), where('d', '==', '2026-12-04'))));
    await assertFails(getDocs(collection(stranger(), 'analytics_events')));
    await assertSucceeds(getDocs(query(collection(client(), 'analytics_events'), where('d', '==', '2026-12-04'))));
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
