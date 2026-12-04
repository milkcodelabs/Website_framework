/**
 * Backend-neutral interfaces (R6). Everything outside an adapter package talks only to these.
 * v1 adapter: @wf/firebase. Later candidates: Supabase, PocketBase, Cloudflare D1.
 */
import type { AnalyticsEvent } from './analytics.js';
import type { Locale, PageId, PageTexts, Revision, TextKey } from './content.js';
import type { DailyRollup } from './rollup.js';

export type Role = 'owner' | 'editor';

export interface EditorUser {
  uid: string;
  email: string | null;
  /** null when signed in but not allow-listed for this site. */
  role: Role | null;
}

/** Public, read-only content access. Must be tiny: it runs for every visitor. */
export interface PublicContentReader {
  getPageTexts(locale: Locale, pageId: PageId): Promise<PageTexts | null>;
}

/** Full content access for signed-in editors. */
export interface ContentStore extends PublicContentReader {
  /** Saves changed keys, bumps the version, appends a revision. Values must already be sanitised. */
  saveTexts(locale: Locale, pageId: PageId, changes: Record<TextKey, string>, user: EditorUser): Promise<PageTexts>;
  listRevisions(locale: Locale, pageId: PageId, limit?: number): Promise<Revision[]>;
  /** Restores the values a revision replaced (undo). */
  revertRevision(revision: Revision, user: EditorUser): Promise<PageTexts>;
  listPages(): Promise<PageTexts[]>;
}

export interface AnalyticsSink {
  send(event: AnalyticsEvent): void;
}

export interface AnalyticsSource {
  /** Rollups for full past days within the range (inclusive). */
  getRollups(fromDay: string, toDay: string): Promise<DailyRollup[]>;
  /** Raw events for one day (used for today, and for days not rolled up yet). */
  getEvents(day: string): Promise<AnalyticsEvent[]>;
}

export interface AuthProvider {
  signIn(email: string, password: string): Promise<EditorUser>;
  signOut(): Promise<void>;
  sendPasswordReset(email: string): Promise<void>;
  current(): EditorUser | null;
  onChange(cb: (user: EditorUser | null) => void): () => void;
}

/** Everything an editor session needs, created lazily after sign-in. */
export interface EditorBackend {
  auth: AuthProvider;
  content: ContentStore;
  analytics: AnalyticsSource;
}
