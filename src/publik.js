// publik.js - situs untuk pembaca (tanpa login): beranda, arsip, terbitan, artikel, katalog buku (/buku, /seri), pencarian.
// HTML dibuat di server; semua teks dari database lewat esc(). Artikel memuat metadata Google Scholar (citation_*) dan Dublin Core (DC.*).

import { esc } from './util.js';

// Tema mengikuti DonatJS Kit (kit/style.css): variabel --p*, nav sticky .lp-nav, slider .lp-slider, kartu .lp-card/.lp-ico.
// CSP halaman publik melarang skrip, jadi burger (kotak centang) dan slider (animasi CSS) tanpa JavaScript.
const CSS = `
:root{--pColor:#427aa1;--pLightColor:#ebf2fa;--pDarkColor:#064789;--pTextColor:#000;--pPage:#f2f2f2;--pCard:#fff;
--pBorder:color-mix(in srgb,var(--pColor) 18%,#fff);--pMuted:color-mix(in srgb,var(--pTextColor) 60%,#fff);--pShadow:color-mix(in srgb,var(--pDarkColor) 25%,transparent)}
*{box-sizing:border-box}html{scroll-behavior:smooth}
body{margin:0;font:16px/1.6 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:var(--pTextColor);background:var(--pPage)}
a{color:var(--pDarkColor)}ul{list-style:none;margin:0;padding:0}
.in{max-width:1100px;margin:0 auto;padding:0 16px}
.lp-nav{position:sticky;top:0;z-index:20;background:rgba(255,255,255,.94);backdrop-filter:blur(6px);border-bottom:1px solid var(--pBorder)}
.lp-nav .in{display:flex;align-items:center;gap:16px;min-height:58px}
.lp-nav .nama{font-size:1.2rem;font-weight:700;color:var(--pDarkColor);text-decoration:none;margin-right:auto}
.lp-menu{display:flex;align-items:center;gap:6px}
.lp-menu>ul{display:flex;align-items:center;gap:4px}
.lp-menu a{color:#333;text-decoration:none;padding:8px 12px;border-radius:8px;display:block}
.lp-menu a:hover,.lp-menu a:focus-visible{color:var(--pColor);background:var(--pLightColor)}
.lp-menu .ada>a::after{content:"";display:inline-block;width:6px;height:6px;margin-left:7px;border-right:2px solid currentColor;border-bottom:2px solid currentColor;transform:translateY(-2px) rotate(45deg)}
.ada{position:relative}.sub{display:none;position:absolute;left:0;top:100%;min-width:210px;background:var(--pCard);border:1px solid var(--pBorder);border-radius:12px;box-shadow:0 12px 24px var(--pShadow);padding:6px}
.ada:hover>.sub,.ada:focus-within>.sub{display:block}
.nb{position:absolute;opacity:0;width:1px;height:1px}.lp-burger{display:none}
.lp-btn,.tombol{display:inline-block;padding:7px 16px;border:1px solid transparent;border-radius:8px;background:var(--pColor);color:#fff;text-decoration:none;cursor:pointer;font:inherit}
.lp-menu a.lp-btn{color:#fff;background:var(--pColor)}.lp-menu a.lp-btn:hover{filter:brightness(1.08);background:var(--pColor);color:#fff}
.lp-btn-accent{background:var(--pLightColor);color:var(--pDarkColor)}.lp-btn-ghost{background:transparent;color:#fff;border-color:#ffffffaa}
a:focus-visible,button:focus-visible,input:focus-visible{outline:3px solid var(--pLightColor);outline-offset:2px}
form.cari{display:flex;gap:6px;margin:0}form.cari input{padding:6px 10px;border:1px solid var(--pBorder);border-radius:8px;min-width:0;width:10rem;font:inherit}
form.cari button{padding:6px 12px;border:0;border-radius:8px;background:var(--pDarkColor);color:#fff;cursor:pointer;font:inherit}
.lp-slider{position:relative;min-height:380px;margin-top:16px;border-radius:16px;overflow:hidden}
.lp-slide{position:absolute;inset:0;display:flex;align-items:center;justify-content:space-between;gap:24px;padding:40px 64px;color:#fff;opacity:0;visibility:hidden;animation:lp-slide 18s infinite}
.lp-slide.v0{opacity:1;visibility:visible;background:linear-gradient(120deg,var(--pColor),var(--pDarkColor))}
.lp-slide.v1{background:linear-gradient(120deg,var(--pDarkColor),#0b1f33);animation-delay:6s}
.lp-slide.v2{background:linear-gradient(120deg,var(--pDarkColor),var(--pColor));animation-delay:12s}
@keyframes lp-slide{0%,30%{opacity:1;visibility:visible}36%,93%{opacity:0;visibility:hidden}100%{opacity:1;visibility:visible}}
.lp-slider:hover .lp-slide,.lp-slider:focus-within .lp-slide,.lp-slider:hover .lp-dot,.lp-slider:focus-within .lp-dot{animation-play-state:paused}
.lp-slide-text{flex:1 1 52%;max-width:540px}.lp-slide-text h1,.lp-slide-text h2{font-size:2.1rem;line-height:1.2;margin:14px 0 12px;border:0;padding:0}
.lp-slide-text p{margin:0 0 22px;opacity:.92;max-width:46ch;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
.lp-pill{background:var(--pLightColor);display:inline-block;padding:2px 12px;border-radius:999px;color:var(--pDarkColor);font-size:.85em;font-weight:600}
.lp-aksi{display:flex;gap:10px;flex-wrap:wrap}
.lp-slide-art{flex:1 1 40%;display:flex;justify-content:center}.lp-slide-art svg{width:200px;height:200px;fill:#fff;fill-opacity:.92}
.lp-dots{position:absolute;bottom:14px;left:0;right:0;display:flex;justify-content:center;gap:8px;z-index:2}
.lp-dot{width:10px;height:10px;border-radius:5px;background:#ffffff66;animation:lp-dot 18s infinite}
.lp-dot:first-child{width:26px;background:var(--pLightColor)}.lp-dot:nth-child(2){animation-delay:6s}.lp-dot:nth-child(3){animation-delay:12s}
@keyframes lp-dot{0%,30%{width:26px;background:#ebf2fa}36%,93%{width:10px;background:#ffffff66}100%{width:26px;background:#ebf2fa}}
.lp-stats{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:0 0 8px;text-align:center}
.lp-stats div{padding:14px 8px;background:var(--pCard);border:1px solid var(--pBorder);border-radius:12px}
.lp-stats b{display:block;font-size:1.7em;color:var(--pColor);line-height:1.2}.lp-stats span{color:var(--pMuted);font-size:.92em}
.lp-layout{display:grid;grid-template-columns:240px minmax(0,1fr);gap:24px;margin-top:20px;margin-bottom:32px;align-items:start}
.lp-side{display:flex;flex-direction:column;gap:12px}.lp-side .lp-btn{text-align:center;font-weight:700;padding:12px}
.blok{background:var(--pCard);border:1px solid var(--pBorder);border-radius:12px;padding:14px 16px}
.blok h2{margin:0 0 6px;border:0;padding:0;font-size:.8rem;letter-spacing:.06em;text-transform:uppercase;color:var(--pMuted)}
.blok p{margin:0;font-size:.95rem}.chips{display:flex;flex-wrap:wrap;gap:6px}.chips .lencana{border:1px solid var(--pBorder)}.blok li a{display:block;padding:4px 0;text-decoration:none}.blok li a:hover{text-decoration:underline}
main{min-width:0}h1{font-size:1.6rem;line-height:1.25;margin:.2em 0 .4em}
h2{font-size:1.2rem;margin:1.4em 0 .6em;border-bottom:1px solid var(--pBorder);padding-bottom:.2em;scroll-margin-top:72px}main>h2:first-child{margin-top:0}
.meta{color:var(--pMuted);font-size:.92rem}.lencana{display:inline-block;background:var(--pLightColor);color:var(--pDarkColor);border-radius:99px;padding:0 10px;font-size:.82rem;text-decoration:none}
.kartu{position:relative;overflow:hidden;display:flex;gap:14px;align-items:center;margin:0 0 10px;padding:16px;background:var(--pCard);border:1px solid var(--pBorder);border-radius:12px;transition:transform .2s,box-shadow .2s}
.kartu:hover{transform:translateY(-2px);box-shadow:0 8px 20px var(--pShadow)}.kartu h3{margin:0 0 2px;font-size:1.05rem}.kartu>div{position:relative;min-width:0}
.lp-ico{flex:none;width:48px;height:48px;border-radius:12px;display:flex;align-items:center;justify-content:center;background:var(--pColor)}
.lp-ico.t1{background:var(--pDarkColor)}.lp-ico svg{width:28px;height:28px;fill:#fff}
.kartu .wm{position:absolute;right:-12px;bottom:-16px;width:96px;height:96px;fill:var(--pColor);opacity:.07;pointer-events:none}
.kartu .wm{z-index:0}.kartu>.lp-ico{position:relative}
footer{border-top:1px solid var(--pBorder);background:var(--pCard);color:var(--pMuted);font-size:.9rem;padding:16px 0}
p.abstrak{white-space:pre-line}
@media(max-width:900px){.lp-layout{grid-template-columns:1fr}.lp-side{order:2}}
@media(max-width:700px){
.lp-burger{display:inline-flex;flex-direction:column;justify-content:center;gap:5px;width:40px;height:40px;padding:0 9px;cursor:pointer}
.lp-burger span{display:block;width:22px;height:2.5px;border-radius:2px;background:#333;transition:transform .25s ease,opacity .2s ease}
.nb:focus-visible+.lp-burger{outline:3px solid var(--pLightColor)}
.nb:checked+.lp-burger span:nth-child(1){transform:translateY(7.5px) rotate(45deg)}.nb:checked+.lp-burger span:nth-child(2){opacity:0}.nb:checked+.lp-burger span:nth-child(3){transform:translateY(-7.5px) rotate(-45deg)}
.lp-menu{display:none;position:absolute;left:0;right:0;top:100%;flex-direction:column;align-items:stretch;gap:4px;padding:6px 16px 16px;background:var(--pCard);border-bottom:1px solid var(--pBorder);box-shadow:0 12px 20px rgba(0,0,0,.12);max-height:80vh;overflow:auto}
.nb:checked~.lp-menu{display:flex}.lp-menu>ul{flex-direction:column;align-items:stretch;gap:0}
.lp-menu a{padding:13px 4px;border-bottom:1px solid var(--pBorder);border-radius:0}.lp-menu a.lp-btn{margin-top:6px;text-align:center;border-radius:8px;border:0}
.sub{display:block;position:static;border:0;box-shadow:none;padding:0 0 0 14px;min-width:0}.lp-menu .ada>a::after{display:none}
form.cari{width:100%;padding-top:8px}form.cari input{flex:1;width:auto}
.lp-slider{min-height:420px}.lp-slide{padding:32px 24px 48px}.lp-slide-art{display:none}.lp-slide-text h1,.lp-slide-text h2{font-size:1.6rem}
.lp-stats b{font-size:1.4em}}
@media(prefers-reduced-motion:reduce){
.lp-slider{display:flex;overflow-x:auto;scroll-snap-type:x mandatory}
.lp-slide{position:relative;flex:0 0 100%;scroll-snap-align:start;opacity:1;visibility:visible;animation:none}.lp-dots{display:none}.kartu{transition:none}}
`;

