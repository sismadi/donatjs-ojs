// publik.js - situs jurnal untuk pembaca (tanpa login): beranda, arsip, terbitan, artikel, pencarian.
// HTML dibuat di server; semua teks dari database lewat esc(). Artikel memuat metadata Google Scholar (citation_*) dan Dublin Core (DC.*).

import { esc } from './util.js';

const CSS = `
:root{--w:#1d3a6b;--l:#eef2f9;--t:#1c2330;--m:#5b6678;--g:#d6dce8}
*{box-sizing:border-box}body{margin:0;font:16px/1.6 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:var(--t);background:#fff}
a{color:var(--w)}header{background:var(--w);color:#fff}header .in,main,footer .in{max-width:880px;margin:0 auto;padding:0 16px}
header .in{display:flex;flex-wrap:wrap;gap:8px 20px;align-items:center;justify-content:space-between;padding-top:14px;padding-bottom:14px}
header a{color:#fff;text-decoration:none}header .nama{font-size:1.25rem;font-weight:700}
nav{display:flex;flex-wrap:wrap;gap:4px 16px;font-size:.95rem}
form.cari{display:flex;gap:6px;margin:0}form.cari input{padding:6px 8px;border:1px solid var(--g);border-radius:6px;min-width:0;width:11rem}
form.cari button,.tombol{padding:6px 12px;border:0;border-radius:6px;background:var(--w);color:#fff;cursor:pointer;text-decoration:none;display:inline-block}
header form.cari button{background:#fff;color:var(--w)}
main{padding-top:20px;padding-bottom:32px}h1{font-size:1.6rem;line-height:1.25;margin:.2em 0 .4em}h2{font-size:1.2rem;margin:1.4em 0 .5em;border-bottom:1px solid var(--g);padding-bottom:.2em}
.meta{color:var(--m);font-size:.92rem}.kartu{padding:12px 0;border-bottom:1px solid var(--g)}.kartu h3{margin:0 0 2px;font-size:1.05rem}
.lencana{display:inline-block;background:var(--l);color:var(--w);border-radius:99px;padding:0 10px;font-size:.82rem}
footer{border-top:1px solid var(--g);color:var(--m);font-size:.9rem;padding:16px 0}p.abstrak{white-space:pre-line}
@media(max-width:560px){form.cari{width:100%}form.cari input{flex:1;width:auto}}
`;

const HEADERS = {
  'content-type': 'text/html; charset=utf-8',
  'cache-control': 'public, max-age=60',
  'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'strict-origin-when-cross-origin'
};

const halaman = (jurnal, judul, isi, kepala = '', status = 200) => new Response(
  `<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(judul)} | ${esc(jurnal.nama)}</title>${kepala}<style>${CSS}</style></head><body>
<header><div class="in"><a class="nama" href="/">${esc(jurnal.nama)}</a>
<nav><a href="/">Beranda</a><a href="/arsip">Arsip</a><a href="/app/">Masuk / Kirim Naskah</a></nav>
<form class="cari" action="/cari" method="get" role="search"><input name="q" type="search" placeholder="Cari artikel" aria-label="Cari artikel" maxlength="100"><button>Cari</button></form></div></header>
<main>${isi}</main>
<footer><div class="in">${esc(jurnal.nama)}${jurnal.issn ? ' &middot; ISSN ' + esc(jurnal.issn) : ''}${jurnal.penerbit ? ' &middot; ' + esc(jurnal.penerbit) : ''}</div></footer>
</body></html>`, { status, headers: HEADERS });

const kartuArtikel = (a) => `<div class="kartu"><h3><a href="/artikel/${a.id}">${esc(a.nama)}</a></h3>
<div class="meta">${esc(a.penulis)}${a.halaman ? ' &middot; hlm. ' + esc(a.halaman) : ''}${a.terbitan_nama ? ' &middot; ' + esc(a.terbitan_nama) : ''}</div></div>`;

