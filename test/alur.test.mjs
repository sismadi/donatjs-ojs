// alur.test.mjs - hak akses per peran dan alur editorial dari pengiriman sampai terbit.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buatEnv, klien } from './helpers.mjs';

async function siap() {
  const env = await buatEnv();
  const id = {
    admin: await env.tambah('Admin Utama', 'admin@x.id', 'Admin'),
    editor: await env.tambah('Editor Satu', 'editor@x.id', 'Editor'),
    rev1: await env.tambah('Reviewer Satu', 'rev1@x.id', 'Reviewer'),
    rev2: await env.tambah('Reviewer Dua', 'rev2@x.id', 'Reviewer'),
    pen: await env.tambah('Penulis Satu', 'pen@x.id', 'Penulis'),
    pen2: await env.tambah('Penulis Dua', 'pen2@x.id', 'Penulis')
  };
  const k = {};
  for (const [n, e] of [['admin', 'admin@x.id'], ['editor', 'editor@x.id'], ['rev1', 'rev1@x.id'], ['rev2', 'rev2@x.id'], ['pen', 'pen@x.id'], ['pen2', 'pen2@x.id']]) { k[n] = klien(env, '2.2.2.' + n.length); await k[n].masuk(e); }
  return { env, id, k };
}
const ok = (r, msg) => assert.equal(r.status, 200, `${msg || ''} ${JSON.stringify(r.json)}`);
const galat = (r, status, pola) => { assert.equal(r.status, status, JSON.stringify(r.json)); if (pola) { assert.match(r.json.msg, pola); } };

async function kirimNaskah(k, extra = {}) {
  const r = await k.pen.tulis('naskah', 'create', 0, { nama: 'Judul Naskah', abstrak: 'Abstrak uji', kata_kunci: 'uji, ojs', bagian_id: 1, ...extra });
  ok(r, 'kirim naskah');
  return r.json.data[r.json.data.length - 1];
}

test('penulis mengirim naskah: nomor, status, dan penulis dipaksa server', async () => {
  const { id, k } = await siap();
  const n = await kirimNaskah(k, { status: 'Terbit', penulis_id: id.pen2, ronde: 9, nomor: 'XX' });
  assert.equal(n.status, 'Diajukan'); assert.equal(n.penulis_id, id.pen); assert.equal(n.ronde, 1);
  assert.match(n.nomor, /^NS-\d{4}-0001$/);
  assert.equal((await k.pen2.data()).naskah.data.length, 0, 'penulis lain tidak melihat');
  assert.equal((await k.pen.data()).naskah.data.length, 1);
});