const IKON = {"bel":"M22 17H2A3 3 0 005 14V9A7 7 0 0119 9V14A3 3 0 0022 17ZM9 19 15 19A2 2 0 019 19","buku": "M12 9 4 6C3 6 3 8 4 8L12 11 23 8 23 9 12 12 4 9C1 8 2 5 3 5L13 4 23 6Z", "edu": "M2 8 12 2 22 8 12 14 2 8M6 11 12 15 18 11 18 16C14 19 10 19 6 16Z", "laporan": "M4 2H14L20 8V22H4ZM7 10V12H17V10ZM7 14V16H17V14ZM7 18V20H13V18Z", "calendar": "M2 5Q2 3 4 3A1 1 0 016 3L18 3A1 1 0 0120 3Q22 3 22 5L22 19Q22 22 19 22L5 22Q2 22 2 19ZM4 8 20 8 20 19A1 1 0 0119 20L5 20A1 1 0 014 19Z"};
const ikon = (n, k = '') => `<svg${k ? ` class="${k}"` : ''} viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="${IKON[n]}"/></svg>`;

const HEADERS = {
  'content-type': 'text/html; charset=utf-8',
  'cache-control': 'public, max-age=60',
  'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'strict-origin-when-cross-origin'
};

const samping = (jurnal) => {
  const penulis = (jurnal.menu || []).filter((x) => x.grup === 'Penulis');
  const indeks = (jurnal.indeks || []).map((x) => (tautanAman(x.tautan) ? `<a class="lencana" href="${esc(x.tautan)}" rel="noopener" target="_blank">${esc(x.nama)}</a>` : `<span class="lencana">${esc(x.nama)}</span>`)).join(' ');
  return `<aside class="lp-side"><a class="lp-btn" href="/app/">Kirim Naskah</a>
${jurnal.issn ? `<div class="blok"><h2>ISSN</h2><p>${esc(jurnal.issn)}</p></div>` : ''}${jurnal.penerbit ? `<div class="blok"><h2>Penerbit</h2><p>${esc(jurnal.penerbit)}</p></div>` : ''}
${penulis.length ? `<div class="blok"><h2>Penyerahan Naskah</h2><ul>${penulis.map((x) => `<li><a href="/tentang/${esc(x.slug)}">${esc(x.nama)}</a></li>`).join('')}</ul></div>` : ''}
${indeks ? `<div class="blok"><h2>Diindeks oleh</h2><div class="chips">${indeks}</div></div>` : ''}
<div class="blok"><h2>Telusuri</h2><ul><li><a href="/arsip">Arsip terbitan</a></li><li><a href="/pengumuman">Pengumuman</a></li><li><a href="/buku">Katalog buku</a></li><li><a href="/cari">Cari artikel dan buku</a></li></ul></div></aside>`;
};

