// data.js - akses data OJS dan OMP: baca per peran, validasi, aturan tulis, dan alur editorial.
// Semua keputusan hak akses ada di sini (server); menu dan form di peramban hanya kemudahan.
// Nama tabel dan kolom di SQL selalu berasal dari schema.js, tidak pernah dari masukan pengguna.

import { TABEL, DAFTAR } from './schema.js';
import { Galat, hariIni, tglValid } from './util.js';

const STAF = ['Admin', 'Editor'];
export const adaStaf = (u) => STAF.includes(u.peran);
const perluStaf = (u, msg = 'Hanya editor atau admin yang dapat melakukan ini') => { if (!adaStaf(u)) { throw new Galat(msg, 403); } };

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const URL_HTTP = /^https?:\/\/[^\s]+$/i;
const DOI = /^10\.\d{4,9}\/\S+$/;
const KOL = Object.fromEntries(DAFTAR.map((t) => [t, Object.fromEntries(TABEL[t].map((c) => [c.id, c]))]));

// tabel yang ikut dikirim ulang setelah menulis tabel tertentu (efek samping dan cascade)
const DEPENDEN = {
  naskah: ['penugasan', 'diskusi', 'artikel'],
  terbitan: ['artikel', 'naskah'],
  bagian: ['naskah', 'artikel'],
  pengguna: [],
  penugasan: [],
  diskusi: [],
  artikel: [],
  jurnal: [],
  seri: ['monograf', 'katalog'],
  monograf: ['telaah', 'diskusi_buku', 'bab', 'katalog'],
  telaah: [],
  diskusi_buku: [],
  bab: [],
  katalog: [],
  pengumuman: [],
  halaman: [],
  pengindeks: []
};

// ---------------------------------------------------------------- baca

// WHERE untuk tabel tb menurut peran; mengembalikan [sql, parameter]
function lingkup(tb, u) {
  const staf = adaStaf(u), penulis = u.peran === 'Penulis';
  const pt = PERAN_TABEL[tb];
  if (pt) {
    const [M, p] = pt;
    const milik = `${M.fk} IN (SELECT id FROM ${M.induk} WHERE penulis_id = ?)`;
    if (staf) { return ['1=1', []]; }
    if (p === 'induk') { return penulis ? ['penulis_id = ?', [u.id]] : [`id IN (SELECT ${M.fk} FROM ${M.tugas} WHERE reviewer_id = ? AND status <> 'Ditolak')`, [u.id]]; }
    if (p === 'tugas') { return penulis ? ["status = 'Selesai' AND " + milik, [u.id]] : ['reviewer_id = ?', [u.id]]; }
    return penulis ? [milik, [u.id]] : ['0=1', []];
  }
  switch (tb) {
    case 'jurnal': case 'bagian': case 'seri': return ['1=1', []];
    case 'pengguna': return staf ? ['1=1', []] : ["(id = ? OR peran IN ('Admin','Editor'))", [u.id]];
    case 'terbitan': return staf ? ['1=1', []] : ["status = 'Terbit'", []];
    case 'artikel':
      return staf ? ['1=1', []] : ["status = 'Terbit' AND terbitan_id IN (SELECT id FROM terbitan WHERE status = 'Terbit')", []];
    case 'katalog': case 'pengumuman': case 'halaman': return staf ? ['1=1', []] : ["status = 'Terbit'", []];
    case 'pengindeks': return staf ? ['1=1', []] : ["status = 'Aktif'", []];
    case 'bab':
      if (staf) { return ['1=1', []]; }
      return penulis ? ['monograf_id IN (SELECT id FROM monograf WHERE penulis_id = ?)', [u.id]]
        : ["monograf_id IN (SELECT monograf_id FROM telaah WHERE reviewer_id = ? AND status <> 'Ditolak')", [u.id]];
    default: throw new Galat('Tabel tidak dikenal', 404);
  }
}

// kosongkan kolom yang tidak boleh dilihat peran ini (review buta, catatan internal editor)
function bentuk(tb, u, r) {
  const staf = adaStaf(u);
  if (tb === 'pengguna' && !staf && r.id !== u.id) { r.email = ''; r.afiliasi = ''; r.keterangan = ''; }
  const pt = PERAN_TABEL[tb];
  if (pt && !staf) {
    r.keterangan = '';
    if (pt[1] === 'induk' && u.peran === 'Reviewer') { r.penulis_id = null; r.penulis_lain = ''; }
    if (pt[1] === 'tugas' && u.peran === 'Penulis') { r.reviewer_id = null; r.komentar_editor = ''; }
  }
  if (tb === 'bab' && !staf) { r.keterangan = ''; if (u.peran === 'Reviewer') { r.penulis = ''; } }
  if (['katalog', 'pengumuman', 'halaman', 'pengindeks'].includes(tb) && !staf) { r.keterangan = ''; }
  return r;
}