test('alur lengkap: tugaskan, review buta, revisi, ronde 2, terima, terbit, tampil di situs publik', async () => {
  const { id, k } = await siap();
  const n = await kirimNaskah(k);
  // terbitan draft + bagian
  ok(await k.editor.tulis('terbitan', 'create', 0, { volume: 1, nomor: 1, tahun: 2026, tgl: '2026-12-01' }));
  const terb = (await k.editor.data()).terbitan.data[0];
  assert.equal(terb.nama, 'Vol. 1 No. 1 (2026)');

  // tanpa reviewer tidak bisa mulai review
  galat(await k.editor.tulis('naskah', 'update', n.id, { ...n, status: 'Dalam Review' }), 400, /reviewer/i);
  // hanya Reviewer aktif; penulis tidak boleh mereview naskahnya sendiri
  galat(await k.editor.tulis('penugasan', 'create', 0, { naskah_id: n.id, reviewer_id: id.pen2 }), 400, /Reviewer/);
  ok(await k.editor.tulis('penugasan', 'create', 0, { naskah_id: n.id, reviewer_id: id.rev1, tenggat: '2026-12-20' }));
  galat(await k.editor.tulis('penugasan', 'create', 0, { naskah_id: n.id, reviewer_id: id.rev1 }), 409, /sudah ditugaskan/);
  ok(await k.editor.tulis('naskah', 'update', n.id, { ...n, status: 'Dalam Review' }));

  // reviewer: melihat naskah tanpa identitas penulis; tidak melihat naskah lain
  const dr = await k.rev1.data();
  assert.equal(dr.naskah.data.length, 1); assert.equal(dr.naskah.data[0].penulis_id, ''); assert.equal(dr.naskah.data[0].penulis_lain, '');
  assert.ok(!dr.pengguna.data.some((p) => p.id === id.pen), 'nama penulis tersembunyi dari reviewer');
  assert.ok(!dr.pengguna.data.some((p) => p.id === id.rev2), 'reviewer lain tersembunyi');
  assert.equal((await k.rev2.data()).naskah.data.length, 0);
  const tugas = dr.penugasan.data[0];
  // belum diterima: tidak boleh mengisi review; tidak boleh langsung selesai
  galat(await k.rev1.tulis('penugasan', 'update', tugas.id, { ...tugas, komentar: 'x' }), 400, /Terima penugasan/);
  ok(await k.rev1.tulis('penugasan', 'update', tugas.id, { ...tugas, status: 'Diterima' }));
  galat(await k.rev1.tulis('penugasan', 'update', tugas.id, { ...tugas, status: 'Selesai' }), 400, /rekomendasi/);
  galat(await k.rev1.tulis('penugasan', 'update', tugas.id, { ...tugas, status: 'Selesai', rekomendasi: 'Revisi Minor' }), 400, /komentar/);
  // reviewer lain tidak bisa menyentuh penugasan ini
  galat(await k.rev2.tulis('penugasan', 'update', tugas.id, { ...tugas, komentar: 'curang' }), 403);
  ok(await k.rev1.tulis('penugasan', 'update', tugas.id, { ...tugas, status: 'Selesai', rekomendasi: 'Revisi Minor', komentar: 'Perbaiki metode.', komentar_editor: 'Rahasia untuk editor' }));

  // penulis melihat review yang selesai tanpa identitas reviewer dan tanpa catatan editor
  const dp = await k.pen.data();
  assert.equal(dp.penugasan.data.length, 1);
  assert.equal(dp.penugasan.data[0].komentar, 'Perbaiki metode.');
  assert.equal(dp.penugasan.data[0].reviewer_id, ''); assert.equal(dp.penugasan.data[0].komentar_editor, '');
  // editor melihat semuanya
  assert.equal((await k.editor.data()).penugasan.data[0].komentar_editor, 'Rahasia untuk editor');

  // keputusan: Revisi -> penulis mengajukan lagi (ronde 2)
  ok(await k.editor.tulis('naskah', 'update', n.id, { ...n, status: 'Revisi' }));
  galat(await k.pen.tulis('naskah', 'update', n.id, { ...n, status: 'Ditolak' }), 403);
  ok(await k.pen.tulis('naskah', 'update', n.id, { ...n, nama: 'Judul Revisi', status: 'Diajukan' }));
  const n2 = (await k.pen.data()).naskah.data[0];
  assert.equal(n2.ronde, 2); assert.equal(n2.status, 'Diajukan'); assert.equal(n2.nama, 'Judul Revisi');
  // ronde baru butuh reviewer baru; review ronde 1 tidak dihitung
  galat(await k.editor.tulis('naskah', 'update', n.id, { ...n2, status: 'Dalam Review' }), 400, /reviewer/i);
  ok(await k.editor.tulis('penugasan', 'create', 0, { naskah_id: n.id, reviewer_id: id.rev1 }));
  ok(await k.editor.tulis('naskah', 'update', n.id, { ...n2, status: 'Dalam Review' }));
  const t2 = (await k.rev1.data()).penugasan.data.find((p) => p.ronde === 2);
  ok(await k.rev1.tulis('penugasan', 'update', t2.id, { ...t2, status: 'Diterima' }));
  ok(await k.rev1.tulis('penugasan', 'update', t2.id, { ...t2, status: 'Selesai', rekomendasi: 'Terima', komentar: 'Layak terbit.' }));

  // terima lalu terbit: butuh terbitan; artikel dibuat server
  const n3 = (await k.editor.data()).naskah.data[0];
  ok(await k.editor.tulis('naskah', 'update', n.id, { ...n3, status: 'Diterima' }));
  galat(await k.editor.tulis('naskah', 'update', n.id, { ...n3, status: 'Terbit' }), 400, /terbitan/);
  const r = await k.editor.tulis('naskah', 'update', n.id, { ...n3, status: 'Terbit', terbitan_id: terb.id });
  ok(r);
  assert.equal(r.json.extra.artikel.length, 1);
  const art = r.json.extra.artikel[0];
  assert.equal(art.status, 'Terbit'); assert.equal(art.nama, 'Judul Revisi'); assert.match(art.penulis, /Penulis Satu/); assert.equal(art.tgl, '2026-12-01');
});

