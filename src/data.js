// data.js - akses data OJS: baca per peran, validasi, aturan tulis, dan alur editorial.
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
  jurnal: []
};

// ---------------------------------------------------------------- baca

// WHERE untuk tabel tb menurut peran; mengembalikan [sql, parameter]
function lingkup(tb, u) {
  const staf = adaStaf(u), penulis = u.peran === 'Penulis';
  const milikPenulis = 'naskah_id IN (SELECT id FROM naskah WHERE penulis_id = ?)';
  switch (tb) {
    case 'jurnal': case 'bagian': return ['1=1', []];
    case 'pengguna': return staf ? ['1=1', []] : ["(id = ? OR peran IN ('Admin','Editor'))", [u.id]];
    case 'terbitan': return staf ? ['1=1', []] : ["status = 'Terbit'", []];
    case 'naskah':
      if (staf) { return ['1=1', []]; }
      return penulis ? ['penulis_id = ?', [u.id]] : ["id IN (SELECT naskah_id FROM penugasan WHERE reviewer_id = ? AND status <> 'Ditolak')", [u.id]];
    case 'penugasan':
      if (staf) { return ['1=1', []]; }
      return penulis ? ["status = 'Selesai' AND " + milikPenulis, [u.id]] : ['reviewer_id = ?', [u.id]];
    case 'diskusi':
      if (staf) { return ['1=1', []]; }
      return penulis ? [milikPenulis, [u.id]] : ['0=1', []];
    case 'artikel':
      return staf ? ['1=1', []] : ["status = 'Terbit' AND terbitan_id IN (SELECT id FROM terbitan WHERE status = 'Terbit')", []];
    default: throw new Galat('Tabel tidak dikenal', 404);
  }
}