// null -> '' agar sama dengan konvensi kit (ref kosong = "")
function keluar(r) {
  const o = {};
  for (const k of Object.keys(r)) { o[k] = r[k] === null ? '' : r[k]; }
  return o;
}

export async function baca(env, tb, u) {
  const [w, p] = lingkup(tb, u);
  const { results } = await env.DB.prepare(`SELECT * FROM ${tb} WHERE ${w} ORDER BY id`).bind(...p).all();
  return results.map((r) => keluar(bentuk(tb, u, { ...r })));
}

export async function bacaSemua(env, u) {
  const dataset = {};
  for (const tb of DAFTAR) { dataset[tb] = { data: await baca(env, tb, u) }; }
  return dataset;
}

// ---------------------------------------------------------------- validasi

function bersihkan(tb, data) {
  const o = {};
  for (const c of TABEL[tb]) {
    if (c.id === 'id' || !(c.id in data)) { continue; }
    let v = data[c.id];
    v = v === null || v === undefined ? '' : typeof v === 'string' ? v.trim() : String(v);
    switch (c.tipe) {
      case 'number': case 'rp':
        if (v === '') { o[c.id] = null; break; }
        if (!/^-?\d{1,12}$/.test(v)) { throw new Galat(`Kolom ${c.id} harus bilangan bulat`); }
        o[c.id] = parseInt(v, 10); break;
      case 'ref':
        if (v === '') { o[c.id] = null; break; }
        if (!/^\d{1,12}$/.test(v)) { throw new Galat(`Kolom ${c.id} tidak valid`); }
        o[c.id] = parseInt(v, 10); break;
      case 'date':
        if (v !== '' && !tglValid(v)) { throw new Galat(`Kolom ${c.id} harus tanggal YYYY-MM-DD`); }
        o[c.id] = v; break;
      case 'option': // kosong = tidak diisi: pada tambah dipakai bawaan database, pada ubah tidak berubah
        if (v === '') { break; }
        if (!c.arr.split(',').includes(v)) { throw new Galat(`Nilai kolom ${c.id} tidak valid`); }
        o[c.id] = v; break;
      default: {
        const maks = c.tipe === 'textarea' ? 20000 : 500;
        if (v.length > maks) { throw new Galat(`Kolom ${c.id} terlalu panjang (maksimal ${maks} karakter)`); }
        o[c.id] = v;
      }
    }
  }
  if (o.email) { o.email = o.email.toLowerCase(); if (!EMAIL.test(o.email)) { throw new Galat('Format email tidak valid'); } }
  for (const k of ['tautan', 'pdf']) { if (o[k] && !URL_HTTP.test(o[k])) { throw new Galat(`Kolom ${k} harus alamat http(s)://`); } }
  if (o.doi && !DOI.test(o.doi)) { throw new Galat('DOI harus berbentuk 10.xxxx/...'); }
  return o;
}

async function cekRef(env, tb, o) {
  for (const c of TABEL[tb]) {
    if (c.tipe === 'ref' && o[c.id] !== undefined && o[c.id] !== null) {
      const r = await env.DB.prepare(`SELECT id FROM ${c.arr} WHERE id = ?`).bind(o[c.id]).first();
      if (!r) { throw new Galat(`Data rujukan untuk ${c.id} tidak ditemukan`); }
    }
  }
}

// ---------------------------------------------------------------- SQL pembantu

const stInsert = (env, tb, o) => {
  const k = Object.keys(o);
  return env.DB.prepare(`INSERT INTO ${tb} (${k.join(', ')}) VALUES (${k.map(() => '?').join(', ')})`).bind(...k.map((x) => o[x]));
};
const stUpdate = (env, tb, id, o) => {
  const k = Object.keys(o);
  return env.DB.prepare(`UPDATE ${tb} SET ${k.map((x) => x + ' = ?').join(', ')} WHERE id = ?`).bind(...k.map((x) => o[x]), id);
};
const stHapus = (env, tb, id) => env.DB.prepare(`DELETE FROM ${tb} WHERE id = ?`).bind(id);
const ambil = (env, tb, id) => env.DB.prepare(`SELECT * FROM ${tb} WHERE id = ?`).bind(id).first();
async function ambilAda(env, tb, id) {
  const r = await ambil(env, tb, id);
  if (!r) { throw new Galat('Data tidak ditemukan', 404); }
  return r;
}
const jumlah = async (env, sql, ...p) => (await env.DB.prepare(sql).bind(...p).first()).n;
const jalankan = (env, stmts) => (stmts.length ? env.DB.batch(stmts) : null);

// ---------------------------------------------------------------- aturan umum staf (bagian, terbitan, artikel)

