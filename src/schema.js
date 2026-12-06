// schema.js - sumber tunggal skema tabel OJS.
// Dipakai server (validasi dan SQL) dan scripts/gen-data.mjs (menulis public/app/ojs.data.js untuk DonatJS Kit).
// Format spesifikasi sama dengan helper _T di kit (kolom:tipe:arr|...); parse() meniru _T agar server dan peramban
// memakai daftar kolom yang persis sama. Migrasi D1 (migrations/0001_awal.sql) harus cocok; test/skema.test.js memeriksanya.

export const SPEC = {
  jurnal: 'kode|nama|singkatan|issn|penerbit|status:option:Aktif,Nonaktif',
  bagian: 'kode|nama|status:option:Aktif,Nonaktif',
  pengguna: 'nama|email|afiliasi|peran:option:Admin,Editor,Reviewer,Penulis|status:option:Aktif,Nonaktif',
  terbitan: 'kode|nama|volume:number|nomor:number|tahun:number|tgl:date|status:option:Draft,Terbit',
  naskah: 'nomor|tgl:date|nama|penulis_id:ref:pengguna|penulis_lain|bagian_id:ref:bagian|abstrak:textarea|kata_kunci|tautan|ronde:number|terbitan_id:ref:terbitan|status:option:Diajukan,Dalam Review,Revisi,Diterima,Ditolak,Terbit',
  penugasan: 'naskah_id:ref:naskah|reviewer_id:ref:pengguna|ronde:number|tgl:date|tenggat:date|rekomendasi:option:Belum,Terima,Revisi Minor,Revisi Mayor,Tolak|komentar:textarea|komentar_editor:textarea|status:option:Ditugaskan,Diterima,Selesai,Ditolak',
  diskusi: 'naskah_id:ref:naskah|pengguna_id:ref:pengguna|tgl:date|pesan:textarea',
  artikel: 'kode|nama|naskah_id:ref:naskah|terbitan_id:ref:terbitan|bagian_id:ref:bagian|penulis|abstrak:textarea|kata_kunci|halaman|doi|pdf|tgl:date|status:option:Draft,Terbit'
};

// meniru _T (kit/dataset.js): id di depan; nama (bila tidak ditulis) disisipkan sesudah kolom pertama; status (bila tidak ditulis) dan keterangan di akhir
export function parse(spec) {
  const kol = [{ id: 'id', tipe: 'hidden', arr: '' }];
  spec.split('|').forEach((s) => { const p = s.split(':'); kol.push({ id: p[0], tipe: p[1] || 'text', arr: p[2] || '' }); });
  const ks = kol.slice(1).map((c) => c.id);
  if (!ks.includes('nama')) { kol.splice(2, 0, { id: 'nama', tipe: 'text', arr: '', auto: 1 }); }
  if (!ks.includes('status')) { kol.push({ id: 'status', tipe: 'option', arr: 'Aktif,Nonaktif', auto: 1 }); }
  kol.push({ id: 'keterangan', tipe: 'textarea', arr: '' });
  return kol;
}

export const TABEL = Object.fromEntries(Object.entries(SPEC).map(([k, v]) => [k, parse(v)]));
export const DAFTAR = Object.keys(SPEC);

// versi skema untuk datasetVersi di kit (naikkan bila SPEC berubah)
export const VERSI = '2026-12-05a';
