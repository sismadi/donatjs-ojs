// auth.test.mjs - masuk, daftar, sesi, pembatas percobaan, CSRF, dan pengaturan.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buatEnv, klien } from './helpers.mjs';
import { buatToken } from '../src/auth.js';

test('daftar sebagai Penulis lalu masuk; data tanpa sesi ditolak; cookie HttpOnly', async () => {
  const env = await buatEnv();
  const k = klien(env);
  assert.equal((await k.fetch('/api/data')).status, 401);
  let r = await k.fetch('/api/auth/daftar', { method: 'POST', body: { nama: 'Budi', email: 'Budi@X.id', password: 'abc12345' } });
  assert.equal(r.status, 200);
  assert.equal((await k.fetch('/api/auth/daftar', { method: 'POST', body: { nama: 'Budi', email: 'budi@x.id', password: 'abc12345' } })).status, 409);
  assert.equal((await k.fetch('/api/auth/daftar', { method: 'POST', body: { nama: 'B', email: 'bukan', password: 'abc12345' } })).status, 400);
  assert.equal((await k.fetch('/api/auth/daftar', { method: 'POST', body: { nama: 'Budi', email: 'c@x.id', password: 'pendek1' } })).status, 400);
  assert.equal((await k.fetch('/api/auth/daftar', { method: 'POST', body: { nama: 'Budi', email: 'c@x.id', password: 'hurufsajaa' } })).status, 400);
  r = await k.fetch('/api/auth/masuk', { method: 'POST', body: { email: 'budi@x.id', password: 'abc12345' } });
  assert.equal(r.status, 200); assert.equal(r.json.user.peran, 'Penulis');
  const sc = r.headers.get('set-cookie');
  assert.match(sc, /HttpOnly/); assert.match(sc, /Secure/); assert.match(sc, /SameSite=Strict/);
  assert.equal((await k.fetch('/api/data')).status, 200);
  assert.ok(!JSON.stringify(await k.data()).includes('pbkdf2'), 'hash tidak pernah dikirim');
  await k.fetch('/api/auth/keluar', { method: 'POST', body: {} });
  assert.equal((await k.fetch('/api/data')).status, 401);
});

test('pendaftaran dapat ditutup lewat PENDAFTARAN=tutup', async () => {
  const env = await buatEnv(); env.PENDAFTARAN = 'tutup';
  const r = await klien(env).fetch('/api/auth/daftar', { method: 'POST', body: { nama: 'Budi', email: 'b@x.id', password: 'abc12345' } });
  assert.equal(r.status, 403);
});

test('password salah dikunci setelah 5 kali; pesan sama untuk email tak dikenal', async () => {
  const env = await buatEnv(); await env.tambah('A', 'a@x.id', 'Penulis');
  const k = klien(env);
  const salah = (e) => k.fetch('/api/auth/masuk', { method: 'POST', body: { email: e, password: 'salahsalah1' } });
  const x = await salah('tidakada@x.id'); const y = await salah('a@x.id');
  assert.equal(x.status, 401); assert.equal(x.json.msg, y.json.msg);
  for (let i = 0; i < 3; i++) { await salah('a@x.id'); }
  assert.equal((await salah('a@x.id')).status, 401); // percobaan ke-5 memicu kunci
  const kunci = await salah('a@x.id'); assert.equal(kunci.status, 429);
  assert.equal((await k.fetch('/api/auth/masuk', { method: 'POST', body: { email: 'a@x.id', password: 'Rahasia123' } })).status, 429, 'password benar pun ditolak saat dikunci');
  assert.equal((await klien(env, '8.8.8.8').fetch('/api/auth/masuk', { method: 'POST', body: { email: 'a@x.id', password: 'Rahasia123' } })).status, 200, 'IP lain tidak terkunci');
});

test('akun nonaktif dan token palsu/kedaluwarsa ditolak', async () => {
  const env = await buatEnv(); const id = await env.tambah('A', 'a@x.id', 'Penulis');
  const k = klien(env); await k.masuk('a@x.id');
  await env.DB.prepare("UPDATE pengguna SET status = 'Nonaktif' WHERE id = ?").bind(id).run();
  assert.equal((await k.fetch('/api/data')).status, 401);
  assert.equal((await klien(env).fetch('/api/auth/masuk', { method: 'POST', body: { email: 'a@x.id', password: 'Rahasia123' } })).status, 401);
  await env.DB.prepare("UPDATE pengguna SET status = 'Aktif' WHERE id = ?").bind(id).run();
  const palsu = await buatToken('rahasia-lain-rahasia-lain-12', id);
  const worker = (await import('../src/index.js')).default;
  const r = await worker.fetch(new Request('http://localhost/api/data', { headers: { cookie: `ojs_sesi=${palsu}` } }), env);
  assert.equal(r.status, 401);
});

test('CSRF: asal lain dan bukan JSON ditolak', async () => {
  const env = await buatEnv(); await env.tambah('A', 'a@x.id', 'Penulis');
  const k = klien(env); await k.masuk('a@x.id');
  assert.equal((await k.fetch('/api/data', { method: 'POST', body: { t: 'naskah', mod: 'create', data: { nama: 'x' } }, headers: { origin: 'https://jahat.example' } })).status, 403);
  assert.equal((await k.fetch('/api/data', { method: 'POST', body: { t: 'naskah', mod: 'create', data: { nama: 'x' } }, headers: { origin: 'http://localhost' } })).status, 200);
  const r = await k.fetch('/api/data', { method: 'POST', headers: { 'content-type': 'text/plain' } });
  assert.equal(r.status, 415);
});

test('ganti password', async () => {
  const env = await buatEnv(); await env.tambah('A', 'a@x.id', 'Penulis');
  const k = klien(env); await k.masuk('a@x.id');
  assert.equal((await k.fetch('/api/auth/ganti', { method: 'POST', body: { lama: 'salah', baru: 'Baru12345' } })).status, 403);
  assert.equal((await k.fetch('/api/auth/ganti', { method: 'POST', body: { lama: 'Rahasia123', baru: 'lemah' } })).status, 400);
  assert.equal((await k.fetch('/api/auth/ganti', { method: 'POST', body: { lama: 'Rahasia123', baru: 'Baru12345' } })).status, 200);
  await klien(env).masuk('a@x.id', 'Baru12345');
});