function crudStaf(tb, lengkapi = async () => { }) {
  return {
    async buat(c) {
      perluStaf(c.u);
      const o = bersihkan(tb, c.data);
      await lengkapi(c, o, null);
      await cekRef(c.env, tb, o);
      await jalankan(c.env, [stInsert(c.env, tb, o)]);
    },
    async ubah(c) {
      perluStaf(c.u);
      const lama = await ambilAda(c.env, tb, c.id);
      const o = bersihkan(tb, c.data);
      await lengkapi(c, o, lama);
      await cekRef(c.env, tb, o);
      await jalankan(c.env, Object.keys(o).length ? [stUpdate(c.env, tb, c.id, o)] : []);
    },
    async hapus(c) {
      perluStaf(c.u);
      await ambilAda(c.env, tb, c.id);
      await jalankan(c.env, [stHapus(c.env, tb, c.id)]);
    }
  };
}

const wajibNama = (pesan) => async (c, o, lama) => {
  const nama = 'nama' in o ? o.nama : lama ? lama.nama : '';
  if (!nama) { throw new Galat(pesan); }
};

const ATURAN = {};

ATURAN.bagian = crudStaf('bagian', wajibNama('Nama bagian wajib diisi'));

ATURAN.pengumuman = crudStaf('pengumuman', async (c, o, lama) => {
  const m = { ...(lama || {}), ...o };
  if (!m.nama) { throw new Galat('Judul pengumuman wajib diisi'); }
  if (!m.tgl) { o.tgl = hariIni(); }
});

ATURAN.halaman = crudStaf('halaman', async (c, o, lama) => {
  const m = { ...(lama || {}), ...o };
  if (!m.nama) { throw new Galat('Judul halaman wajib diisi'); }
  if (!/^[a-z0-9-]{1,60}$/.test(m.slug || '')) { throw new Galat('Slug wajib diisi: huruf kecil, angka, dan tanda hubung (maksimal 60 karakter)'); }
  if (await c.env.DB.prepare('SELECT id FROM halaman WHERE slug = ? AND id <> ?').bind(m.slug, lama ? lama.id : 0).first()) { throw new Galat('Slug sudah dipakai halaman lain'); }
});

ATURAN.pengindeks = crudStaf('pengindeks', wajibNama('Nama pengindeks wajib diisi'));

ATURAN.terbitan = crudStaf('terbitan', async (c, o, lama) => {
  const m = { ...(lama || {}), ...o };
  if (!m.nama) {
    if (m.volume == null || m.nomor == null || m.tahun == null) { throw new Galat('Isi nama terbitan, atau volume, nomor, dan tahun'); }
    o.nama = `Vol. ${m.volume} No. ${m.nomor} (${m.tahun})`;
  }
  if (!m.kode && m.volume != null && m.nomor != null) { o.kode = `V${m.volume}N${m.nomor}`; }
});

ATURAN.artikel = crudStaf('artikel', async (c, o, lama) => {
  const m = { ...(lama || {}), ...o };
  if (!m.nama) { throw new Galat('Judul artikel wajib diisi'); }
  if (m.status === 'Terbit' && !m.terbitan_id) { throw new Galat('Artikel terbit harus punya terbitan'); }
});

ATURAN.jurnal = {
  async buat() { throw new Galat('Pengaturan jurnal hanya diubah, tidak ditambah', 403); },
  async hapus() { throw new Galat('Pengaturan jurnal tidak dapat dihapus', 403); },
  async ubah(c) {
    if (c.u.peran !== 'Admin') { throw new Galat('Hanya admin yang dapat mengubah pengaturan jurnal', 403); }
    await ambilAda(c.env, 'jurnal', c.id);
    const o = bersihkan('jurnal', c.data);
    if ('nama' in o && !o.nama) { throw new Galat('Nama jurnal wajib diisi'); }
    await jalankan(c.env, Object.keys(o).length ? [stUpdate(c.env, 'jurnal', c.id, o)] : []);
  }
};

// ---------------------------------------------------------------- pengguna

