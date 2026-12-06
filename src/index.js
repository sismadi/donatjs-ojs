// index.js - Cloudflare Worker OJS: /api/* (data + auth untuk DonatJS Kit), situs publik, dan berkas aplikasi (assets) di /app/.
// Binding: DB (D1), ASSETS (otomatis dari wrangler.toml). Rahasia: JWT_SECRET (wrangler secret put JWT_SECRET).

import { Galat, json } from './util.js';
import { hashPassword, cekPassword, hashPalsu, aturanPassword, buatToken, bacaToken, cookieSesi, cookieHapus, bacaCookie, periksaBatas, catatBatas, hapusBatas } from './auth.js';
import { bacaSemua, proses } from './data.js';
import { publik } from './publik.js';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const publikUser = (u) => ({ id: u.id, nama: u.nama, email: u.email, peran: u.peran });

async function pengguna(env, request) {
  const id = await bacaToken(env.JWT_SECRET, bacaCookie(request));
  if (!id) { return null; }
  const u = await env.DB.prepare('SELECT id, nama, email, peran, status FROM pengguna WHERE id = ?').bind(id).first();
  return u && u.status === 'Aktif' ? u : null;
}

async function bodyJson(request) {
  const ct = request.headers.get('content-type') || '';
  if (!ct.includes('application/json')) { throw new Galat('Content-Type harus application/json', 415); }
  const teks = await request.text();
  if (teks.length > 200000) { throw new Galat('Permintaan terlalu besar', 413); }
  try { return JSON.parse(teks || '{}'); } catch (e) { throw new Galat('JSON tidak valid'); }
}

// perlindungan CSRF: cookie SameSite=Strict + wajib JSON + Origin (bila ada) harus sama dengan host
function cekAsal(request, url) {
  const o = request.headers.get('origin');
  if (o && o !== url.origin) { throw new Galat('Asal permintaan tidak diizinkan', 403); }
}

async function api(request, env, url) {
  const rute = url.pathname.slice(4); // buang "/api"
  const ip = request.headers.get('cf-connecting-ip') || 'lokal';
  const post = request.method === 'POST';
  if (post) { cekAsal(request, url); }

  if (rute === '/auth/masuk' && post) {
    const b = await bodyJson(request);
    const email = String(b.email || '').trim().toLowerCase(), pw = String(b.password || '');
    const kunci = `masuk|${ip}|${email}`;
    await periksaBatas(env, kunci);
    const u = EMAIL.test(email) ? await env.DB.prepare('SELECT id, nama, email, peran, status FROM pengguna WHERE email = ?').bind(email).first() : null;
    const k = u ? await env.DB.prepare('SELECT hash FROM kredensial WHERE pengguna_id = ?').bind(u.id).first() : null;
    const ok = k ? await cekPassword(pw, k.hash) : await hashPalsu(pw);
    if (!ok || u.status !== 'Aktif') {
      await catatBatas(env, kunci, 5, 300);
      throw new Galat(u && ok ? 'Akun dinonaktifkan. Hubungi admin.' : 'Email atau password salah.', 401);
    }
    await hapusBatas(env, kunci);
    return json({ status: true, user: publikUser(u) }, 200, { 'set-cookie': cookieSesi(await buatToken(env.JWT_SECRET, u.id)) });
  }

  if (rute === '/auth/daftar' && post) {
    if (env.PENDAFTARAN === 'tutup') { throw new Galat('Pendaftaran akun ditutup. Hubungi admin.', 403); }
    const b = await bodyJson(request);
    const nama = String(b.nama || '').trim(), email = String(b.email || '').trim().toLowerCase(), pw = b.password;
    const kunci = `daftar|${ip}`;
    await periksaBatas(env, kunci);
    if (nama.length < 2 || nama.length > 200) { throw new Galat('Nama minimal 2 karakter.'); }
    if (!EMAIL.test(email) || email.length > 200) { throw new Galat('Format email tidak valid.'); }
    aturanPassword(pw);
    await catatBatas(env, kunci, 10, 900);
    const hash = await hashPassword(pw);
    try {
      const r = await env.DB.prepare("INSERT INTO pengguna (nama, email, peran, status) VALUES (?, ?, 'Penulis', 'Aktif')").bind(nama, email).run();
      await env.DB.prepare('INSERT INTO kredensial (pengguna_id, hash) VALUES (?, ?)').bind(r.meta.last_row_id, hash).run();
    } catch (e) {
      if (/UNIQUE/.test(String(e.message))) { throw new Galat('Email sudah terdaftar. Silakan masuk.', 409); }
      throw e;
    }
    return json({ status: true });
  }

  if (rute === '/auth/keluar' && post) { return json({ status: true }, 200, { 'set-cookie': cookieHapus() }); }

  const u = await pengguna(env, request);
  if (!u) { throw new Galat('Sesi tidak valid. Silakan masuk.', 401); }

  if (rute === '/auth/saya' && request.method === 'GET') { return json({ status: true, user: publikUser(u) }); }

  if (rute === '/auth/ganti' && post) {
    const b = await bodyJson(request);
    const k = await env.DB.prepare('SELECT hash FROM kredensial WHERE pengguna_id = ?').bind(u.id).first();
    if (!k || !(await cekPassword(String(b.lama || ''), k.hash))) { throw new Galat('Password lama salah.', 403); }
    aturanPassword(b.baru);
    await env.DB.prepare("UPDATE kredensial SET hash = ?, diubah = datetime('now') WHERE pengguna_id = ?").bind(await hashPassword(b.baru), u.id).run();
    return json({ status: true });
  }

  if (rute === '/data' && request.method === 'GET') {
    return json({ status: true, user: publikUser(u), dataset: await bacaSemua(env, u) });
  }
  if (rute === '/data' && post) { return json(await proses(env, u, await bodyJson(request))); }

  throw new Galat('Rute tidak ditemukan', 404);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    try {
      if (url.pathname.startsWith('/api/')) { return await api(request, env, url); }
      const r = await publik(request, env, url);
      if (r) { return r; }
      return new Response('Tidak ditemukan', { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8' } });
    } catch (e) {
      if (e instanceof Galat) { return json({ status: false, msg: e.message }, e.status); }
      console.error(e);
      return json({ status: false, msg: 'Terjadi galat di server' }, 500);
    }
  }
};
