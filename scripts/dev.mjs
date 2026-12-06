// dev.mjs - server lokal tanpa wrangler: Worker asli + D1 tiruan (node:sqlite) + berkas statis public/.
// Pemakaian: node scripts/dev.mjs [--demo] [--port 8787] [--db data-lokal.sqlite]
//   --demo menambah akun contoh (kata sandi Rahasia123): admin@, editor@, reviewer@, penulis@contoh.id
// Untuk uji dengan Cloudflare sungguhan, pakai: npx wrangler dev
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import worker from '../src/index.js';
import { buatDB } from './d1-node.mjs';
import { hashPassword } from '../src/auth.js';

const akar = join(fileURLToPath(new URL('.', import.meta.url)), '..', 'public');
const arg = (n, d) => { const i = process.argv.indexOf(n); return i < 0 ? d : (process.argv[i + 1] ?? true); };
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json', '.md': 'text/markdown' };

export async function mulai({ port = 8787, db = ':memory:', demo = false } = {}) {
  const DB = buatDB(db);
  const env = { DB, JWT_SECRET: process.env.JWT_SECRET || 'rahasia-dev-rahasia-dev-1234' };
  if (demo && !DB.raw.prepare('SELECT COUNT(*) n FROM pengguna').get().n) {
    const hash = await hashPassword('Rahasia123');
    for (const [nama, email, peran] of [['Admin Contoh', 'admin@contoh.id', 'Admin'], ['Editor Contoh', 'editor@contoh.id', 'Editor'], ['Reviewer Contoh', 'reviewer@contoh.id', 'Reviewer'], ['Penulis Contoh', 'penulis@contoh.id', 'Penulis']]) {
      const r = await DB.prepare('INSERT INTO pengguna (nama, email, peran) VALUES (?, ?, ?)').bind(nama, email, peran).run();
      await DB.prepare('INSERT INTO kredensial (pengguna_id, hash) VALUES (?, ?)').bind(r.meta.last_row_id, hash).run();
    }
  }
  if (demo && !DB.raw.prepare('SELECT COUNT(*) n FROM pengumuman').get().n) { DB.raw.exec(readFileSync(new URL('./demo.sql', import.meta.url), 'utf8')); }
  const server = createServer(async (req, res) => {
    try {
      const url = new URL(req.url, `http://${req.headers.host}`);
      if (url.pathname === '/app') { res.writeHead(301, { location: '/app/' }); return res.end(); }
      if (url.pathname.startsWith('/app/')) {
        const rel = normalize(decodeURIComponent(url.pathname)).replace(/^(\.\.[/\\])+/, '');
        const berkas = join(akar, rel.endsWith('/') ? rel + 'index.html' : rel);
        if (!berkas.startsWith(akar)) { res.writeHead(403); return res.end(); }
        try { const isi = await readFile(berkas); res.writeHead(200, { 'content-type': MIME[extname(berkas)] || 'application/octet-stream' }); return res.end(isi); } catch (e) { res.writeHead(404); return res.end('Tidak ditemukan'); }
      }
      const chunks = []; for await (const c of req) { chunks.push(c); }
      const body = chunks.length ? Buffer.concat(chunks) : undefined;
      const r = await worker.fetch(new Request(url, { method: req.method, headers: req.headers, body: ['GET', 'HEAD'].includes(req.method) ? undefined : body }), env);
      const h = {}; r.headers.forEach((v, k) => { h[k] = v; });
      const sc = r.headers.getSetCookie ? r.headers.getSetCookie() : []; if (sc.length) { h['set-cookie'] = sc; }
      res.writeHead(r.status, h); res.end(Buffer.from(await r.arrayBuffer()));
    } catch (e) { console.error(e); res.writeHead(500); res.end('galat'); }
  });
  await new Promise((ok) => server.listen(port, ok));
  return { server, env, port: server.address().port };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { port } = await mulai({ port: Number(arg('--port', 8787)), db: arg('--db', ':memory:'), demo: !!arg('--demo', false) });
  console.log(`OJS lokal: http://localhost:${port}/  (aplikasi: /app/)`);
}