ATURAN.pengguna = {
  async buat() { throw new Galat('Pengguna mendaftar sendiri lewat halaman Daftar; admin mengatur peran sesudahnya.', 403); },
  async ubah(c) {
    const lama = await ambilAda(c.env, 'pengguna', c.id);
    const admin = c.u.peran === 'Admin', diri = lama.id === c.u.id;
    if (!admin && !diri) { throw new Galat('Anda tidak berhak mengubah pengguna ini', 403); }
    const o = bersihkan('pengguna', c.data);
    const boleh = admin ? ['nama', 'email', 'afiliasi', 'peran', 'status', 'keterangan'] : ['nama', 'afiliasi'];
    const ubahan = {};
    for (const k of boleh) { if (k in o && o[k] !== lama[k]) { ubahan[k] = o[k]; } }
    if (diri && ('peran' in ubahan || 'status' in ubahan)) { throw new Galat('Peran dan status akun sendiri tidak dapat diubah', 403); }
    if ('nama' in ubahan && ubahan.nama.length < 2) { throw new Galat('Nama minimal 2 karakter'); }
    if ('email' in ubahan && !ubahan.email) { throw new Galat('Email wajib diisi'); }
    await jalankan(c.env, Object.keys(ubahan).length ? [stUpdate(c.env, 'pengguna', c.id, ubahan)] : []);
  },
  async hapus(c) {
    if (c.u.peran !== 'Admin') { throw new Galat('Hanya admin yang dapat menghapus pengguna', 403); }
    if (c.id === c.u.id) { throw new Galat('Akun sendiri tidak dapat dihapus', 403); }
    await ambilAda(c.env, 'pengguna', c.id);
    await jalankan(c.env, [stHapus(c.env, 'pengguna', c.id)]);
  }
};

// ---------------------------------------------------------------- modul editorial (naskah jurnal dan monograf buku)
// Satu pabrik aturan dipakai dua kali: OJS (naskah, penugasan, diskusi) dan OMP (monograf, telaah, diskusi_buku).
// alur: dari status -> ke status: peran ('staf' | 'penulis' = pemilik atau staf), pra = prasyarat, ronde = naikkan ronde

const ALUR_OJS = {
  'Diajukan': { 'Dalam Review': { peran: 'staf', pra: 'reviewer' }, 'Ditolak': { peran: 'staf' } },
  'Dalam Review': { 'Revisi': { peran: 'staf', pra: 'selesai' }, 'Diterima': { peran: 'staf', pra: 'selesai' }, 'Ditolak': { peran: 'staf' } },
  'Revisi': { 'Diajukan': { peran: 'penulis', ronde: 1 }, 'Ditolak': { peran: 'staf' } },
  'Diterima': { 'Terbit': { peran: 'staf', pra: 'terbitan' }, 'Revisi': { peran: 'staf' } },
  'Ditolak': { 'Diajukan': { peran: 'staf' } },
  'Terbit': { 'Diterima': { peran: 'staf' } }
};
const ALUR_OMP = {
  'Diajukan': { 'Dalam Review': { peran: 'staf', pra: 'reviewer' }, 'Ditolak': { peran: 'staf' } },
  'Dalam Review': { 'Revisi': { peran: 'staf', pra: 'selesai' }, 'Diterima': { peran: 'staf', pra: 'selesai' }, 'Ditolak': { peran: 'staf' } },
  'Revisi': { 'Diajukan': { peran: 'penulis', ronde: 1 }, 'Ditolak': { peran: 'staf' } },
  'Diterima': { 'Produksi': { peran: 'staf' }, 'Revisi': { peran: 'staf' } },
  'Produksi': { 'Terbit': { peran: 'staf' }, 'Diterima': { peran: 'staf' } },
  'Ditolak': { 'Diajukan': { peran: 'staf' } },
  'Terbit': { 'Produksi': { peran: 'staf' } }
};

const penulisGabung = async (env, induk, m) => {
  const pg = induk.penulis_id ? await ambil(env, 'pengguna', induk.penulis_id) : null;
  return [pg && pg.nama, ...String(m.penulis_lain || '').split(/[;\n]/).map((s) => s.trim())].filter(Boolean).join('; ');
};

async function efekTerbitArtikel(env, naskah, m) {
  const tb = await ambil(env, 'terbitan', m.terbitan_id);
  if (!tb) { throw new Galat('Terbitan tidak ditemukan'); }
  const f = { nama: m.nama, naskah_id: naskah.id, terbitan_id: m.terbitan_id, bagian_id: m.bagian_id ?? null, penulis: await penulisGabung(env, naskah, m), abstrak: m.abstrak || '', kata_kunci: m.kata_kunci || '', tgl: tb.tgl || hariIni(), status: 'Terbit' };
  const ada = await env.DB.prepare('SELECT id FROM artikel WHERE naskah_id = ?').bind(naskah.id).first();
  return ada ? [stUpdate(env, 'artikel', ada.id, f)] : [stInsert(env, 'artikel', { ...f, kode: 'A-' + (naskah.nomor || naskah.id) })];
}

async function efekTerbitKatalog(env, mono, m) {
  const f = { nama: m.nama, monograf_id: mono.id, seri_id: m.seri_id ?? null, penulis: await penulisGabung(env, mono, m), abstrak: m.abstrak || '', kata_kunci: m.kata_kunci || '', status: 'Terbit' };
  const ada = await env.DB.prepare('SELECT id FROM katalog WHERE monograf_id = ?').bind(mono.id).first();
  if (ada) { return [stUpdate(env, 'katalog', ada.id, f)]; }
  const jr = await env.DB.prepare('SELECT penerbit FROM jurnal ORDER BY id LIMIT 1').first();
  const tgl = hariIni();
  return [stInsert(env, 'katalog', { ...f, kode: 'B-' + (mono.nomor || mono.id), penerbit: (jr && jr.penerbit) || '', tahun: parseInt(tgl.slice(0, 4), 10), tgl, format: 'Cetak' })];
}

