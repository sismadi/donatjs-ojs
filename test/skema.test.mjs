// skema.test.mjs - kolom migrasi D1 harus sama dengan src/schema.js, dan ojs.data.js harus hasil terkini dari generator.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buatDB } from '../scripts/d1-node.mjs';
import { TABEL, SPEC, VERSI } from '../src/schema.js';

test('kolom tabel di D1 sama dengan schema.js', () => {
  const db = buatDB().raw;
  for (const [tb, kol] of Object.entries(TABEL)) {
    const di = db.prepare(`PRAGMA table_info(${tb})`).all().map((c) => c.name).sort();
    assert.deepEqual(di, kol.map((c) => c.id).sort(), `kolom ${tb}`);
  }
});

test('tipe ref menunjuk tabel yang ada', () => {
  for (const kol of Object.values(TABEL)) { for (const c of kol) { if (c.tipe === 'ref') { assert.ok(TABEL[c.arr], c.arr); } } }
});

test('ojs.data.js sesuai generator', () => {
  const s = readFileSync(new URL('../public/app/ojs.data.js', import.meta.url), 'utf8');
  assert.ok(s.includes(`datasetVersi = "${VERSI}"`));
  for (const [k, v] of Object.entries(SPEC)) { assert.ok(s.includes(`${k}: _T(${JSON.stringify(v)}, [])`), k); }
});