// kosongkan kolom yang tidak boleh dilihat peran ini (review buta, catatan internal editor)
function bentuk(tb, u, r) {
  const staf = adaStaf(u);
  if (tb === 'pengguna' && !staf && r.id !== u.id) { r.email = ''; r.afiliasi = ''; r.keterangan = ''; }
  if (tb === 'naskah' && !staf) {
    r.keterangan = '';
    if (u.peran === 'Reviewer') { r.penulis_id = null; r.penulis_lain = ''; }
  }
  if (tb === 'penugasan' && !staf) {
    r.keterangan = '';
    if (u.peran === 'Penulis') { r.reviewer_id = null; r.komentar_editor = ''; }
  }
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

// ---------------------------------------------------------------- naskah dan alur editorial

// dari status -> ke status: peran ('staf' | 'penulis' = pemilik atau staf), pra = prasyarat, ronde = naikkan ronde
const ALUR = {
  'Diajukan': { 'Dalam Review': { peran: 'staf', pra: 'reviewer' }, 'Ditolak': { peran: 'staf' } },
  'Dalam Review': { 'Revisi': { peran: 'staf', pra: 'selesai' }, 'Diterima': { peran: 'staf', pra: 'selesai' }, 'Ditolak': { peran: 'staf' } },
  'Revisi': { 'Diajukan': { peran: 'penulis', ronde: 1 }, 'Ditolak': { peran: 'staf' } },
  'Diterima': { 'Terbit': { peran: 'staf', pra: 'terbitan' }, 'Revisi': { peran: 'staf' } },
  'Ditolak': { 'Diajukan': { peran: 'staf' } },
  'Terbit': { 'Diterima': { peran: 'staf' } }
};
const BOLEH_PENULIS = ['nama', 'penulis_lain', 'bagian_id', 'abstrak', 'kata_kunci', 'tautan'];
const BOLEH_STAF = [...BOLEH_PENULIS, 'penulis_id', 'terbitan_id', 'keterangan', 'tgl'];

async function efekTerbit(env, naskah, m) {
  const tb = await ambil(env, 'terbitan', m.terbitan_id);
  if (!tb) { throw new Galat('Terbitan tidak ditemukan'); }
  const pg = naskah.penulis_id ? await ambil(env, 'pengguna', naskah.penulis_id) : null;
  const penulis = [pg && pg.nama, ...String(m.penulis_lain || '').split(/[;\n]/).map((s) => s.trim())].filter(Boolean).join('; ');
  const f = { nama: m.nama, naskah_id: naskah.id, terbitan_id: m.terbitan_id, bagian_id: m.bagian_id ?? null, penulis, abstrak: m.abstrak || '', kata_kunci: m.kata_kunci || '', tgl: tb.tgl || hariIni(), status: 'Terbit' };
  const ada = await env.DB.prepare('SELECT id FROM artikel WHERE naskah_id = ?').bind(naskah.id).first();
  return ada ? [stUpdate(env, 'artikel', ada.id, f)] : [stInsert(env, 'artikel', { ...f, kode: 'A-' + (naskah.nomor || naskah.id) })];
}

ATURAN.naskah = {
  async buat(c) {
    const staf = adaStaf(c.u);
    if (!staf && c.u.peran !== 'Penulis') { throw new Galat('Hanya penulis atau editor yang dapat mengirim naskah', 403); }
    const o = bersihkan('naskah', c.data);
    if (!o.nama) { throw new Galat('Judul naskah wajib diisi'); }
    const penulis = staf ? o.penulis_id : c.u.id;
    if (!penulis) { throw new Galat('Pilih penulis naskah'); }
    const isi = {
      nomor: '', tgl: hariIni(), nama: o.nama, penulis_id: penulis, penulis_lain: o.penulis_lain ?? '', bagian_id: o.bagian_id ?? null,
      abstrak: o.abstrak ?? '', kata_kunci: o.kata_kunci ?? '', tautan: o.tautan ?? '', ronde: 1, status: 'Diajukan'
    };
    if (staf && o.keterangan) { isi.keterangan = o.keterangan; }
    await cekRef(c.env, 'naskah', isi);
    await c.env.DB.batch([
      stInsert(c.env, 'naskah', isi),
      c.env.DB.prepare("UPDATE naskah SET nomor = 'NS-' || substr(tgl, 1, 4) || '-' || printf('%04d', id) WHERE id = last_insert_rowid()")
    ]);
  },

  async ubah(c) {
    const lama = await ambilAda(c.env, 'naskah', c.id);
    const staf = adaStaf(c.u), pemilik = c.u.peran === 'Penulis' && lama.penulis_id === c.u.id;
    if (!staf && !pemilik) { throw new Galat('Anda tidak berhak mengubah naskah ini', 403); }
    const o = bersihkan('naskah', c.data);
    const stmts = [], ubahan = {};

    if (!staf && !['Diajukan', 'Revisi'].includes(lama.status)) {
      throw new Galat('Naskah yang sedang diproses editor tidak dapat diubah penulis', 403);
    }
    for (const k of staf ? BOLEH_STAF : BOLEH_PENULIS) { if (k in o && o[k] !== lama[k]) { ubahan[k] = o[k]; } }
    if ('nama' in ubahan && !ubahan.nama) { throw new Galat('Judul naskah wajib diisi'); }
    if ('penulis_id' in ubahan && !ubahan.penulis_id) { throw new Galat('Penulis wajib dipilih'); }
    if ('tgl' in ubahan && !ubahan.tgl) { delete ubahan.tgl; }
    await cekRef(c.env, 'naskah', ubahan);

    const m = { ...lama, ...ubahan };
    const ke = o.status && o.status !== lama.status ? o.status : null;
    if (ke) {
      const t = (ALUR[lama.status] || {})[ke];
      if (!t) { throw new Galat(`Status tidak dapat diubah dari ${lama.status} ke ${ke}`); }
      if (t.peran === 'staf' ? !staf : !(staf || pemilik)) { throw new Galat('Anda tidak berhak melakukan perubahan status ini', 403); }
      if (t.pra === 'reviewer' && !(await jumlah(c.env, "SELECT COUNT(*) n FROM penugasan WHERE naskah_id = ? AND ronde = ? AND status <> 'Ditolak'", lama.id, lama.ronde))) {
        throw new Galat('Tugaskan minimal satu reviewer pada ronde ini sebelum memulai review');
      }
      if (t.pra === 'selesai' && !(await jumlah(c.env, "SELECT COUNT(*) n FROM penugasan WHERE naskah_id = ? AND ronde = ? AND status = 'Selesai'", lama.id, lama.ronde))) {
        throw new Galat('Belum ada review yang selesai pada ronde ini');
      }
      if (t.pra === 'terbitan' && !m.terbitan_id) { throw new Galat('Pilih terbitan pada naskah sebelum menerbitkan'); }
      ubahan.status = ke;
      if (t.ronde) { ubahan.ronde = lama.ronde + 1; }
      if (ke === 'Terbit') { stmts.push(...(await efekTerbit(c.env, lama, m))); }
      if (lama.status === 'Terbit') { stmts.push(c.env.DB.prepare("UPDATE artikel SET status = 'Draft' WHERE naskah_id = ?").bind(lama.id)); }
    }
    if (Object.keys(ubahan).length) { stmts.unshift(stUpdate(c.env, 'naskah', lama.id, ubahan)); }
    await jalankan(c.env, stmts);
  },

  async hapus(c) {
    const lama = await ambilAda(c.env, 'naskah', c.id);
    const staf = adaStaf(c.u), pemilik = c.u.peran === 'Penulis' && lama.penulis_id === c.u.id;
    if (!staf && !(pemilik && lama.status === 'Diajukan')) { throw new Galat('Anda tidak berhak menghapus naskah ini', 403); }
    await jalankan(c.env, [stHapus(c.env, 'naskah', lama.id)]);
  }
};

// ---------------------------------------------------------------- penugasan reviewer

const KOMPLETKAN_REVIEW = ['rekomendasi', 'komentar', 'komentar_editor'];

ATURAN.penugasan = {
  async buat(c) {
    perluStaf(c.u, 'Hanya editor atau admin yang dapat menugaskan reviewer');
    const o = bersihkan('penugasan', c.data);
    if (!o.naskah_id || !o.reviewer_id) { throw new Galat('Naskah dan reviewer wajib dipilih'); }
    const n = await ambil(c.env, 'naskah', o.naskah_id);
    if (!n) { throw new Galat('Naskah tidak ditemukan'); }
    if (!['Diajukan', 'Dalam Review'].includes(n.status)) { throw new Galat('Reviewer hanya dapat ditugaskan saat naskah Diajukan atau Dalam Review'); }
    const r = await ambil(c.env, 'pengguna', o.reviewer_id);
    if (!r || r.peran !== 'Reviewer' || r.status !== 'Aktif') { throw new Galat('Pilih pengguna aktif yang berperan Reviewer'); }
    if (r.id === n.penulis_id) { throw new Galat('Penulis tidak dapat mereview naskahnya sendiri'); }
    const isi = {
      naskah_id: n.id, reviewer_id: r.id, nama: o.nama || `Review ronde ${n.ronde}`, ronde: n.ronde, tgl: hariIni(),
      tenggat: o.tenggat ?? '', rekomendasi: 'Belum', komentar: '', komentar_editor: '', status: 'Ditugaskan', keterangan: o.keterangan ?? ''
    };
    await jalankan(c.env, [stInsert(c.env, 'penugasan', isi)]);
  },

  async ubah(c) {
    const lama = await ambilAda(c.env, 'penugasan', c.id);
    const o = bersihkan('penugasan', c.data);
    const ubahan = {};
    if (adaStaf(c.u)) {
      for (const k of ['nama', 'tenggat', 'status', 'rekomendasi', 'komentar', 'komentar_editor', 'keterangan']) { if (k in o && o[k] !== lama[k]) { ubahan[k] = o[k]; } }
    } else if (c.u.peran === 'Reviewer' && lama.reviewer_id === c.u.id) {
      const n = await ambil(c.env, 'naskah', lama.naskah_id);
      if (!n || n.status !== 'Dalam Review') { throw new Galat('Naskah tidak sedang dalam tahap review'); }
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
    await jalankan(c.env, Object.keys(ubahan).length ? [stUpdate(c.env, 'penugasan', c.id, ubahan)] : []);
  },

  async hapus(c) {
    perluStaf(c.u, 'Hanya editor atau admin yang dapat menghapus penugasan');
    await ambilAda(c.env, 'penugasan', c.id);
    await jalankan(c.env, [stHapus(c.env, 'penugasan', c.id)]);
  }
};

// ---------------------------------------------------------------- diskusi editorial

async function bolehDiskusi(env, u, naskahId) {
  if (adaStaf(u)) { return; }
  const n = await ambil(env, 'naskah', naskahId);
  if (!(u.peran === 'Penulis' && n && n.penulis_id === u.id)) { throw new Galat('Anda tidak berhak pada diskusi naskah ini', 403); }
}

ATURAN.diskusi = {
  async buat(c) {
    const o = bersihkan('diskusi', c.data);
    if (!o.naskah_id) { throw new Galat('Naskah wajib dipilih'); }
    if (!(await ambil(c.env, 'naskah', o.naskah_id))) { throw new Galat('Naskah tidak ditemukan'); }
    await bolehDiskusi(c.env, c.u, o.naskah_id);
    if (!o.pesan) { throw new Galat('Pesan wajib diisi'); }
    await jalankan(c.env, [stInsert(c.env, 'diskusi', { naskah_id: o.naskah_id, nama: o.nama || 'Diskusi', pengguna_id: c.u.id, tgl: hariIni(), pesan: o.pesan, keterangan: '' })]);
  },
  async ubah(c) {
    const lama = await ambilAda(c.env, 'diskusi', c.id);
    if (!(lama.pengguna_id === c.u.id || c.u.peran === 'Admin')) { throw new Galat('Hanya pengirim pesan atau admin yang dapat mengubahnya', 403); }
    const o = bersihkan('diskusi', c.data);
    const ubahan = {};
    for (const k of ['nama', 'pesan']) { if (k in o && o[k] !== lama[k]) { ubahan[k] = o[k]; } }
    if ('pesan' in ubahan && !ubahan.pesan) { throw new Galat('Pesan wajib diisi'); }
    await jalankan(c.env, Object.keys(ubahan).length ? [stUpdate(c.env, 'diskusi', c.id, ubahan)] : []);
  },
  async hapus(c) {
    const lama = await ambilAda(c.env, 'diskusi', c.id);
    if (!(lama.pengguna_id === c.u.id || c.u.peran === 'Admin')) { throw new Galat('Hanya pengirim pesan atau admin yang dapat menghapusnya', 403); }
    await jalankan(c.env, [stHapus(c.env, 'diskusi', c.id)]);
  }
};

// ---------------------------------------------------------------- pintu masuk tulis

function pesanBasisData(e) {
  const t = String(e && e.message);
  if (/UNIQUE constraint failed.*pengguna|pengguna_email/.test(t)) { return 'Email sudah dipakai pengguna lain'; }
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