const MODUL = {
  ojs: {
    induk: 'naskah', tugas: 'penugasan', diskusi: 'diskusi', fk: 'naskah_id', awalan: 'NS', label: 'naskah', Label: 'Naskah', alur: ALUR_OJS,
    penulis: ['nama', 'penulis_lain', 'bagian_id', 'abstrak', 'kata_kunci', 'tautan'], tambahStaf: ['penulis_id', 'terbitan_id', 'keterangan', 'tgl'],
    efekTerbit: efekTerbitArtikel, efekBatal: (env, id) => env.DB.prepare("UPDATE artikel SET status = 'Draft' WHERE naskah_id = ?").bind(id)
  },
  omp: {
    induk: 'monograf', tugas: 'telaah', diskusi: 'diskusi_buku', fk: 'monograf_id', awalan: 'MG', label: 'monograf', Label: 'Monograf', alur: ALUR_OMP,
    penulis: ['nama', 'subjudul', 'penulis_lain', 'seri_id', 'abstrak', 'kata_kunci', 'tautan'], tambahStaf: ['penulis_id', 'keterangan', 'tgl'],
    efekTerbit: efekTerbitKatalog, efekBatal: (env, id) => env.DB.prepare("UPDATE katalog SET status = 'Draft' WHERE monograf_id = ?").bind(id)
  }
};
// peran tiap tabel dalam modul: induk | tugas | diskusi
const PERAN_TABEL = {};
for (const m of Object.values(MODUL)) { PERAN_TABEL[m.induk] = [m, 'induk']; PERAN_TABEL[m.tugas] = [m, 'tugas']; PERAN_TABEL[m.diskusi] = [m, 'diskusi']; }

const KOMPLETKAN_REVIEW = ['rekomendasi', 'komentar', 'komentar_editor'];

function aturanInduk(M) {
  const tb = M.induk, L = M.Label;
  return {
    async buat(c) {
      const staf = adaStaf(c.u);
      if (!staf && c.u.peran !== 'Penulis') { throw new Galat(`Hanya penulis atau editor yang dapat mengirim ${M.label}`, 403); }
      const o = bersihkan(tb, c.data);
      if (!o.nama) { throw new Galat(`Judul ${M.label} wajib diisi`); }
      const penulis = staf ? o.penulis_id : c.u.id;
      if (!penulis) { throw new Galat(`Pilih penulis ${M.label}`); }
      const isi = { nomor: '', tgl: hariIni(), penulis_id: penulis, ronde: 1, status: 'Diajukan' };
      for (const k of M.penulis) { isi[k] = o[k] ?? (KOL[tb][k].tipe === 'ref' ? null : ''); }
      if (staf && o.keterangan) { isi.keterangan = o.keterangan; }
      await cekRef(c.env, tb, isi);
      await c.env.DB.batch([
        stInsert(c.env, tb, isi),
        c.env.DB.prepare(`UPDATE ${tb} SET nomor = '${M.awalan}-' || substr(tgl, 1, 4) || '-' || printf('%04d', id) WHERE id = last_insert_rowid()`)
      ]);
    },

    async ubah(c) {
      const lama = await ambilAda(c.env, tb, c.id);
      const staf = adaStaf(c.u), pemilik = c.u.peran === 'Penulis' && lama.penulis_id === c.u.id;
      if (!staf && !pemilik) { throw new Galat(`Anda tidak berhak mengubah ${M.label} ini`, 403); }
      const o = bersihkan(tb, c.data);
      const stmts = [], ubahan = {};
      if (!staf && !['Diajukan', 'Revisi'].includes(lama.status)) {
        throw new Galat(`${L} yang sedang diproses editor tidak dapat diubah penulis`, 403);
      }
      for (const k of staf ? [...M.penulis, ...M.tambahStaf] : M.penulis) { if (k in o && o[k] !== lama[k]) { ubahan[k] = o[k]; } }
      if ('nama' in ubahan && !ubahan.nama) { throw new Galat(`Judul ${M.label} wajib diisi`); }
      if ('penulis_id' in ubahan && !ubahan.penulis_id) { throw new Galat('Penulis wajib dipilih'); }
      if ('tgl' in ubahan && !ubahan.tgl) { delete ubahan.tgl; }
      await cekRef(c.env, tb, ubahan);

      const m = { ...lama, ...ubahan };
      const ke = o.status && o.status !== lama.status ? o.status : null;
      if (ke) {
        const t = (M.alur[lama.status] || {})[ke];
        if (!t) { throw new Galat(`Status tidak dapat diubah dari ${lama.status} ke ${ke}`); }
        if (t.peran === 'staf' ? !staf : !(staf || pemilik)) { throw new Galat('Anda tidak berhak melakukan perubahan status ini', 403); }
        if (t.pra === 'reviewer' && !(await jumlah(c.env, `SELECT COUNT(*) n FROM ${M.tugas} WHERE ${M.fk} = ? AND ronde = ? AND status <> 'Ditolak'`, lama.id, lama.ronde))) {
          throw new Galat('Tugaskan minimal satu reviewer pada ronde ini sebelum memulai review');
        }
        if (t.pra === 'selesai' && !(await jumlah(c.env, `SELECT COUNT(*) n FROM ${M.tugas} WHERE ${M.fk} = ? AND ronde = ? AND status = 'Selesai'`, lama.id, lama.ronde))) {
          throw new Galat('Belum ada review yang selesai pada ronde ini');
        }
        if (t.pra === 'terbitan' && !m.terbitan_id) { throw new Galat('Pilih terbitan pada naskah sebelum menerbitkan'); }
        ubahan.status = ke;
        if (t.ronde) { ubahan.ronde = lama.ronde + 1; }
        if (ke === 'Terbit') { stmts.push(...(await M.efekTerbit(c.env, lama, m))); }
        if (lama.status === 'Terbit') { stmts.push(M.efekBatal(c.env, lama.id)); }
      }
      if (Object.keys(ubahan).length) { stmts.unshift(stUpdate(c.env, tb, lama.id, ubahan)); }
      await jalankan(c.env, stmts);
    },

    async hapus(c) {
      const lama = await ambilAda(c.env, tb, c.id);
      const staf = adaStaf(c.u), pemilik = c.u.peran === 'Penulis' && lama.penulis_id === c.u.id;
      if (!staf && !(pemilik && lama.status === 'Diajukan')) { throw new Galat(`Anda tidak berhak menghapus ${M.label} ini`, 403); }
      await jalankan(c.env, [stHapus(c.env, tb, lama.id)]);
    }
  };
}

