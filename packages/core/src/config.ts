/** Per-site configuration (`site.config.ts`). Serialisable: it is embedded in pages for the runtime. */
import type { Locale } from './content.js';

export interface FirebaseBackendConfig {
  kind: 'firebase';
  /** Public web config from the Firebase console. These values are not secrets. */
  apiKey: string;
  projectId: string;
  authDomain?: string;
  appId?: string;
  /** Firestore database id. Default '(default)'. */
  databaseId?: string;
  /** Use the local Firebase Emulator Suite (dev only). */
  emulator?: { host: string; firestorePort: number; authPort: number };
}

export type BackendConfig = FirebaseBackendConfig;

export interface SiteConfig {
  /** Short id, used by the overview panel. */
  id: string;
  name: string;
  /** Production URL, e.g. https://example.gr */
  url: string;
  locales: Locale[];
  defaultLocale: Locale;
  backend: BackendConfig;
  analytics?: {
    enabled?: boolean;
    /** Collect Core Web Vitals (adds ~1 write per pageview). Default false. */
    webVitals?: boolean;
    /** Track clicks to other sites. Default true. */
    outbound?: boolean;
  };
  /** Language of the editor and dashboard UI. Default: the site's defaultLocale if supported, else 'en'. */
  adminLocale?: 'el' | 'en';
}

export function defineSite(config: SiteConfig): SiteConfig {
  if (!config.locales.includes(config.defaultLocale)) {
    throw new Error(`defaultLocale "${config.defaultLocale}" must be one of locales: ${config.locales.join(', ')}`);
  }
  return config;
}

/** Subset of the config the visitor runtime needs, embedded as JSON in every page. */
export interface RuntimeConfig {
  /** Public backend config (used to lazily start the editor backend). */
  backend: BackendConfig;
  projectId: string;
  apiKey: string;
  databaseId: string;
  emulator?: { host: string; firestorePort: number; authPort: number } | undefined;
  locale: Locale;
  locales: Locale[];
  pageId: string;
  /** Content version baked into this HTML at build time, per doc id. */
  baked: Record<string, number>;
  analytics: boolean;
  webVitals: boolean;
  outbound: boolean;
  notFound: boolean;
  adminLocale: 'el' | 'en';
}
