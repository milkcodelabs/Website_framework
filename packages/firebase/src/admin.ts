/**
 * Firebase Admin SDK adapter, for trusted local tooling only (overview panel, invite script).
 * Uses one service-account key per site project (D-006). Keys never leave Michael's machine.
 */
import { initializeApp, cert, deleteApp, type App } from 'firebase-admin/app';
import { getFirestore, Timestamp, FieldPath, type Firestore } from 'firebase-admin/firestore';
import { getAuth } from 'firebase-admin/auth';
import { readFileSync } from 'node:fs';
import type { AnalyticsEvent, DailyRollup, PageTexts, Role } from '@wf/core';
import { rollupDay, utcDay } from '@wf/core';

export interface AdminSiteOptions {
  /** Unique name for this app instance (site id). */
  name: string;
  serviceAccountPath?: string;
  projectId?: string;
  databaseId?: string;
  /** Use the emulator (sets FIRESTORE_EMULATOR_HOST / FIREBASE_AUTH_EMULATOR_HOST before calling). */
  emulator?: boolean;
}

export interface PageEditInfo extends PageTexts {
  revisionCount?: number;
}

export interface AdminClient {
  projectId: string;
  /** Rolls up every finished day that has raw events and no rollup yet. Returns rolled-up days. */
  rollupPendingDays(opts?: { today?: string; retainRawDays?: number }): Promise<string[]>;
  getRollups(fromDay: string, toDay: string): Promise<DailyRollup[]>;
  getEvents(day: string): Promise<AnalyticsEvent[]>;
  listPages(): Promise<PageEditInfo[]>;
  listEditors(): Promise<{ uid: string; email: string | null; role: Role }[]>;
  /** Creates the user (replacing a self-registered account with that email), grants the role, returns a password-setup link. */
  inviteEditor(email: string, role?: Role): Promise<{ uid: string; link: string }>;
  removeEditor(email: string): Promise<void>;
  close(): Promise<void>;
}

const iso = (v: unknown): string | null => (v instanceof Timestamp ? v.toDate().toISOString() : typeof v === 'string' ? v : null);

export function createAdminClient(opts: AdminSiteOptions): AdminClient {
  let projectId = opts.projectId ?? '';
  let app: App;
  if (opts.serviceAccountPath && !opts.emulator) {
    const sa = JSON.parse(readFileSync(opts.serviceAccountPath, 'utf8'));
    projectId ||= sa.project_id;
    app = initializeApp({ credential: cert(sa), projectId }, opts.name);
  } else {
    app = initializeApp({ projectId }, opts.name);
  }
  const db: Firestore = opts.databaseId ? getFirestore(app, opts.databaseId) : getFirestore(app);
  const auth = getAuth(app);

  async function getEvents(day: string): Promise<AnalyticsEvent[]> {
    const snap = await db.collection('analytics_events').where('d', '==', day).get();
    return snap.docs.map((d) => d.data() as AnalyticsEvent);
  }

  return {
    projectId,
    async rollupPendingDays({ today = utcDay(new Date()), retainRawDays = 7 } = {}) {
      const cutoffDate = new Date(today + 'T00:00:00Z');
      cutoffDate.setUTCDate(cutoffDate.getUTCDate() - retainRawDays);
      const cutoff = utcDay(cutoffDate);
      /** Next finished day (before today) that still has raw events, after `after`. */
      const nextDay = async (after: string): Promise<string> => {
        let q = db.collection('analytics_events').where('d', '<', today);
        if (after) q = q.where('d', '>', after);
        const snap = await q.orderBy('d').limit(1).get();
        return snap.empty ? '' : (snap.docs[0]!.get('d') as string);
      };
      const done: string[] = [];
      const failed: string[] = [];
      for (let day = await nextDay(''); day; day = await nextDay(day)) {
        const ref = db.collection('analytics_daily').doc(day);
        if (!(await ref.get()).exists) {
          try {
            await ref.set(rollupDay(day, await getEvents(day)));
            done.push(day);
          } catch {
            // One bad day must not block every later day (D-022). Keep its raw events for a retry, and keep the
            // message generic: error text can contain visitor-supplied values.
            failed.push(day);
            continue;
          }
        }
        // Raw events past the retention window are deleted once rolled up (keeps storage and reads small).
        if (day < cutoff) {
          const snap = await db.collection('analytics_events').where('d', '==', day).get();
          for (let i = 0; i < snap.docs.length; i += 400) {
            const batch = db.batch();
            snap.docs.slice(i, i + 400).forEach((d) => batch.delete(d.ref));
            await batch.commit();
          }
        }
      }
      if (failed.length) throw new Error(`Rollup failed for ${failed.length} day(s): ${failed.join(', ')}`);
      return done;
    },
    async getRollups(fromDay, toDay) {
      const snap = await db
        .collection('analytics_daily')
        .where(FieldPath.documentId(), '>=', fromDay)
        .where(FieldPath.documentId(), '<=', toDay)
        .get();
      return snap.docs.map((d) => d.data() as DailyRollup);
    },
    getEvents,
    async listPages() {
      const snap = await db.collection('pages').get();
      return Promise.all(
        snap.docs.map(async (d) => {
          const x = d.data();
          const revs = await d.ref.collection('revisions').count().get();
          return {
            locale: x.locale, pageId: x.pageId, version: x.version ?? 0, texts: x.texts ?? {},
            updatedAt: iso(x.updatedAt), updatedBy: x.updatedBy ?? null, revisionCount: revs.data().count,
          };
        }),
      );
    },
    async listEditors() {
      const snap = await db.collection('editors').get();
      return snap.docs.map((d) => ({ uid: d.id, email: (d.get('email') as string) ?? null, role: d.get('role') as Role }));
    },
    async inviteEditor(rawEmail, role = 'editor') {
      const email = rawEmail.trim().toLowerCase();
      let user = await auth.getUserByEmail(email).catch(() => null);
      // Anyone can sign up with any email using the public API key. An account that is not already an editor
      // may have been registered by someone else who knows its password, so it is replaced, never reused (D-021).
      if (user && !(await db.collection('editors').doc(user.uid).get()).exists) {
        await auth.deleteUser(user.uid);
        user = null;
      }
      const uid = user?.uid ?? (await auth.createUser({ email, emailVerified: false })).uid;
      await db.collection('editors').doc(uid).set({ email, role, invitedAt: Timestamp.now() });
      const link = await auth.generatePasswordResetLink(email);
      return { uid, link };
    },
    async removeEditor(email) {
      const user = await auth.getUserByEmail(email.trim().toLowerCase());
      await db.collection('editors').doc(user.uid).delete();
      await auth.updateUser(user.uid, { disabled: true });
      await auth.revokeRefreshTokens(user.uid);
    },
    close: () => deleteApp(app),
  };
}
