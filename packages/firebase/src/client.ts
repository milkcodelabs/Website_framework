/**
 * Firebase SDK adapter for signed-in editors. Loaded lazily by @wf/editor and @wf/dashboard only,
 * never for anonymous visitors (R3).
 */
import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import {
  getAuth, connectAuthEmulator, signInWithEmailAndPassword, signOut, sendPasswordResetEmail, onAuthStateChanged,
  browserLocalPersistence, setPersistence, type Auth, type User,
} from 'firebase/auth';
import {
  getFirestore, connectFirestoreEmulator, doc, getDoc, getDocs, collection, query, where, orderBy, limit as qLimit,
  runTransaction, serverTimestamp, documentId, Timestamp, type Firestore, type DocumentData,
} from 'firebase/firestore';
import type {
  AnalyticsEvent, AnalyticsSource, AuthProvider, ContentStore, DailyRollup, EditorBackend, EditorUser, FirebaseBackendConfig,
  Locale, PageId, PageTexts, Revision, Role, TextKey,
} from '@wf/core';
import { pageDocId, parsePageDocId } from '@wf/core';

/** Raw events the browser dashboard reads per day not yet rolled up by the panel (D-022). */
export const MAX_RAW_EVENTS_PER_DAY = 3000;

const iso = (v: unknown): string | null => (v instanceof Timestamp ? v.toDate().toISOString() : typeof v === 'string' ? v : null);

function toPageTexts(id: string, d: DocumentData | undefined): PageTexts | null {
  if (!d) return null;
  const parsed = parsePageDocId(id);
  return {
    locale: d.locale ?? parsed?.locale,
    pageId: d.pageId ?? parsed?.pageId,
    version: d.version ?? 0,
    texts: d.texts ?? {},
    updatedAt: iso(d.updatedAt),
    updatedBy: d.updatedBy ?? null,
  };
}

export function createFirebaseBackend(cfg: FirebaseBackendConfig): EditorBackend {
  const app: FirebaseApp =
    getApps().find((a) => a.name === 'wf') ??
    initializeApp({ apiKey: cfg.apiKey, projectId: cfg.projectId, authDomain: cfg.authDomain ?? `${cfg.projectId}.firebaseapp.com`, appId: cfg.appId }, 'wf');
  const auth: Auth = getAuth(app);
  const db: Firestore = cfg.databaseId ? getFirestore(app, cfg.databaseId) : getFirestore(app);
  if (cfg.emulator) {
    try {
      connectAuthEmulator(auth, `http://${cfg.emulator.host}:${cfg.emulator.authPort}`, { disableWarnings: true });
      connectFirestoreEmulator(db, cfg.emulator.host, cfg.emulator.firestorePort);
    } catch {
      /* already connected */
    }
  }
  // Editors stay signed in on their own device (strictly necessary for the service they asked for).
  void setPersistence(auth, browserLocalPersistence);

  let current: EditorUser | null = null;
  const roleCache = new Map<string, Role | null>();

  async function toEditorUser(u: User | null): Promise<EditorUser | null> {
    if (!u) return null;
    if (!roleCache.has(u.uid)) {
      try {
        const snap = await getDoc(doc(db, 'editors', u.uid));
        const role = snap.exists() ? ((snap.data().role as Role) ?? null) : null;
        roleCache.set(u.uid, role === 'owner' || role === 'editor' ? role : null);
      } catch {
        roleCache.set(u.uid, null);
      }
    }
    return { uid: u.uid, email: u.email, role: roleCache.get(u.uid) ?? null };
  }

  const authProvider: AuthProvider = {
    async signIn(email, password) {
      const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
      current = await toEditorUser(cred.user);
      return current!;
    },
    async signOut() {
      await signOut(auth);
      current = null;
    },
    async sendPasswordReset(email) {
      await sendPasswordResetEmail(auth, email.trim());
    },
    current: () => current,
    onChange(cb) {
      return onAuthStateChanged(auth, async (u) => {
        current = await toEditorUser(u);
        cb(current);
      });
    },
  };

  const pagesCol = collection(db, 'pages');

  const content: ContentStore = {
    async getPageTexts(locale, pageId) {
      const id = pageDocId(locale, pageId);
      const snap = await getDoc(doc(db, 'pages', id));
      return snap.exists() ? toPageTexts(id, snap.data()) : null;
    },
    async saveTexts(locale: Locale, pageId: PageId, changes: Record<TextKey, string>, user: EditorUser) {
      const id = pageDocId(locale, pageId);
      const ref = doc(db, 'pages', id);
      // Revisions (editors only) record the email; the public page doc records only the uid (D-023).
      const by = user.email ?? user.uid;
      return runTransaction(db, async (tx) => {
        const snap = await tx.get(ref);
        const prev = snap.exists() ? snap.data() : undefined;
        const texts: Record<string, string> = { ...(prev?.texts ?? {}) };
        const diff: Revision['changes'] = {};
        for (const [k, v] of Object.entries(changes)) {
          if ((texts[k] ?? null) === v) continue;
          diff[k] = { from: texts[k] ?? null, to: v };
          texts[k] = v;
        }
        const version = (prev?.version ?? 0) + (Object.keys(diff).length ? 1 : 0);
        if (Object.keys(diff).length) {
          tx.set(ref, { locale, pageId, version, texts, updatedAt: serverTimestamp(), updatedBy: user.uid });
          const revRef = doc(collection(db, 'pages', id, 'revisions'));
          tx.set(revRef, { locale, pageId, version, changes: diff, at: serverTimestamp(), by });
        }
        return { locale, pageId, version, texts, updatedAt: new Date().toISOString(), updatedBy: user.uid };
      });
    },
    async listRevisions(locale, pageId, limit = 50) {
      const id = pageDocId(locale, pageId);
      const snaps = await getDocs(query(collection(db, 'pages', id, 'revisions'), orderBy('version', 'desc'), qLimit(limit)));
      return snaps.docs.map((s) => {
        const d = s.data();
        return { id: s.id, locale: d.locale, pageId: d.pageId, version: d.version, changes: d.changes, at: iso(d.at) ?? '', by: d.by };
      });
    },
    async revertRevision(rev, user) {
      const restore: Record<string, string> = {};
      for (const [k, c] of Object.entries(rev.changes)) restore[k] = c.from ?? '';
      return content.saveTexts(rev.locale, rev.pageId, restore, user);
    },
    async listPages() {
      const snaps = await getDocs(pagesCol);
      return snaps.docs.map((s) => toPageTexts(s.id, s.data())).filter((p): p is PageTexts => !!p);
    },
  };

  const analytics: AnalyticsSource = {
    async getRollups(fromDay, toDay) {
      const snaps = await getDocs(
        query(collection(db, 'analytics_daily'), where(documentId(), '>=', fromDay), where(documentId(), '<=', toDay)),
      );
      return snaps.docs.map((s) => s.data() as DailyRollup);
    },
    async getEvents(day) {
      // Capped: events can be written anonymously, so a flood must not turn each dashboard load into
      // tens of thousands of reads (D-022). Real sites stay far below this per day.
      const snaps = await getDocs(query(collection(db, 'analytics_events'), where('d', '==', day), qLimit(MAX_RAW_EVENTS_PER_DAY)));
      return snaps.docs.map((s) => s.data() as AnalyticsEvent);
    },
  };

  return { auth: authProvider, content, analytics };
}