const SELECT_ARTIKEL = `SELECT a.*, t.nama AS terbitan_nama, t.volume, t.nomor AS terbitan_nomor, t.tahun, b.nama AS bagian_nama
 FROM artikel a JOIN terbitan t ON t.id = a.terbitan_id LEFT JOIN bagian b ON b.id = a.bagian_id
 WHERE a.status = 'Terbit' AND t.status = 'Terbit'`;

const urut = 'ORDER BY t.tahun DESC, t.volume DESC, t.nomor DESC, a.id';

function metaArtikel(j, a, origin) {
  const m = (n, v) => (v ? `<meta name="${n}" content="${esc(v)}">` : '');
  const penulis = String(a.penulis || '').split(';').map((s) => s.trim()).filter(Boolean);
  const [awal, akhir] = String(a.halaman || '').split(/[-–]/).map((s) => s.trim());
  const tgl = String(a.tgl || '').replace(/-/g, '/');
  const kata = String(a.kata_kunci || '').split(/[;,]/).map((s) => s.trim()).filter(Boolean);
  return [
    m('citation_title', a.nama), ...penulis.map((p) => m('citation_author', p)), m('citation_publication_date', tgl),
    m('citation_journal_title', j.nama), m('citation_issn', j.issn), m('citation_volume', a.volume), m('citation_issue', a.terbitan_nomor),
    m('citation_firstpage', awal), m('citation_lastpage', akhir), m('citation_doi', a.doi), m('citation_language', 'id'),
    m('citation_abstract_html_url', `${origin}/artikel/${a.id}`), m('citation_pdf_url', a.pdf), ...kata.map((k) => m('citation_keywords', k)),
    m('DC.Title', a.nama), ...penulis.map((p) => m('DC.Creator', p)), m('DC.Date', a.tgl), m('DC.Description', a.abstrak),
    ...kata.map((k) => m('DC.Subject', k)), m('DC.Type', 'Text.Serial.Journal'), m('DC.Format', 'text/html'),
    m('DC.Identifier', a.doi ? 'https://doi.org/' + a.doi : `${origin}/artikel/${a.id}`), m('DC.Language', 'id'), m('DC.Publisher', j.penerbit), m('DC.Source', j.nama)
  ].join('');
}

const likeEsc = (s) => s.replace(/[\\%_]/g, (c) => '\\' + c);

