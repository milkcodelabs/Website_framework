/** Local snapshot store (SQLite via node:sqlite, no native build needed on Windows). */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { SiteSnapshot } from './collect.js';

export class Store {
  private db: DatabaseSync;
  constructor(dataDir: string) {
    mkdirSync(dataDir, { recursive: true });
    this.db = new DatabaseSync(join(dataDir, 'overview.sqlite'));
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS snapshots (id INTEGER PRIMARY KEY, site_id TEXT NOT NULL, taken_at TEXT NOT NULL, json TEXT NOT NULL);
      CREATE INDEX IF NOT EXISTS snapshots_site ON snapshots(site_id, taken_at);
      CREATE TABLE IF NOT EXISTS runs (id INTEGER PRIMARY KEY, at TEXT NOT NULL, ok INTEGER NOT NULL, summary TEXT);
    `);
  }
  save(s: SiteSnapshot) {
    this.db.prepare('INSERT INTO snapshots (site_id, taken_at, json) VALUES (?, ?, ?)').run(s.siteId, s.takenAt, JSON.stringify(s));
  }
  recordRun(ok: boolean, summary: string, at = new Date().toISOString()) {
    this.db.prepare('INSERT INTO runs (at, ok, summary) VALUES (?, ?, ?)').run(at, ok ? 1 : 0, summary);
  }
  lastRun(): { at: string; ok: boolean; summary: string } | null {
    const r = this.db.prepare('SELECT at, ok, summary FROM runs ORDER BY id DESC LIMIT 1').get() as
      | { at: string; ok: number; summary: string }
      | undefined;
    return r ? { at: r.at, ok: !!r.ok, summary: r.summary } : null;
  }
  latest(siteId: string): SiteSnapshot | null {
    const r = this.db.prepare('SELECT json FROM snapshots WHERE site_id = ? ORDER BY id DESC LIMIT 1').get(siteId) as { json: string } | undefined;
    return r ? (JSON.parse(r.json) as SiteSnapshot) : null;
  }
  history(siteId: string, limit = 90): SiteSnapshot[] {
    const rows = this.db.prepare('SELECT json FROM snapshots WHERE site_id = ? ORDER BY id DESC LIMIT ?').all(siteId, limit) as { json: string }[];
    return rows.map((r) => JSON.parse(r.json) as SiteSnapshot).reverse();
  }
  close() {
    this.db.close();
  }
}