function aturanTugas(M) {
  const tb = M.tugas, fk = M.fk, L = M.Label;
  return {
    async buat(c) {
      perluStaf(c.u, 'Hanya editor atau admin yang dapat menugaskan reviewer');
      const o = bersihkan(tb, c.data);
      if (!o[fk] || !o.reviewer_id) { throw new Galat(`${L} dan reviewer wajib dipilih`); }
      const n = await ambil(c.env, M.induk, o[fk]);
      if (!n) { throw new Galat(`${L} tidak ditemukan`); }
      if (!['Diajukan', 'Dalam Review'].includes(n.status)) { throw new Galat(`Reviewer hanya dapat ditugaskan saat ${M.label} Diajukan atau Dalam Review`); }
      const r = await ambil(c.env, 'pengguna', o.reviewer_id);
      if (!r || r.peran !== 'Reviewer' || r.status !== 'Aktif') { throw new Galat('Pilih pengguna aktif yang berperan Reviewer'); }
      if (r.id === n.penulis_id) { throw new Galat(`Penulis tidak dapat mereview ${M.label}nya sendiri`); }
      const isi = {
        [fk]: n.id, reviewer_id: r.id, nama: o.nama || `Review ronde ${n.ronde}`, ronde: n.ronde, tgl: hariIni(),
        tenggat: o.tenggat ?? '', rekomendasi: 'Belum', komentar: '', komentar_editor: '', status: 'Ditugaskan', keterangan: o.keterangan ?? ''
      };
      await jalankan(c.env, [stInsert(c.env, tb, isi)]);
    },

    async ubah(c) {
      const lama = await ambilAda(c.env, tb, c.id);
      const o = bersihkan(tb, c.data);
      const ubahan = {};
      if (adaStaf(c.u)) {
        for (const k of ['nama', 'tenggat', 'status', 'rekomendasi', 'komentar', 'komentar_editor', 'keterangan']) { if (k in o && o[k] !== lama[k]) { ubahan[k] = o[k]; } }
      } else if (c.u.peran === 'Reviewer' && lama.reviewer_id === c.u.id) {
        const n = await ambil(c.env, M.induk, lama[fk]);
        if (!n || n.status !== 'Dalam Review') { throw new Galat(`${L} tidak sedang dalam tahap review`); }
        if (['Selesai', 'Ditolak'].includes(lama.status)) { throw new Galat('Penugasan ini sudah ditutup'); }
        for (const k of [...KOMPLETKAN_REVIEW, 'status']) { if (k in o && o[k] !== lama[k]) { ubahan[k] = o[k]; } }
        const isi = KOMPLETKAN_REVIEW.some((k) => k in ubahan);
        if (isi && lama.status !== 'Diterima') { throw new Galat('Terima penugasan dahulu sebelum mengisi review'); }
        if ('status' in ubahan) {
          const ok = { 'Ditugaskan': ['Diterima', 'Ditolak'], 'Diterima': ['Selesai', 'Ditolak'] }[lama.status] || [];
          if (!ok.includes(ubahan.status)) { throw new Galat(`Status tidak dapat diubah dari ${lama.status} ke ${ubahan.status}`); }
          if (ubahan.status === 'Selesai') {
            const m = { ...lama, ...ubahan };
            if (m.rekomendasi === 'Belum' || !m.rekomendasi) { throw new Galat('Pilih rekomendasi sebelum menyelesaikan review'); }
            if (!String(m.komentar || '').trim()) { throw new Galat('Isi komentar untuk penulis sebelum menyelesaikan review'); }
          }
        }
      } else { throw new Galat('Anda tidak berhak mengubah penugasan ini', 403); }
      await jalankan(c.env, Object.keys(ubahan).length ? [stUpdate(c.env, tb, c.id, ubahan)] : []);
    },

    async hapus(c) {
      perluStaf(c.u, 'Hanya editor atau admin yang dapat menghapus penugasan');
      await ambilAda(c.env, tb, c.id);
      await jalankan(c.env, [stHapus(c.env, tb, c.id)]);
    }
  };
}