const menuTentang = (jurnal) => {
  const t = (jurnal.menu || []).filter((x) => x.grup === 'Tentang');
  if (!t.length) { return '<li><a href="/#tentang">Tentang Kami</a></li>'; }
  return `<li class="ada"><a href="/tentang/${esc(t[0].slug)}" aria-haspopup="true">Tentang Kami</a><ul class="sub">${t.map((x) => `<li><a href="/tentang/${esc(x.slug)}">${esc(x.nama)}</a></li>`).join('')}</ul></li>`;
};

const halaman = (jurnal, judul, isi, kepala = '', status = 200, atas = '') => new Response(
  `<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(judul)} | ${esc(jurnal.nama)}</title>${kepala}<style>${CSS}</style></head><body>
<header class="lp-nav"><div class="in"><a class="nama" href="/">${esc(jurnal.nama)}</a>
<input class="nb" id="nb" type="checkbox" aria-label="Buka menu"><label class="lp-burger" for="nb"><span></span><span></span><span></span></label>
<nav class="lp-menu" aria-label="Navigasi"><ul>
<li><a href="/#terbaru">Terkini</a></li><li><a href="/arsip">Arsip</a></li><li><a href="/pengumuman">Pengumuman</a></li>
${menuTentang(jurnal)}<li><a href="/buku">Buku</a></li>
</ul>
<form class="cari" action="/cari" method="get" role="search"><input name="q" type="search" placeholder="Cari artikel dan buku" aria-label="Cari artikel dan buku" maxlength="100"><button>Cari</button></form>
<a class="lp-btn" href="/app/">Masuk / Kirim Naskah</a></nav></div></header>
${atas}<div class="in lp-layout">${samping(jurnal)}<main>${isi}</main></div>
<footer><div class="in">${esc(jurnal.nama)}${jurnal.issn ? ' &middot; ISSN ' + esc(jurnal.issn) : ''}${jurnal.penerbit ? ' &middot; ' + esc(jurnal.penerbit) : ''}</div></footer>
</body></html>`, { status, headers: HEADERS });