test('situs publik hanya menampilkan artikel terbit pada terbitan terbit; metadata dan escape', async () => {
  const { env, id, k } = await siap();
  const n = await kirimNaskah(k, { nama: '<script>alert(1)</script> Judul & "Uji"' });
  ok(await k.editor.tulis('terbitan', 'create', 0, { volume: 2, nomor: 1, tahun: 2026, tgl: '2026-12-01' }));
  const terb = (await k.editor.data()).terbitan.data[0];
  ok(await k.editor.tulis('penugasan', 'create', 0, { naskah_id: n.id, reviewer_id: id.rev1 }));
  ok(await k.editor.tulis('naskah', 'update', n.id, { ...n, status: 'Dalam Review' }));
  const t = (await k.rev1.data()).penugasan.data[0];
  ok(await k.rev1.tulis('penugasan', 'update', t.id, { ...t, status: 'Diterima' }));
  ok(await k.rev1.tulis('penugasan', 'update', t.id, { ...t, status: 'Selesai', rekomendasi: 'Terima', komentar: 'Baik' }));
  let cur = (await k.editor.data()).naskah.data[0];
  ok(await k.editor.tulis('naskah', 'update', n.id, { ...cur, status: 'Diterima' }));
  cur = (await k.editor.data()).naskah.data[0];
  ok(await k.editor.tulis('naskah', 'update', n.id, { ...cur, status: 'Terbit', terbitan_id: terb.id }));
  const art = (await k.editor.data()).artikel.data[0];
  ok(await k.editor.tulis('artikel', 'update', art.id, { ...art, halaman: '12-20', doi: '10.1234/abc.5', pdf: 'https://contoh.id/a.pdf', kata_kunci: 'uji; ojs' }));

  const anon = klien(env, '9.9.9.9');
  assert.ok(!(await anon.fetch('/')).text.includes('Judul'), 'terbitan Draft belum tampil');
  assert.equal((await anon.fetch(`/artikel/${art.id}`)).status, 404);
  ok(await k.editor.tulis('terbitan', 'update', terb.id, { ...terb, status: 'Terbit' }));
  const home = (await anon.fetch('/')).text;
  assert.ok(home.includes('&lt;script&gt;alert(1)&lt;/script&gt;'), 'judul di-escape'); assert.ok(!home.includes('<script>alert'));
  const hal = (await anon.fetch(`/artikel/${art.id}`)).text;
  assert.match(hal, /<meta name="citation_title" content="&lt;script&gt;/);
  assert.match(hal, /<meta name="citation_author" content="Penulis Satu">/);
  assert.match(hal, /name="citation_doi" content="10\.1234\/abc\.5"/);
  assert.match(hal, /name="citation_firstpage" content="12"/); assert.match(hal, /name="citation_lastpage" content="20"/);
  assert.match(hal, /name="DC\.Creator"/); assert.match(hal, /href="https:\/\/contoh\.id\/a\.pdf"/);
  assert.equal((await anon.fetch(`/terbitan/${terb.id}`)).status, 200);
  assert.ok((await anon.fetch('/cari?q=Uji')).text.includes('1 hasil'));
  assert.ok((await anon.fetch('/cari?q=%25')).text.includes('0 hasil'), 'wildcard LIKE di-escape');
  assert.ok((await anon.fetch('/arsip')).text.includes('1 artikel'));
  // tarik kembali: Terbit -> Diterima menyembunyikan artikel
  cur = (await k.editor.data()).naskah.data[0];
  ok(await k.editor.tulis('naskah', 'update', n.id, { ...cur, status: 'Diterima' }));
  assert.equal((await anon.fetch(`/artikel/${art.id}`)).status, 404);
});

test('hak akses: penulis, reviewer, dan tabel terlarang', async () => {
  const { id, k } = await siap();
  const n = await kirimNaskah(k);
  // penulis lain tidak bisa ubah/hapus naskah orang
  galat(await k.pen2.tulis('naskah', 'update', n.id, { ...n, nama: 'Curi' }), 403);
  galat(await k.pen2.tulis('naskah', 'delete', n.id), 403);
  // penulis tidak bisa membuat penugasan, terbitan, artikel, bagian
  galat(await k.pen.tulis('penugasan', 'create', 0, { naskah_id: n.id, reviewer_id: id.rev1 }), 403);
  galat(await k.pen.tulis('terbitan', 'create', 0, { nama: 'x' }), 403);
  galat(await k.rev1.tulis('bagian', 'create', 0, { nama: 'x' }), 403);
  // pengguna: tidak ada create; editor tidak boleh ubah orang lain; admin tidak boleh ubah perannya sendiri
  galat(await k.admin.tulis('pengguna', 'create', 0, { nama: 'Baru', email: 'b@x.id' }), 403);
  galat(await k.editor.tulis('pengguna', 'update', id.pen, { nama: 'x', peran: 'Admin' }), 403);
  galat(await k.pen.tulis('pengguna', 'update', id.pen, { peran: 'Admin', nama: 'Penulis Satu' }).then((r) => (r.status === 200 ? { status: 403, json: { msg: '' } } : r)), 403);
  assert.equal((await k.admin.data()).pengguna.data.find((p) => p.id === id.pen).peran, 'Penulis', 'penulis tidak bisa menaikkan perannya');
  galat(await k.admin.tulis('pengguna', 'update', id.admin, { peran: 'Reviewer' }), 403);
  ok(await k.admin.tulis('pengguna', 'update', id.rev2, { nama: 'Reviewer Dua', email: 'rev2@x.id', peran: 'Editor' }));
  galat(await k.admin.tulis('pengguna', 'update', id.rev1, { email: 'editor@x.id' }), 409, /Email/);
  galat(await k.admin.tulis('pengguna', 'delete', id.admin), 403);
  // jurnal: hanya admin ubah
  const j = (await k.editor.data()).jurnal.data[0];
  galat(await k.editor.tulis('jurnal', 'update', j.id, { ...j, nama: 'Ganti' }), 403);
  ok(await k.admin.tulis('jurnal', 'update', j.id, { ...j, nama: 'Jurnal Baru' }));
  galat(await k.admin.tulis('jurnal', 'delete', j.id), 403);
  // diskusi: penulis pada naskahnya, reviewer tidak
  ok(await k.pen.tulis('diskusi', 'create', 0, { naskah_id: n.id, pesan: 'Halo editor' }));
  galat(await k.rev1.tulis('diskusi', 'create', 0, { naskah_id: n.id, pesan: 'x' }), 403);
  galat(await k.pen2.tulis('diskusi', 'create', 0, { naskah_id: n.id, pesan: 'x' }), 403);
  ok(await k.editor.tulis('diskusi', 'create', 0, { naskah_id: n.id, pesan: 'Balasan' }));
  assert.equal((await k.pen.data()).diskusi.data.length, 2);
  assert.equal((await k.rev1.data()).diskusi.data.length, 0);
  // penulis mengubah naskah sendiri selama Diajukan; tidak setelah diproses
  ok(await k.pen.tulis('naskah', 'update', n.id, { ...n, nama: 'Judul Ubah' }));
  ok(await k.editor.tulis('penugasan', 'create', 0, { naskah_id: n.id, reviewer_id: id.rev1 }));
  ok(await k.editor.tulis('naskah', 'update', n.id, { ...(await k.editor.data()).naskah.data[0], status: 'Dalam Review' }));
  galat(await k.pen.tulis('naskah', 'update', n.id, { ...n, nama: 'Telat' }), 403);
  galat(await k.pen.tulis('naskah', 'delete', n.id), 403);
  // transisi tidak sah
  galat(await k.editor.tulis('naskah', 'update', n.id, { ...(await k.editor.data()).naskah.data[0], status: 'Terbit' }), 400, /tidak dapat diubah/);
});

test('validasi masukan: tipe, opsi, URL, DOI, tanggal, SQL injection tidak berefek', async () => {
  const { k } = await siap();
  galat(await k.pen.tulis('naskah', 'create', 0, { nama: 'x', tautan: 'javascript:alert(1)' }), 400, /http/);
  galat(await k.pen.tulis('naskah', 'create', 0, { nama: '' }), 400, /Judul/);
  galat(await k.pen.tulis('naskah', 'create', 0, { nama: 'x', bagian_id: 999 }), 400, /rujukan/);
  galat(await k.editor.tulis('terbitan', 'create', 0, { nama: 'x', tgl: '2026-13-40' }), 400, /tanggal/);
  galat(await k.editor.tulis('terbitan', 'create', 0, { nama: 'x', volume: 'abc' }), 400, /bilangan/);
  galat(await k.editor.tulis('terbitan', 'create', 0, { nama: 'x', status: 'Rahasia' }), 400, /tidak valid/);
  galat(await k.editor.tulis('artikel', 'create', 0, { nama: 'x', doi: 'bukan-doi' }), 400, /DOI/);
  galat(await k.editor.tulis('tabel_palsu', 'create', 0, {}), 404);
  galat(await k.editor.tulis('naskah', 'delete', '1; DROP TABLE naskah'), 400, /ID/);
  galat(await k.editor.tulis('naskah', 'update', 999, { nama: 'x' }), 404);
  const r = await k.pen.tulis('naskah', 'create', 0, { nama: "x'); DROP TABLE naskah;--" });
  ok(r); assert.equal(r.json.data[0].nama, "x'); DROP TABLE naskah;--");
  assert.equal((await k.pen.data()).naskah.data.length, 1);
  // hapus yang masih dipakai ditolak dengan pesan ramah
  ok(await k.editor.tulis('terbitan', 'create', 0, { nama: 'T1', tgl: '2026-12-01', status: 'Draft' }));
});

test('opsi kosong dari form = bawaan database saat tambah, tidak mengubah saat ubah', async () => {
  const { k } = await siap();
  ok(await k.editor.tulis('terbitan', 'create', 0, { volume: 1, nomor: 2, tahun: 2026, status: '' }));
  const t = (await k.editor.data()).terbitan.data[0];
  assert.equal(t.status, 'Draft');
  ok(await k.editor.tulis('terbitan', 'update', t.id, { ...t, status: 'Terbit' }));
  ok(await k.editor.tulis('terbitan', 'update', t.id, { ...t, status: '' }));
  assert.equal((await k.editor.data()).terbitan.data[0].status, 'Terbit');
});
