import { readFileSync, existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export interface SiteEntry {
  id: string;
  name: string;
  url: string;
  /** Path to the Firebase service-account key (relative to the panel folder). Keep it out of git. */
  serviceAccount?: string;
  /** Emulator mode (development/tests): uses projectId with FIRESTORE_EMULATOR_HOST. */
  emulator?: boolean;
  projectId?: string;
  locales: string[];
  defaultLocale: string;
}

export interface PanelConfig {
  port: number;
  notify: boolean;
  /** Warn when estimated daily usage passes this share of a Spark quota. */
  quotaWarnAt: number;
  sslWarnDays: number;
  checkExternalLinks: boolean;
  maxCrawlPages: number;
  dataDir: string;
  sites: SiteEntry[];
}

export const PANEL_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '..');

export function loadConfig(path = process.env.WF_PANEL_CONFIG ?? resolve(PANEL_DIR, 'sites.local.json')): PanelConfig {
  if (!existsSync(path)) {
    throw new Error(`No config at ${path}. Copy sites.example.json to sites.local.json and fill it in.`);
  }
  const raw = JSON.parse(readFileSync(path, 'utf8'));
  const base = dirname(path);
  return {
    port: raw.port ?? 4800,
    notify: raw.notify ?? true,
    quotaWarnAt: raw.quotaWarnAt ?? 0.7,
    sslWarnDays: raw.sslWarnDays ?? 21,
    checkExternalLinks: raw.checkExternalLinks ?? false,
    maxCrawlPages: raw.maxCrawlPages ?? 200,
    dataDir: resolve(base, raw.dataDir ?? 'data'),
    sites: (raw.sites ?? []).map((s: SiteEntry) => ({
      ...s,
      serviceAccount: s.serviceAccount ? resolve(base, s.serviceAccount) : undefined,
    })),
  };
}
