// d1-node.mjs - D1 tiruan di atas node:sqlite, hanya untuk pengembangan lokal dan test (Cloudflare memakai D1 asli).
// Mengikuti bentuk API D1 yang dipakai Worker: prepare().bind().all()/first()/run() dan batch() (satu transaksi).
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';

const akar = join(dirname(fileURLToPath(import.meta.url)), '..');

class Stmt {
  constructor(db, sql) { this.db = db; this.sql = sql; this.p = []; }
  bind(...p) { const s = new Stmt(this.db, this.sql); s.p = p.map((x) => (x === undefined ? null : x)); return s; }
  _st() { return this.db.prepare(this.sql); }
  async all() { return { results: this._st().all(...this.p), success: true, meta: {} }; }
  async first() { return this._st().get(...this.p) ?? null; }
  async run() { const r = this._st().run(...this.p); return { success: true, meta: { last_row_id: Number(r.lastInsertRowid), changes: r.changes } }; }
  _sync() { const r = this._st().run(...this.p); return { success: true, meta: { last_row_id: Number(r.lastInsertRowid), changes: r.changes } }; }
  _syncAll() { return { results: this._st().all(...this.p), success: true, meta: {} }; }
}

export function buatDB(berkas = ':memory:', { migrasi = true } = {}) {
  const db = new DatabaseSync(berkas);
  db.exec('PRAGMA foreign_keys = ON');
  if (migrasi) {
    const dir = join(akar, 'migrations');
    for (const f of readdirSync(dir).filter((x) => x.endsWith('.sql')).sort()) {
      const ada = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='naskah'").get();
      if (f.startsWith('0001') && ada) { continue; }
      if (f.startsWith('0002') && ada && db.prepare('SELECT COUNT(*) n FROM jurnal').get().n) { continue; }
      if (f.startsWith('0003') && db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='monograf'").get()) { continue; }
      if (f.startsWith('0004') && db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='halaman'").get()) { continue; }
      db.exec(readFileSync(join(dir, f), 'utf8'));
    }
  }
  return {
    raw: db,
    prepare: (sql) => new Stmt(db, sql),
    async batch(stmts) {
      db.exec('BEGIN');
      try { const out = stmts.map((s) => (/^\s*select/i.test(s.sql) ? s._syncAll() : s._sync())); db.exec('COMMIT'); return out; }
      catch (e) { db.exec('ROLLBACK'); throw e; }
    }
  };
}
