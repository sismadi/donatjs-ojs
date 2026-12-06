// auth.js - password (PBKDF2), token sesi (HMAC-SHA256), cookie, dan pembatas percobaan.
// Hanya memakai Web Crypto, sama di Cloudflare Workers dan Node. Workers membatasi PBKDF2 maksimal 100.000 iterasi.

import { Galat } from './util.js';

const ITER = 100000;
const enc = new TextEncoder();
export const COOKIE = 'ojs_sesi';
export const UMUR_SESI = 12 * 3600; // detik

const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

async function turunkan(pw, salt, iter) {
  const kunci = await crypto.subtle.importKey('raw', enc.encode(pw), 'PBKDF2', false, ['deriveBits']);
  return crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: iter }, kunci, 256);
}

// bentuk simpanan: pbkdf2$iterasi$garam$hash
export async function hashPassword(pw) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return `pbkdf2$${ITER}$${b64u(salt)}$${b64u(await turunkan(pw, salt, ITER))}`;
}

const samaWaktuTetap = (a, b) => {
  if (a.length !== b.length) { return false; }
  let r = 0;
  for (let i = 0; i < a.length; i++) { r |= a[i] ^ b[i]; }
  return r === 0;
};

export async function cekPassword(pw, simpan) {
  const p = String(simpan || '').split('$');
  if (p.length !== 4 || p[0] !== 'pbkdf2') { return false; }
  const iter = Math.min(parseInt(p[1], 10) || ITER, ITER);
  const hash = new Uint8Array(await turunkan(pw, unb64u(p[2]), iter));
  return samaWaktuTetap(hash, unb64u(p[3]));
}

// hash palsu untuk menyamakan waktu saat email tidak ditemukan
let palsu;
export async function hashPalsu(pw) { palsu = palsu || (await hashPassword('palsu')); await cekPassword(pw, palsu); return false; }

export function aturanPassword(pw) {
  if (typeof pw !== 'string' || pw.length < 8 || pw.length > 200 || !/[A-Za-z]/.test(pw) || !/\d/.test(pw)) {
    throw new Galat('Password minimal 8 karakter, berisi huruf dan angka.');
  }
}

// ---- token sesi: base64url(payload).base64url(HMAC) ----
async function kunciHmac(rahasia) {
  if (!rahasia || String(rahasia).length < 16) { throw new Error('JWT_SECRET belum diatur (minimal 16 karakter)'); }
  return crypto.subtle.importKey('raw', enc.encode(rahasia), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}

export async function buatToken(rahasia, id) {
  const isi = b64u(enc.encode(JSON.stringify({ id, exp: Math.floor(Date.now() / 1000) + UMUR_SESI })));
  const sig = await crypto.subtle.sign('HMAC', await kunciHmac(rahasia), enc.encode(isi));
  return `${isi}.${b64u(sig)}`;
}

// mengembalikan id pengguna, atau 0 bila token tidak sah atau kedaluwarsa
export async function bacaToken(rahasia, token) {
  try {
    const [isi, sig] = String(token || '').split('.');
    if (!isi || !sig) { return 0; }
    const ok = await crypto.subtle.verify('HMAC', await kunciHmac(rahasia), unb64u(sig), enc.encode(isi));
    if (!ok) { return 0; }
    const p = JSON.parse(new TextDecoder().decode(unb64u(isi)));
    return p.exp > Date.now() / 1000 && Number.isInteger(p.id) ? p.id : 0;
  } catch (e) { return 0; }
}

export const cookieSesi = (token) => `${COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${UMUR_SESI}`;
export const cookieHapus = () => `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0`;

export function bacaCookie(request) {
  const h = request.headers.get('cookie') || '';
  for (const bag of h.split(';')) {
    const i = bag.indexOf('=');
    if (i > 0 && bag.slice(0, i).trim() === COOKIE) { return bag.slice(i + 1).trim(); }
  }
  return '';
}

// ---- pembatas percobaan (tabel percobaan) ----
// periksa: tolak bila kunci sedang dikunci. catat: tambah hitungan; lewat maks = kunci selama kunciDetik
export async function periksaBatas(env, kunci) {
  const now = Math.floor(Date.now() / 1000);
  await env.DB.prepare('DELETE FROM percobaan WHERE terakhir < ?').bind(now - 86400).run();
  const r = await env.DB.prepare('SELECT sampai FROM percobaan WHERE kunci = ?').bind(kunci).first();
  if (r && r.sampai > now) { throw new Galat(`Terlalu banyak percobaan. Coba lagi dalam ${r.sampai - now} detik.`, 429); }
}
export async function catatBatas(env, kunci, maks, kunciDetik) {
  const now = Math.floor(Date.now() / 1000);
  const r = await env.DB.prepare('SELECT n FROM percobaan WHERE kunci = ?').bind(kunci).first();
  const n = (r ? r.n : 0) + 1;
  const kunciSampai = n >= maks ? now + kunciDetik : 0;
  await env.DB.prepare('INSERT INTO percobaan (kunci, n, sampai, terakhir) VALUES (?1, ?2, ?3, ?4) ON CONFLICT(kunci) DO UPDATE SET n = ?2, sampai = ?3, terakhir = ?4')
    .bind(kunci, kunciSampai ? 0 : n, kunciSampai, now).run();
}
export const hapusBatas = (env, kunci) => env.DB.prepare('DELETE FROM percobaan WHERE kunci = ?').bind(kunci).run();
