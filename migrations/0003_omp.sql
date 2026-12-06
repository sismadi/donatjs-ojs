-- 0003_omp.sql - Open Monograph Press: seri, monograf (naskah buku), telaah, bab, diskusi, dan katalog buku terbit.
-- Kolom harus sama dengan src/schema.js (diperiksa test/skema.test.mjs).

CREATE TABLE seri (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kode TEXT NOT NULL DEFAULT '',
  nama TEXT NOT NULL DEFAULT '',
  issn TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'Aktif' CHECK (status IN ('Aktif','Nonaktif')),
  keterangan TEXT NOT NULL DEFAULT ''
);

CREATE TABLE monograf (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nomor TEXT NOT NULL DEFAULT '',
  tgl TEXT NOT NULL DEFAULT '',
  nama TEXT NOT NULL DEFAULT '',
  subjudul TEXT NOT NULL DEFAULT '',
  penulis_id INTEGER REFERENCES pengguna(id),
  penulis_lain TEXT NOT NULL DEFAULT '',
  seri_id INTEGER REFERENCES seri(id) ON DELETE SET NULL,
  abstrak TEXT NOT NULL DEFAULT '',
  kata_kunci TEXT NOT NULL DEFAULT '',
  tautan TEXT NOT NULL DEFAULT '',
  ronde INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL DEFAULT 'Diajukan' CHECK (status IN ('Diajukan','Dalam Review','Revisi','Diterima','Produksi','Ditolak','Terbit')),
  keterangan TEXT NOT NULL DEFAULT ''
);
CREATE INDEX monograf_penulis ON monograf(penulis_id);
CREATE INDEX monograf_status ON monograf(status);

CREATE TABLE telaah (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  monograf_id INTEGER NOT NULL REFERENCES monograf(id) ON DELETE CASCADE,
  nama TEXT NOT NULL DEFAULT '',
  reviewer_id INTEGER NOT NULL REFERENCES pengguna(id),
  ronde INTEGER NOT NULL DEFAULT 1,
  tgl TEXT NOT NULL DEFAULT '',
  tenggat TEXT NOT NULL DEFAULT '',
  rekomendasi TEXT NOT NULL DEFAULT 'Belum' CHECK (rekomendasi IN ('Belum','Terima','Revisi Minor','Revisi Mayor','Tolak')),
  komentar TEXT NOT NULL DEFAULT '',
  komentar_editor TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'Ditugaskan' CHECK (status IN ('Ditugaskan','Diterima','Selesai','Ditolak')),
  keterangan TEXT NOT NULL DEFAULT ''
);
CREATE UNIQUE INDEX telaah_unik ON telaah(monograf_id, reviewer_id, ronde);
CREATE INDEX telaah_reviewer ON telaah(reviewer_id);

CREATE TABLE bab (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  monograf_id INTEGER NOT NULL REFERENCES monograf(id) ON DELETE CASCADE,
  urutan INTEGER,
  nama TEXT NOT NULL DEFAULT '',
  penulis TEXT NOT NULL DEFAULT '',
  halaman TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'Aktif' CHECK (status IN ('Aktif','Nonaktif')),
  keterangan TEXT NOT NULL DEFAULT ''
);
CREATE INDEX bab_monograf ON bab(monograf_id);

CREATE TABLE diskusi_buku (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  monograf_id INTEGER NOT NULL REFERENCES monograf(id) ON DELETE CASCADE,
  nama TEXT NOT NULL DEFAULT '',
  pengguna_id INTEGER NOT NULL REFERENCES pengguna(id),
  tgl TEXT NOT NULL DEFAULT '',
  pesan TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'Aktif' CHECK (status IN ('Aktif','Nonaktif')),
  keterangan TEXT NOT NULL DEFAULT ''
);
CREATE INDEX diskusi_buku_monograf ON diskusi_buku(monograf_id);

CREATE TABLE katalog (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kode TEXT NOT NULL DEFAULT '',
  nama TEXT NOT NULL DEFAULT '',
  monograf_id INTEGER REFERENCES monograf(id) ON DELETE SET NULL,
  seri_id INTEGER REFERENCES seri(id) ON DELETE SET NULL,
  penulis TEXT NOT NULL DEFAULT '',
  abstrak TEXT NOT NULL DEFAULT '',
  kata_kunci TEXT NOT NULL DEFAULT '',
  isbn TEXT NOT NULL DEFAULT '',
  penerbit TEXT NOT NULL DEFAULT '',
  tahun INTEGER,
  halaman INTEGER,
  format TEXT NOT NULL DEFAULT 'Cetak' CHECK (format IN ('Cetak','PDF','EPUB','Cetak dan Digital')),
  harga INTEGER,
  pdf TEXT NOT NULL DEFAULT '',
  tgl TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'Draft' CHECK (status IN ('Draft','Terbit')),
  keterangan TEXT NOT NULL DEFAULT ''
);
CREATE UNIQUE INDEX katalog_monograf ON katalog(monograf_id) WHERE monograf_id IS NOT NULL;
CREATE INDEX katalog_seri ON katalog(seri_id);

INSERT INTO seri (kode, nama) VALUES ('UMUM', 'Monograf Umum');