const tautanAman = (u) => (/^https?:\/\//i.test(u || '') ? u : '');
const ringkas = (t, n = 150) => { const x = String(t || '').replace(/\s+/g, ' ').trim(); return x.length > n ? x.slice(0, n).trimEnd() + '…' : x; };
const kartuPengumuman = (a) => `<div class="kartu"><span class="lp-ico t0">${ikon('bel')}</span><div><h3><a href="/pengumuman/${a.id}">${esc(a.nama)}</a></h3>
<div class="meta">${esc(a.tgl)}${a.isi ? ' &middot; ' + esc(ringkas(a.isi)) : ''}</div></div>${ikon('bel', 'wm')}</div>`;

const kartuArtikel = (a) => `<div class="kartu"><span class="lp-ico t0">${ikon('laporan')}</span><div><h3><a href="/artikel/${a.id}">${esc(a.nama)}</a></h3>
<div class="meta">${esc(a.penulis)}${a.halaman ? ' &middot; hlm. ' + esc(a.halaman) : ''}${a.terbitan_nama ? ' &middot; ' + esc(a.terbitan_nama) : ''}</div></div>${ikon('laporan', 'wm')}</div>`;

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


const kartuBuku = (b) => `<div class="kartu"><span class="lp-ico t1">${ikon('buku')}</span><div><h3><a href="/buku/${b.id}">${esc(b.nama)}</a></h3>
<div class="meta">${esc(b.penulis)}${b.tahun ? ' &middot; ' + esc(b.tahun) : ''}${b.seri_nama ? ' &middot; ' + esc(b.seri_nama) : ''}</div></div>${ikon('buku', 'wm')}</div>`;

const SELECT_BUKU = `SELECT k.*, s.nama AS seri_nama, s.issn AS seri_issn, m.subjudul
 FROM katalog k LEFT JOIN seri s ON s.id = k.seri_id LEFT JOIN monograf m ON m.id = k.monograf_id
 WHERE k.status = 'Terbit'`;

const rupiah = (n) => 'Rp ' + String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.');

function metaBuku(j, b, origin) {
  const m = (n, v) => (v ? `<meta name="${n}" content="${esc(v)}">` : '');
  const penulis = String(b.penulis || '').split(';').map((x) => x.trim()).filter(Boolean);
  const kata = String(b.kata_kunci || '').split(/[;,]/).map((x) => x.trim()).filter(Boolean);
  return [
    m('citation_title', b.nama), ...penulis.map((x) => m('citation_author', x)), m('citation_publication_date', String(b.tgl || b.tahun || '').replace(/-/g, '/')),
    m('citation_publisher', b.penerbit), m('citation_isbn', b.isbn), m('citation_language', 'id'), m('citation_pdf_url', b.pdf), ...kata.map((k) => m('citation_keywords', k)),
    m('DC.Title', b.nama), ...penulis.map((x) => m('DC.Creator', x)), m('DC.Date', b.tgl || String(b.tahun || '')), m('DC.Description', b.abstrak),
    ...kata.map((k) => m('DC.Subject', k)), m('DC.Type', 'Text.Book'), m('DC.Publisher', b.penerbit || j.penerbit),
    m('DC.Identifier', b.isbn ? 'urn:isbn:' + b.isbn.replace(/[-\s]/g, '') : `${origin}/buku/${b.id}`), m('DC.Language', 'id')
  ].join('');
}

const likeEsc = (s) => s.replace(/[\\%_]/g, (c) => '\\' + c);

// mengembalikan Response, atau null bila bukan halaman publik
export async function publik(request, env, url) {
  if (request.method !== 'GET' && request.method !== 'HEAD') { return null; }
  const p = url.pathname.replace(/\/+$/, '') || '/';
  const j = (await env.DB.prepare('SELECT * FROM jurnal ORDER BY id LIMIT 1').first()) || { nama: 'Jurnal', issn: '', penerbit: '', keterangan: '' };

  let mm;
  j.menu = (await env.DB.prepare("SELECT slug, nama, grup FROM halaman WHERE status = 'Terbit' ORDER BY COALESCE(urutan, 9999), id").all()).results;
  j.indeks = (await env.DB.prepare("SELECT nama, tautan FROM pengindeks WHERE status = 'Aktif' ORDER BY COALESCE(urutan, 9999), id").all()).results;

  if (p === '/') {
    const t = await env.DB.prepare("SELECT * FROM terbitan WHERE status = 'Terbit' ORDER BY tahun DESC, volume DESC, nomor DESC LIMIT 1").first();
    const st = (await env.DB.prepare("SELECT (SELECT COUNT(*) FROM terbitan WHERE status = 'Terbit') nt, (SELECT COUNT(*) FROM artikel a JOIN terbitan t ON t.id = a.terbitan_id WHERE a.status = 'Terbit' AND t.status = 'Terbit') na, (SELECT COUNT(*) FROM katalog WHERE status = 'Terbit') nb").first()) || { nt: 0, na: 0, nb: 0 };
    const slider = `<div class="in"><div class="lp-slider" role="region" aria-label="Sorotan">
<div class="lp-slide v0"><div class="lp-slide-text"><span class="lp-pill">Akses terbuka</span><h1>${esc(j.nama)}</h1><p>${esc(j.keterangan) || 'Jurnal ilmiah akses terbuka.'}</p><div class="lp-aksi"><a class="lp-btn lp-btn-accent" href="#terbaru">Terbitan terbaru</a><a class="lp-btn lp-btn-ghost" href="/app/">Kirim Naskah</a></div></div><div class="lp-slide-art">${ikon('buku')}</div></div>
<div class="lp-slide v1"><div class="lp-slide-text"><span class="lp-pill">Penulis</span><h2>Kirim naskah Anda</h2><p>Masuk, kirim naskah, dan pantau telaah buta sampai naskah terbit.</p><div class="lp-aksi"><a class="lp-btn lp-btn-accent" href="/app/">Masuk / Kirim Naskah</a></div></div><div class="lp-slide-art">${ikon('edu')}</div></div>
<div class="lp-slide v2"><div class="lp-slide-text"><span class="lp-pill">Koleksi</span><h2>Telusuri arsip dan buku</h2><p>Baca terbitan sebelumnya dan katalog buku yang sudah terbit.</p><div class="lp-aksi"><a class="lp-btn lp-btn-accent" href="/arsip">Arsip</a><a class="lp-btn lp-btn-ghost" href="/buku">Buku</a></div></div><div class="lp-slide-art">${ikon('laporan')}</div></div>
<div class="lp-dots" aria-hidden="true"><span class="lp-dot"></span><span class="lp-dot"></span><span class="lp-dot"></span></div></div></div>`;
    let isi = `<div class="lp-stats"><div><b>${Number(st.nt)}</b><span>Terbitan</span></div><div><b>${Number(st.na)}</b><span>Artikel</span></div><div><b>${Number(st.nb)}</b><span>Buku</span></div></div>`;
    if (t) {
      const { results } = await env.DB.prepare(`${SELECT_ARTIKEL} AND a.terbitan_id = ? ORDER BY a.id`).bind(t.id).all();
      isi += `<h2 id="terbaru">Terbitan terbaru: <a href="/terbitan/${t.id}">${esc(t.nama)}</a></h2>${results.map(kartuArtikel).join('') || '<p class="meta">Belum ada artikel.</p>'}`;
    } else { isi += '<h2 id="terbaru">Terbitan terbaru</h2><p class="meta">Belum ada terbitan.</p>'; }
    const { results: bk } = await env.DB.prepare(`${SELECT_BUKU} ORDER BY k.tahun DESC, k.id DESC LIMIT 5`).all();
    if (bk.length) { isi += `<h2>Buku terbaru</h2>${bk.map(kartuBuku).join('')}<p><a href="/buku">Semua buku</a></p>`; }
    const { results: pg } = await env.DB.prepare("SELECT * FROM pengumuman WHERE status = 'Terbit' ORDER BY tgl DESC, id DESC LIMIT 3").all();
    if (pg.length) { isi += `<h2>Pengumuman</h2>${pg.map(kartuPengumuman).join('')}<p><a href="/pengumuman">Semua pengumuman</a></p>`; }
    isi += `<h2 id="tentang">Tentang jurnal</h2><p class="abstrak">${esc(j.keterangan) || 'Jurnal ilmiah akses terbuka.'}</p>`;
    return halaman(j, 'Beranda', isi, '', 200, slider);
  }

  if (p === '/pengumuman') {
    const { results } = await env.DB.prepare("SELECT * FROM pengumuman WHERE status = 'Terbit' ORDER BY tgl DESC, id DESC LIMIT 100").all();
    return halaman(j, 'Pengumuman', `<h1>Pengumuman</h1>${results.map(kartuPengumuman).join('') || '<p class="meta">Belum ada pengumuman.</p>'}`);
  }

  mm = /^\/pengumuman\/(\d{1,12})$/.exec(p);
  if (mm) {
    const a = await env.DB.prepare("SELECT * FROM pengumuman WHERE id = ? AND status = 'Terbit'").bind(Number(mm[1])).first();
    if (!a) { return halaman(j, 'Tidak ditemukan', '<h1>Pengumuman tidak ditemukan</h1>', '', 404); }
    return halaman(j, a.nama, `<h1>${esc(a.nama)}</h1><div class="meta">${esc(a.tgl)}</div><p class="abstrak">${esc(a.isi)}</p><p><a href="/pengumuman">Semua pengumuman</a></p>`);
  }

  mm = /^\/tentang\/([a-z0-9-]{1,60})$/.exec(p);
  if (mm) {
    const h = await env.DB.prepare("SELECT * FROM halaman WHERE slug = ? AND status = 'Terbit'").bind(mm[1]).first();
    if (!h) { return halaman(j, 'Tidak ditemukan', '<h1>Halaman tidak ditemukan</h1>', '', 404); }
    return halaman(j, h.nama, `<h1>${esc(h.nama)}</h1><p class="abstrak">${esc(h.isi)}</p>`);
  }

  if (p === '/arsip') {
    const { results } = await env.DB.prepare("SELECT t.*, (SELECT COUNT(*) FROM artikel a WHERE a.terbitan_id = t.id AND a.status = 'Terbit') n FROM terbitan t WHERE t.status = 'Terbit' ORDER BY t.tahun DESC, t.volume DESC, t.nomor DESC").all();
    const isi = '<h1>Arsip</h1>' + (results.map((t) => `<div class="kartu"><h3><a href="/terbitan/${t.id}">${esc(t.nama)}</a></h3><div class="meta">${esc(t.tgl)} &middot; ${t.n} artikel</div></div>`).join('') || '<p class="meta">Belum ada terbitan.</p>');
    return halaman(j, 'Arsip', isi);
  }

  mm = /^\/terbitan\/(\d{1,12})$/.exec(p);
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

  if (p === '/buku') {
    const { results } = await env.DB.prepare(`${SELECT_BUKU} ORDER BY k.tahun DESC, k.id DESC LIMIT 200`).all();
    const { results: sr } = await env.DB.prepare("SELECT s.*, (SELECT COUNT(*) FROM katalog k WHERE k.seri_id = s.id AND k.status = 'Terbit') n FROM seri s WHERE s.status = 'Aktif' ORDER BY s.nama").all();
    const seri = sr.filter((x) => x.n > 0).map((x) => `<a href="/seri/${x.id}">${esc(x.nama)}</a> (${x.n})`).join(' &middot; ');
    return halaman(j, 'Buku', `<h1>Katalog Buku</h1>${seri ? `<p class="meta">Seri: ${seri}</p>` : ''}${results.map(kartuBuku).join('') || '<p class="meta">Belum ada buku terbit.</p>'}`);
  }

  mm = /^\/seri\/(\d{1,12})$/.exec(p);
  if (mm) {
    const sr = await env.DB.prepare("SELECT * FROM seri WHERE id = ? AND status = 'Aktif'").bind(Number(mm[1])).first();
    if (!sr) { return halaman(j, 'Tidak ditemukan', '<h1>Seri tidak ditemukan</h1>', '', 404); }
    const { results } = await env.DB.prepare(`${SELECT_BUKU} AND k.seri_id = ? ORDER BY k.tahun DESC, k.id DESC`).bind(sr.id).all();
    return halaman(j, sr.nama, `<h1>${esc(sr.nama)}</h1>${sr.issn ? `<div class="meta">ISSN ${esc(sr.issn)}</div>` : ''}${results.map(kartuBuku).join('') || '<p class="meta">Belum ada buku.</p>'}`);
  }

  mm = /^\/buku\/(\d{1,12})$/.exec(p);
  if (mm) {
    const b = await env.DB.prepare(`${SELECT_BUKU} AND k.id = ?`).bind(Number(mm[1])).first();
    if (!b) { return halaman(j, 'Tidak ditemukan', '<h1>Buku tidak ditemukan</h1>', '', 404); }
    const bab = b.monograf_id ? (await env.DB.prepare("SELECT * FROM bab WHERE monograf_id = ? AND status = 'Aktif' ORDER BY COALESCE(urutan, 9999), id").bind(b.monograf_id).all()).results : [];
    const isi = `<h1>${esc(b.nama)}</h1>${b.subjudul ? `<div class="meta">${esc(b.subjudul)}</div>` : ''}<div class="meta">${esc(b.penulis)}</div>
<p class="meta">${b.seri_nama ? `<a class="lencana" href="/seri/${b.seri_id}">${esc(b.seri_nama)}</a> ` : ''}<span class="lencana">${esc(b.format)}</span>${b.penerbit ? ' ' + esc(b.penerbit) : ''}${b.tahun ? ' &middot; ' + esc(b.tahun) : ''}${b.halaman ? ' &middot; ' + esc(b.halaman) + ' hlm.' : ''}</p>
${b.isbn ? `<p class="meta">ISBN: ${esc(b.isbn)}</p>` : ''}${b.harga ? `<p class="meta">Harga: ${esc(rupiah(b.harga))}</p>` : ''}
${b.pdf ? `<p><a class="tombol" href="${esc(b.pdf)}" rel="noopener">Unduh / baca</a></p>` : ''}
<h2>Abstrak</h2><p class="abstrak">${esc(b.abstrak) || '<span class="meta">Tidak ada abstrak.</span>'}</p>
${bab.length ? `<h2>Daftar isi</h2><ol>${bab.map((x) => `<li>${esc(x.nama)}${x.penulis ? ' <span class="meta">&mdash; ' + esc(x.penulis) + '</span>' : ''}${x.halaman ? ' <span class="meta">hlm. ' + esc(x.halaman) + '</span>' : ''}</li>`).join('')}</ol>` : ''}
${b.kata_kunci ? `<p class="meta">Kata kunci: ${esc(b.kata_kunci)}</p>` : ''}`;
    return halaman(j, b.nama, isi, metaBuku(j, b, url.origin));
  }

  if (p === '/cari') {
    const q = (url.searchParams.get('q') || '').trim().slice(0, 100);
    let isi = `<h1>Pencarian</h1><form class="cari" action="/cari" method="get"><input name="q" type="search" value="${esc(q)}" aria-label="Kata kunci" maxlength="100" style="width:16rem"><button class="tombol">Cari</button></form>`;
    if (q) {
      const kata = '%' + likeEsc(q) + '%';
      const { results } = await env.DB.prepare(`${SELECT_ARTIKEL} AND (a.nama LIKE ?1 ESCAPE '\\' OR a.penulis LIKE ?1 ESCAPE '\\' OR a.kata_kunci LIKE ?1 ESCAPE '\\' OR a.abstrak LIKE ?1 ESCAPE '\\') ${urut} LIMIT 50`).bind(kata).all();
      const { results: bk } = await env.DB.prepare(`${SELECT_BUKU} AND (k.nama LIKE ?1 ESCAPE '\\' OR k.penulis LIKE ?1 ESCAPE '\\' OR k.kata_kunci LIKE ?1 ESCAPE '\\' OR k.abstrak LIKE ?1 ESCAPE '\\' OR k.isbn LIKE ?1 ESCAPE '\\') ORDER BY k.id DESC LIMIT 50`).bind(kata).all();
      isi += `<p class="meta">${results.length + bk.length} hasil untuk "${esc(q)}"</p>${results.map(kartuArtikel).join('')}${bk.map(kartuBuku).join('')}`;
    }
    return halaman(j, 'Pencarian', isi);
  }
  return null;
}
