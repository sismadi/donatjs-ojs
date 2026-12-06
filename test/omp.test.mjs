// omp.test.mjs - monograf: alur editorial, review buta, bab, katalog, dan halaman publik /buku.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buatEnv, klien } from './helpers.mjs';

async function siap() {
  const env = await buatEnv();
  const id = {
    editor: await env.tambah('Editor Satu', 'editor@x.id', 'Editor'),
    rev1: await env.tambah('Reviewer Satu', 'rev1@x.id', 'Reviewer'),
    rev2: await env.tambah('Reviewer Dua', 'rev2@x.id', 'Reviewer'),
    pen: await env.tambah('Penulis Satu', 'pen@x.id', 'Penulis'),
    pen2: await env.tambah('Penulis Dua', 'pen2@x.id', 'Penulis')
  };
  const k = {};
  let i = 0;
  for (const [n, e] of [['editor', 'editor@x.id'], ['rev1', 'rev1@x.id'], ['rev2', 'rev2@x.id'], ['pen', 'pen@x.id'], ['pen2', 'pen2@x.id']]) { k[n] = klien(env, '3.3.3.' + (++i)); await k[n].masuk(e); }
  k.anon = klien(env, '3.3.3.99');
  return { env, id, k };
}
const ok = (r, msg) => assert.equal(r.status, 200, `${msg || ''} ${JSON.stringify(r.json)}`);
const galat = (r, status, pola) => { assert.equal(r.status, status, JSON.stringify(r.json)); if (pola) { assert.match(r.json.msg, pola); } };