function aturanDiskusi(M) {
  const tb = M.diskusi, fk = M.fk, L = M.Label;
  async function boleh(env, u, indukId) {
    if (adaStaf(u)) { return; }
    const n = await ambil(env, M.induk, indukId);
    if (!(u.peran === 'Penulis' && n && n.penulis_id === u.id)) { throw new Galat(`Anda tidak berhak pada diskusi ${M.label} ini`, 403); }
  }
  return {
    async buat(c) {
      const o = bersihkan(tb, c.data);
      if (!o[fk]) { throw new Galat(`${L} wajib dipilih`); }
      if (!(await ambil(c.env, M.induk, o[fk]))) { throw new Galat(`${L} tidak ditemukan`); }
      await boleh(c.env, c.u, o[fk]);
      if (!o.pesan) { throw new Galat('Pesan wajib diisi'); }
      await jalankan(c.env, [stInsert(c.env, tb, { [fk]: o[fk], nama: o.nama || 'Diskusi', pengguna_id: c.u.id, tgl: hariIni(), pesan: o.pesan, keterangan: '' })]);
    },
    async ubah(c) {
      const lama = await ambilAda(c.env, tb, c.id);
      if (!(lama.pengguna_id === c.u.id || c.u.peran === 'Admin')) { throw new Galat('Hanya pengirim pesan atau admin yang dapat mengubahnya', 403); }
      const o = bersihkan(tb, c.data);
      const ubahan = {};
      for (const k of ['nama', 'pesan']) { if (k in o && o[k] !== lama[k]) { ubahan[k] = o[k]; } }
      if ('pesan' in ubahan && !ubahan.pesan) { throw new Galat('Pesan wajib diisi'); }
      await jalankan(c.env, Object.keys(ubahan).length ? [stUpdate(c.env, tb, c.id, ubahan)] : []);
    },
    async hapus(c) {
      const lama = await ambilAda(c.env, tb, c.id);
      if (!(lama.pengguna_id === c.u.id || c.u.peran === 'Admin')) { throw new Galat('Hanya pengirim pesan atau admin yang dapat menghapusnya', 403); }
      await jalankan(c.env, [stHapus(c.env, tb, c.id)]);
    }
  };
}

for (const M of Object.values(MODUL)) {
  ATURAN[M.induk] = aturanInduk(M);
  ATURAN[M.tugas] = aturanTugas(M);
  ATURAN[M.diskusi] = aturanDiskusi(M);
}

// ---------------------------------------------------------------- OMP: seri, bab, katalog

ATURAN.seri = crudStaf('seri', wajibNama('Nama seri wajib diisi'));

const ISBN = /^(?:\d{9}[\dXx]|\d{13})$/;
ATURAN.katalog = crudStaf('katalog', async (c, o, lama) => {
  const m = { ...(lama || {}), ...o };
  if (!m.nama) { throw new Galat('Judul buku wajib diisi'); }
  if (o.isbn && !ISBN.test(o.isbn.replace(/[-\s]/g, ''))) { throw new Galat('ISBN harus 10 atau 13 digit'); }
  if (o.tahun != null && (o.tahun < 1000 || o.tahun > 2999)) { throw new Galat('Tahun terbit tidak valid'); }
  if (o.harga != null && o.harga < 0) { throw new Galat('Harga tidak boleh negatif'); }
});

