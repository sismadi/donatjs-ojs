// helpers.mjs - env tiruan (D1 di node:sqlite) dan klien HTTP dengan cookie untuk test.
import worker from '../src/index.js';
import { buatDB } from '../scripts/d1-node.mjs';
import { hashPassword } from '../src/auth.js';

export async function buatEnv() {
  const DB = buatDB();
  const env = { DB, JWT_SECRET: 'rahasia-test-rahasia-test-1234' };
  env.tambah = async (nama, email, peran, pw = 'Rahasia123') => {
    const r = await DB.prepare('INSERT INTO pengguna (nama, email, peran) VALUES (?, ?, ?)').bind(nama, email, peran).run();
    await DB.prepare('INSERT INTO kredensial (pengguna_id, hash) VALUES (?, ?)').bind(r.meta.last_row_id, await hashPassword(pw)).run();
    return r.meta.last_row_id;
  };
  return env;
}

export function klien(env, ip = '1.1.1.1') {
  let cookie = '';
  const k = {
    async fetch(path, { method = 'GET', body, headers = {} } = {}) {
      const h = { 'cf-connecting-ip': ip, ...headers };
      if (cookie) { h.cookie = cookie; }
      if (body !== undefined) { h['content-type'] = 'application/json'; }
      const res = await worker.fetch(new Request('http://localhost' + path, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) }), env);
      const sc = res.headers.get('set-cookie');
      if (sc) { cookie = sc.split(';')[0].endsWith('=') ? '' : sc.split(';')[0]; }
      const tipe = res.headers.get('content-type') || '';
      return { status: res.status, headers: res.headers, json: tipe.includes('json') ? await res.json() : null, text: tipe.includes('json') ? '' : await res.text() };
    },
    async masuk(email, password = 'Rahasia123') { const r = await k.fetch('/api/auth/masuk', { method: 'POST', body: { email, password } }); if (r.status !== 200) { throw new Error('gagal masuk ' + email + ': ' + JSON.stringify(r.json)); } return r.json.user; },
    async data() { return (await k.fetch('/api/data')).json.dataset; },
    async tulis(t, mod, id, data) { return k.fetch('/api/data', { method: 'POST', body: { t, mod, id, data } }); }
  };
  return k;
}