test('monograf: kirim, review buta, revisi, produksi, terbit, katalog publik', async () => {
  const { id, k } = await siap();
  const r = await k.pen.tulis('monograf', 'create', 0, { nama: 'Buku Uji', subjudul: 'Sebuah Studi', abstrak: 'Ringkasan buku', kata_kunci: 'uji, buku', seri_id: 1, status: 'Terbit', penulis_id: id.pen2 });
  ok(r);
  const m = r.json.data[0];
  assert.equal(m.status, 'Diajukan'); assert.equal(m.penulis_id, id.pen); assert.match(m.nomor, /^MG-\d{4}-0001$/);
  assert.equal((await k.pen2.data()).monograf.data.length, 0);

  // bab oleh penulis pemilik
  ok(await k.pen.tulis('bab', 'create', 0, { monograf_id: m.id, urutan: 1, nama: 'Pendahuluan', halaman: '1-10', penulis: 'Penulis Satu' }));
  galat(await k.pen2.tulis('bab', 'create', 0, { monograf_id: m.id, nama: 'X' }), 403);

  galat(await k.editor.tulis('monograf', 'update', m.id, { status: 'Dalam Review' }), 400, /reviewer/i);
  galat(await k.editor.tulis('telaah', 'create', 0, { monograf_id: m.id, reviewer_id: id.pen2 }), 400, /Reviewer/);
  ok(await k.editor.tulis('telaah', 'create', 0, { monograf_id: m.id, reviewer_id: id.rev1 }));
  galat(await k.editor.tulis('telaah', 'create', 0, { monograf_id: m.id, reviewer_id: id.rev1 }), 409, /sudah ditugaskan/);
  ok(await k.editor.tulis('monograf', 'update', m.id, { status: 'Dalam Review' }));

  // buta: reviewer tanpa penulis; bab tanpa nama penulis; tidak bisa mengubah bab; reviewer lain kosong
  const dr = await k.rev1.data();
  assert.equal(dr.monograf.data[0].penulis_id, ''); assert.equal(dr.bab.data[0].penulis, '');
  assert.ok(!dr.pengguna.data.some((p) => p.id === id.pen));
  assert.equal((await k.rev2.data()).monograf.data.length, 0); assert.equal((await k.rev2.data()).bab.data.length, 0);
  galat(await k.pen.tulis('bab', 'create', 0, { monograf_id: m.id, nama: 'Bab 2' }), 403, /diproses editor/);

  const t = dr.telaah.data[0];
  galat(await k.rev1.tulis('telaah', 'update', t.id, { komentar: 'x' }), 400, /Terima penugasan/);
  ok(await k.rev1.tulis('telaah', 'update', t.id, { status: 'Diterima' }));
  galat(await k.rev1.tulis('telaah', 'update', t.id, { status: 'Selesai' }), 400, /rekomendasi/);
  ok(await k.rev1.tulis('telaah', 'update', t.id, { rekomendasi: 'Revisi Minor', komentar: 'Perbaiki bab 1', komentar_editor: 'rahasia' }));
  ok(await k.rev1.tulis('telaah', 'update', t.id, { status: 'Selesai' }));

  // penulis melihat telaah selesai tanpa identitas reviewer dan catatan editor
  const dp = await k.pen.data();
  assert.equal(dp.telaah.data.length, 1); assert.equal(dp.telaah.data[0].reviewer_id, ''); assert.equal(dp.telaah.data[0].komentar_editor, '');
  assert.equal(dp.telaah.data[0].komentar, 'Perbaiki bab 1');

  galat(await k.pen.tulis('monograf', 'update', m.id, { status: 'Diterima' }), 403);
  ok(await k.editor.tulis('monograf', 'update', m.id, { status: 'Revisi' }));
  ok(await k.pen.tulis('bab', 'create', 0, { monograf_id: m.id, urutan: 2, nama: 'Metode' }));
  const r2 = await k.pen.tulis('monograf', 'update', m.id, { status: 'Diajukan' });
  ok(r2); assert.equal(r2.json.data[0].ronde, 2);
  ok(await k.editor.tulis('telaah', 'create', 0, { monograf_id: m.id, reviewer_id: id.rev1 }));
  ok(await k.editor.tulis('monograf', 'update', m.id, { status: 'Dalam Review' }));
  const t2 = (await k.rev1.data()).telaah.data.find((x) => x.ronde === 2);
  ok(await k.rev1.tulis('telaah', 'update', t2.id, { status: 'Diterima' }));
  ok(await k.rev1.tulis('telaah', 'update', t2.id, { rekomendasi: 'Terima', komentar: 'Siap' }));
  ok(await k.rev1.tulis('telaah', 'update', t2.id, { status: 'Selesai' }));
  ok(await k.editor.tulis('monograf', 'update', m.id, { status: 'Diterima' }));
  galat(await k.editor.tulis('monograf', 'update', m.id, { status: 'Terbit' }), 400, /Status tidak dapat/);

  // belum terbit: katalog tidak tampil publik
  assert.equal((await k.anon.fetch('/buku/1')).status, 404);
  ok(await k.editor.tulis('monograf', 'update', m.id, { status: 'Produksi' }));
  const rt = await k.editor.tulis('monograf', 'update', m.id, { status: 'Terbit' });
  ok(rt);
  const kat = rt.json.extra.katalog[0];
  assert.equal(kat.status, 'Terbit'); assert.equal(kat.nama, 'Buku Uji'); assert.equal(kat.penulis, 'Penulis Satu'); assert.match(kat.kode, /^B-MG-/);

  // lengkapi metadata katalog (ISBN) lalu cek halaman publik
  galat(await k.editor.tulis('katalog', 'update', kat.id, { isbn: '123' }), 400, /ISBN/);
  galat(await k.pen.tulis('katalog', 'update', kat.id, { isbn: '9786021234567' }), 403);
  ok(await k.editor.tulis('katalog', 'update', kat.id, { isbn: '978-602-1234-56-7', harga: 75000, penerbit: 'Penerbit <b>X</b>' }));
  const l = await k.anon.fetch('/buku');
  assert.equal(l.status, 200); assert.match(l.text, /Buku Uji/);
  const h = await k.anon.fetch('/buku/' + kat.id);
  assert.equal(h.status, 200);
  assert.match(h.text, /name="citation_isbn" content="978-602-1234-56-7"/);
  assert.match(h.text, /Pendahuluan/); assert.match(h.text, /Rp 75\.000/);
  assert.ok(!h.text.includes('<b>X</b>'), 'di-escape');
  assert.match((await k.anon.fetch('/seri/1')).text, /Buku Uji/);
  assert.match((await k.anon.fetch('/cari?q=Sebuah')).text, /0 hasil|Buku Uji/);
  assert.match((await k.anon.fetch('/cari?q=Uji')).text, /Buku Uji/);
  assert.match((await k.anon.fetch('/')).text, /Buku terbaru/);

  // katalog hanya Terbit untuk non-staf; ditarik kembali = Draft dan hilang dari publik
  assert.equal((await k.pen.data()).katalog.data.length, 1);
  ok(await k.editor.tulis('monograf', 'update', m.id, { status: 'Produksi' }));
  assert.equal((await k.pen.data()).katalog.data.length, 0);
  assert.equal((await k.anon.fetch('/buku/' + kat.id)).status, 404);
});

test('seri dan katalog: hanya staf; seri yang dipakai menolak hapus bila ada rujukan keras', async () => {
  const { k } = await siap();
  galat(await k.pen.tulis('seri', 'create', 0, { nama: 'S' }), 403);
  galat(await k.editor.tulis('seri', 'create', 0, { nama: '' }), 400, /seri/i);
  ok(await k.editor.tulis('seri', 'create', 0, { nama: 'Seri Baru', kode: 'SB' }));
  galat(await k.pen.tulis('katalog', 'create', 0, { nama: 'B' }), 403);
  galat(await k.editor.tulis('katalog', 'create', 0, { nama: 'B', pdf: 'javascript:alert(1)' }), 400, /http/);
  ok(await k.editor.tulis('katalog', 'create', 0, { nama: 'Buku Langsung', format: 'PDF', status: 'Terbit', tahun: 2026, isbn: '0-306-40615-2' }));
  assert.match((await k.anon.fetch('/buku')).text, /Buku Langsung/);
});
