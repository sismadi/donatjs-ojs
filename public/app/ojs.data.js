// ojs.data.js - skema tabel OJS untuk DonatJS Kit (DIHASILKAN dari src/schema.js oleh scripts/gen-data.mjs; jangan diedit).
// Isi baris tidak ada di sini: dimuat dari server (D1) lewat kit/api.js sesuai peran pengguna.
var datasetVersi = "2026-12-05a";

var dataset = {
  jurnal: _T("kode|nama|singkatan|issn|penerbit|status:option:Aktif,Nonaktif", []),
  bagian: _T("kode|nama|status:option:Aktif,Nonaktif", []),
  pengguna: _T("nama|email|afiliasi|peran:option:Admin,Editor,Reviewer,Penulis|status:option:Aktif,Nonaktif", []),
  terbitan: _T("kode|nama|volume:number|nomor:number|tahun:number|tgl:date|status:option:Draft,Terbit", []),
  naskah: _T("nomor|tgl:date|nama|penulis_id:ref:pengguna|penulis_lain|bagian_id:ref:bagian|abstrak:textarea|kata_kunci|tautan|ronde:number|terbitan_id:ref:terbitan|status:option:Diajukan,Dalam Review,Revisi,Diterima,Ditolak,Terbit", []),
  penugasan: _T("naskah_id:ref:naskah|reviewer_id:ref:pengguna|ronde:number|tgl:date|tenggat:date|rekomendasi:option:Belum,Terima,Revisi Minor,Revisi Mayor,Tolak|komentar:textarea|komentar_editor:textarea|status:option:Ditugaskan,Diterima,Selesai,Ditolak", []),
  diskusi: _T("naskah_id:ref:naskah|pengguna_id:ref:pengguna|tgl:date|pesan:textarea", []),
  artikel: _T("kode|nama|naskah_id:ref:naskah|terbitan_id:ref:terbitan|bagian_id:ref:bagian|penulis|abstrak:textarea|kata_kunci|halaman|doi|pdf|tgl:date|status:option:Draft,Terbit", [])
};
