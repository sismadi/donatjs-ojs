// konten.test.mjs - pengumuman, halaman statis (menu Tentang Kami), dan pengindeks: tampil publik, hak akses, validasi.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buatEnv, klien } from './helpers.mjs';

async function siap() {
  const env = await buatEnv();
  await env.tambah('Editor Satu', 'editor@x.id', 'Editor');
  await env.tambah('Penulis Satu', 'pen@x.id', 'Penulis');
  const editor = klien(env, '3.3.3.1'); await editor.masuk('editor@x.id');
  const pen = klien(env, '3.3.3.2'); await pen.masuk('pen@x.id');
  return { env, editor, pen, anon: klien(env, '3.3.3.3') };
}
const ok = (r) => assert.equal(r.status, 200, JSON.stringify(r.json));

test('halaman bawaan dari migrasi tampil di menu Tentang Kami dan sidebar penulis', async () => {
  const { anon } = await siap();
  const home = (await anon.fetch('/')).text;
  assert.match(home, /href="\/tentang\/tentang-jurnal"/); assert.match(home, /Masthead Editorial/); assert.match(home, /Mitra Bestari/);
  assert.match(home, /Penyerahan Naskah<\/h2><ul>.*Panduan Penulis/s);
  const h = await anon.fetch('/tentang/privasi');
  assert.equal(h.status, 200); assert.match(h.text, /Pernyataan Privasi/);
  assert.equal((await anon.fetch('/tentang/tidak-ada')).status, 404);
  assert.equal((await anon.fetch('/tentang/..%2Fapp')).status, 404);
});

test('pengumuman: draft tersembunyi, terbit tampil di beranda dan halamannya, isi di-escape', async () => {
  const { editor, anon } = await siap();
  ok(await editor.tulis('pengumuman', 'create', 0, { nama: 'Draf <b>rahasia</b>', isi: 'belum', status: 'Draft' }));
  ok(await editor.tulis('pengumuman', 'create', 0, { nama: 'Call for Papers <script>x</script>', isi: 'Kirim naskah & tunggu', tgl: '2026-12-01', status: 'Terbit' }));
  const baris = (await editor.data()).pengumuman.data;
  const terbit = baris.find((x) => x.status === 'Terbit'), draf = baris.find((x) => x.status === 'Draft');
  assert.equal(draf.tgl.length, 10, 'tanggal bawaan diisi server');
  const home = (await anon.fetch('/')).text;
  assert.ok(home.includes('Call for Papers &lt;script&gt;'), 'judul di-escape'); assert.ok(!home.includes('<script>x'));
  assert.ok(!home.includes('rahasia'));
  assert.equal((await anon.fetch(`/pengumuman/${draf.id}`)).status, 404);
  const d = await anon.fetch(`/pengumuman/${terbit.id}`);
  assert.equal(d.status, 200); assert.match(d.text, /Kirim naskah &amp; tunggu/);
  assert.match((await anon.fetch('/pengumuman')).text, /Call for Papers/);
  assert.equal((await anon.fetch('/pengumuman/99999')).status, 404);
});

test('halaman: slug divalidasi dan unik; draft tidak tampil; hanya staf menulis', async () => {
  const { editor, pen, anon } = await siap();
  const r = await editor.tulis('halaman', 'create', 0, { slug: 'Slug Salah', nama: 'X', status: 'Terbit' });
  assert.equal(r.status, 400); assert.match(r.json.msg, /Slug/);
  assert.equal((await editor.tulis('halaman', 'create', 0, { slug: 'privasi', nama: 'Ganda' })).status, 400, 'slug unik');
  ok(await editor.tulis('halaman', 'create', 0, { slug: 'etika', nama: 'Etika Publikasi', grup: 'Tentang', urutan: 9, isi: 'Etika & kode etik', status: 'Draft' }));
  assert.equal((await anon.fetch('/tentang/etika')).status, 404, 'draft tidak tampil');
  const row = (await editor.data()).halaman.data.find((x) => x.slug === 'etika');
  ok(await editor.tulis('halaman', 'update', row.id, { ...row, status: 'Terbit' }));
  const h = await anon.fetch('/tentang/etika'); assert.equal(h.status, 200); assert.match(h.text, /Etika &amp; kode etik/);
  assert.equal((await pen.tulis('halaman', 'create', 0, { slug: 'x', nama: 'X' })).status, 403);
  assert.equal((await anon.fetch('/api/data')).status, 401);
  assert.ok((await pen.data()).halaman.data.every((x) => x.status === 'Terbit'), 'non-staf hanya melihat yang terbit');
});

test('pengindeks: hanya tautan http(s), tampil sebagai lencana, nonaktif disembunyikan', async () => {
  const { editor, anon } = await siap();
  assert.equal((await editor.tulis('pengindeks', 'create', 0, { nama: 'Jahat', tautan: 'javascript:alert(1)' })).status, 400);
  ok(await editor.tulis('pengindeks', 'create', 0, { nama: 'Crossref', tautan: 'https://www.crossref.org/', urutan: 1 }));
  ok(await editor.tulis('pengindeks', 'create', 0, { nama: 'Lama', tautan: 'https://lama.example/', status: 'Nonaktif' }));
  const home = (await anon.fetch('/')).text;
  assert.match(home, /Diindeks oleh/); assert.match(home, /href="https:\/\/www\.crossref\.org\/" rel="noopener"/);
  assert.ok(!home.includes('Lama'));
});