// bab: staf bebas; penulis pemilik hanya saat monograf Diajukan atau Revisi
async function bolehBab(env, u, monografId) {
  const mo = await ambil(env, 'monograf', monografId);
  if (!mo) { throw new Galat('Monograf tidak ditemukan'); }
  if (adaStaf(u)) { return mo; }
  if (!(u.peran === 'Penulis' && mo.penulis_id === u.id)) { throw new Galat('Anda tidak berhak mengubah bab monograf ini', 403); }
  if (!['Diajukan', 'Revisi'].includes(mo.status)) { throw new Galat('Monograf yang sedang diproses editor tidak dapat diubah penulis', 403); }
  return mo;
}
ATURAN.bab = {
  async buat(c) {
    const o = bersihkan('bab', c.data);
    if (!o.monograf_id) { throw new Galat('Monograf wajib dipilih'); }
    await bolehBab(c.env, c.u, o.monograf_id);
    if (!o.nama) { throw new Galat('Judul bab wajib diisi'); }
    await jalankan(c.env, [stInsert(c.env, 'bab', { monograf_id: o.monograf_id, urutan: o.urutan ?? null, nama: o.nama, penulis: o.penulis ?? '', halaman: o.halaman ?? '', keterangan: adaStaf(c.u) ? (o.keterangan ?? '') : '' })]);
  },
  async ubah(c) {
    const lama = await ambilAda(c.env, 'bab', c.id);
    await bolehBab(c.env, c.u, lama.monograf_id);
    const o = bersihkan('bab', c.data);
    const ubahan = {};
    for (const k of adaStaf(c.u) ? ['urutan', 'nama', 'penulis', 'halaman', 'status', 'keterangan'] : ['urutan', 'nama', 'penulis', 'halaman']) { if (k in o && o[k] !== lama[k]) { ubahan[k] = o[k]; } }
    if ('nama' in ubahan && !ubahan.nama) { throw new Galat('Judul bab wajib diisi'); }
    await jalankan(c.env, Object.keys(ubahan).length ? [stUpdate(c.env, 'bab', c.id, ubahan)] : []);
  },
  async hapus(c) {
    const lama = await ambilAda(c.env, 'bab', c.id);
    await bolehBab(c.env, c.u, lama.monograf_id);
    await jalankan(c.env, [stHapus(c.env, 'bab', lama.id)]);
  }
};

// ---------------------------------------------------------------- pintu masuk tulis

function pesanBasisData(e) {
  const t = String(e && e.message);
  if (/UNIQUE constraint failed.*pengguna|pengguna_email/.test(t)) { return 'Email sudah dipakai pengguna lain'; }
  if (/UNIQUE constraint failed.*telaah|telaah_unik/.test(t)) { return 'Reviewer ini sudah ditugaskan pada monograf dan ronde yang sama'; }
  if (/UNIQUE constraint failed.*katalog|katalog_monograf/.test(t)) { return 'Monograf ini sudah punya entri katalog'; }
  if (/UNIQUE constraint failed.*penugasan|penugasan_unik/.test(t)) { return 'Reviewer ini sudah ditugaskan pada naskah dan ronde yang sama'; }
  if (/UNIQUE constraint failed.*artikel|artikel_naskah/.test(t)) { return 'Naskah ini sudah punya artikel'; }
  if (/FOREIGN KEY constraint failed/.test(t)) { return 'Data masih dipakai data lain, atau data yang dirujuk tidak ada'; }
  if (/CHECK constraint failed/.test(t)) { return 'Ada nilai yang tidak valid'; }
  return '';
}

export async function proses(env, u, body) {
  const { t: tb, mod, data } = body || {};
  if (!TABEL[tb]) { throw new Galat('Tabel tidak dikenal', 404); }
  const aturan = ATURAN[tb];
  const idOk = (x) => { const n = Number(x); if (!Number.isInteger(n) || n < 1) { throw new Galat('ID tidak valid'); } return n; };
  try {
    if (mod === 'create') {
      await aturan.buat({ env, u, tb, data: data && typeof data === 'object' ? data : {} });
    } else if (mod === 'update') {
      await aturan.ubah({ env, u, tb, id: idOk(body.id), data: data && typeof data === 'object' ? data : {} });
    } else if (mod === 'delete') {
      const ids = String(body.id ?? '').split(',').map(idOk);
      if (!ids.length || ids.length > 100) { throw new Galat('Pilih 1 sampai 100 data'); }
      for (const id of ids) { await aturan.hapus({ env, u, tb, id }); }
    } else { throw new Galat('Aksi tidak dikenal'); }
  } catch (e) {
    const p = e instanceof Galat ? '' : pesanBasisData(e);
    if (p) { throw new Galat(p, 409); }
    throw e;
  }
  const extra = {};
  for (const t2 of DEPENDEN[tb]) { extra[t2] = await baca(env, t2, u); }
  return { status: true, tb, data: await baca(env, tb, u), extra };
}