// mengembalikan Response, atau null bila bukan halaman publik
export async function publik(request, env, url) {
  if (request.method !== 'GET' && request.method !== 'HEAD') { return null; }
  const p = url.pathname.replace(/\/+$/, '') || '/';
  const j = (await env.DB.prepare('SELECT * FROM jurnal ORDER BY id LIMIT 1').first()) || { nama: 'Jurnal', issn: '', penerbit: '', keterangan: '' };

  if (p === '/') {
    const t = await env.DB.prepare("SELECT * FROM terbitan WHERE status = 'Terbit' ORDER BY tahun DESC, volume DESC, nomor DESC LIMIT 1").first();
    let isi = `<h1>${esc(j.nama)}</h1>${j.keterangan ? `<p class="abstrak">${esc(j.keterangan)}</p>` : ''}`;
    if (t) {
      const { results } = await env.DB.prepare(`${SELECT_ARTIKEL} AND a.terbitan_id = ? ORDER BY a.id`).bind(t.id).all();
      isi += `<h2>Terbitan terbaru: <a href="/terbitan/${t.id}">${esc(t.nama)}</a></h2>${results.map(kartuArtikel).join('') || '<p class="meta">Belum ada artikel.</p>'}`;
    } else { isi += '<p class="meta">Belum ada terbitan.</p>'; }
    return halaman(j, 'Beranda', isi);
  }

  if (p === '/arsip') {
    const { results } = await env.DB.prepare("SELECT t.*, (SELECT COUNT(*) FROM artikel a WHERE a.terbitan_id = t.id AND a.status = 'Terbit') n FROM terbitan t WHERE t.status = 'Terbit' ORDER BY t.tahun DESC, t.volume DESC, t.nomor DESC").all();
    const isi = '<h1>Arsip</h1>' + (results.map((t) => `<div class="kartu"><h3><a href="/terbitan/${t.id}">${esc(t.nama)}</a></h3><div class="meta">${esc(t.tgl)} &middot; ${t.n} artikel</div></div>`).join('') || '<p class="meta">Belum ada terbitan.</p>');
    return halaman(j, 'Arsip', isi);
  }

  let mm = /^\/terbitan\/(\d{1,12})$/.exec(p);
  if (mm) {
    const t = await env.DB.prepare("SELECT * FROM terbitan WHERE id = ? AND status = 'Terbit'").bind(Number(mm[1])).first();
    if (!t) { return halaman(j, 'Tidak ditemukan', '<h1>Terbitan tidak ditemukan</h1>', '', 404); }
    const { results } = await env.DB.prepare(`${SELECT_ARTIKEL} AND a.terbitan_id = ? ORDER BY a.id`).bind(t.id).all();
    return halaman(j, t.nama, `<h1>${esc(t.nama)}</h1><div class="meta">${esc(t.tgl)}</div>${results.map(kartuArtikel).join('') || '<p class="meta">Belum ada artikel.</p>'}`);
  }

  mm = /^\/artikel\/(\d{1,12})$/.exec(p);
  if (mm) {
    const a = await env.DB.prepare(`${SELECT_ARTIKEL} AND a.id = ?`).bind(Number(mm[1])).first();
    if (!a) { return halaman(j, 'Tidak ditemukan', '<h1>Artikel tidak ditemukan</h1>', '', 404); }
    const isi = `<h1>${esc(a.nama)}</h1><div class="meta">${esc(a.penulis)}</div>
<p class="meta"><span class="lencana">${esc(a.terbitan_nama)}</span>${a.bagian_nama ? ' <span class="lencana">' + esc(a.bagian_nama) + '</span>' : ''}${a.halaman ? ' hlm. ' + esc(a.halaman) : ''}${a.tgl ? ' &middot; ' + esc(a.tgl) : ''}</p>
${a.doi ? `<p class="meta">DOI: <a href="https://doi.org/${esc(a.doi)}" rel="noopener">${esc(a.doi)}</a></p>` : ''}
${a.pdf ? `<p><a class="tombol" href="${esc(a.pdf)}" rel="noopener">Unduh PDF</a></p>` : ''}
<h2>Abstrak</h2><p class="abstrak">${esc(a.abstrak) || '<span class="meta">Tidak ada abstrak.</span>'}</p>
${a.kata_kunci ? `<p class="meta">Kata kunci: ${esc(a.kata_kunci)}</p>` : ''}`;
    return halaman(j, a.nama, isi, metaArtikel(j, a, url.origin));
  }

  if (p === '/cari') {
    const q = (url.searchParams.get('q') || '').trim().slice(0, 100);
    let isi = `<h1>Pencarian</h1><form class="cari" action="/cari" method="get"><input name="q" type="search" value="${esc(q)}" aria-label="Kata kunci" maxlength="100" style="width:16rem"><button class="tombol">Cari</button></form>`;
    if (q) {
      const kata = '%' + likeEsc(q) + '%';
      const { results } = await env.DB.prepare(`${SELECT_ARTIKEL} AND (a.nama LIKE ?1 ESCAPE '\\' OR a.penulis LIKE ?1 ESCAPE '\\' OR a.kata_kunci LIKE ?1 ESCAPE '\\' OR a.abstrak LIKE ?1 ESCAPE '\\') ${urut} LIMIT 50`).bind(kata).all();
      isi += `<p class="meta">${results.length} hasil untuk "${esc(q)}"</p>${results.map(kartuArtikel).join('')}`;
    }
    return halaman(j, 'Pencarian', isi);
  }
  return null;
}
