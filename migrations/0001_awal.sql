-- 0001_awal.sql - skema OJS di D1 (SQLite). Kolom harus sama dengan src/schema.js (diperiksa test/skema.test.js).
-- D1 menegakkan foreign key. Aturan hapus: data yang masih dipakai menolak dihapus (RESTRICT), kecuali yang tertulis lain.

CREATE TABLE jurnal (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kode TEXT NOT NULL DEFAULT '',
  nama TEXT NOT NULL DEFAULT '',
  singkatan TEXT NOT NULL DEFAULT '',
  issn TEXT NOT NULL DEFAULT '',
  penerbit TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'Aktif' CHECK (status IN ('Aktif','Nonaktif')),
  keterangan TEXT NOT NULL DEFAULT ''
);

CREATE TABLE bagian (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kode TEXT NOT NULL DEFAULT '',
  nama TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'Aktif' CHECK (status IN ('Aktif','Nonaktif')),
  keterangan TEXT NOT NULL DEFAULT ''
);

CREATE TABLE pengguna (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nama TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  afiliasi TEXT NOT NULL DEFAULT '',
  peran TEXT NOT NULL DEFAULT 'Penulis' CHECK (peran IN ('Admin','Editor','Reviewer','Penulis')),
  status TEXT NOT NULL DEFAULT 'Aktif' CHECK (status IN ('Aktif','Nonaktif')),
  keterangan TEXT NOT NULL DEFAULT ''
);
CREATE UNIQUE INDEX pengguna_email ON pengguna(email) WHERE email <> '';

-- rahasia dipisah dari tabel yang dikirim ke peramban
CREATE TABLE kredensial (
  pengguna_id INTEGER PRIMARY KEY REFERENCES pengguna(id) ON DELETE CASCADE,
  hash TEXT NOT NULL,
  diubah TEXT NOT NULL DEFAULT (datetime('now'))
);

-- pembatas percobaan masuk dan daftar (kunci = jenis|ip|email)
CREATE TABLE percobaan (
  kunci TEXT PRIMARY KEY,
  n INTEGER NOT NULL DEFAULT 0,
  sampai INTEGER NOT NULL DEFAULT 0,
  terakhir INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE terbitan (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kode TEXT NOT NULL DEFAULT '',
  nama TEXT NOT NULL DEFAULT '',
  volume INTEGER,
  nomor INTEGER,
  tahun INTEGER,
  tgl TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'Draft' CHECK (status IN ('Draft','Terbit')),
  keterangan TEXT NOT NULL DEFAULT ''
);

CREATE TABLE naskah (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nomor TEXT NOT NULL DEFAULT '',
  tgl TEXT NOT NULL DEFAULT '',
  nama TEXT NOT NULL DEFAULT '',
  penulis_id INTEGER REFERENCES pengguna(id),
  penulis_lain TEXT NOT NULL DEFAULT '',
  bagian_id INTEGER REFERENCES bagian(id) ON DELETE SET NULL,
  abstrak TEXT NOT NULL DEFAULT '',
  kata_kunci TEXT NOT NULL DEFAULT '',
  tautan TEXT NOT NULL DEFAULT '',
  ronde INTEGER NOT NULL DEFAULT 1,
  terbitan_id INTEGER REFERENCES terbitan(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'Diajukan' CHECK (status IN ('Diajukan','Dalam Review','Revisi','Diterima','Ditolak','Terbit')),
  keterangan TEXT NOT NULL DEFAULT ''
);
CREATE INDEX naskah_penulis ON naskah(penulis_id);
CREATE INDEX naskah_status ON naskah(status);

CREATE TABLE penugasan (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  naskah_id INTEGER NOT NULL REFERENCES naskah(id) ON DELETE CASCADE,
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
CREATE UNIQUE INDEX penugasan_unik ON penugasan(naskah_id, reviewer_id, ronde);
CREATE INDEX penugasan_reviewer ON penugasan(reviewer_id);

CREATE TABLE diskusi (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  naskah_id INTEGER NOT NULL REFERENCES naskah(id) ON DELETE CASCADE,
  nama TEXT NOT NULL DEFAULT '',
  pengguna_id INTEGER NOT NULL REFERENCES pengguna(id),
  tgl TEXT NOT NULL DEFAULT '',
  pesan TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'Aktif' CHECK (status IN ('Aktif','Nonaktif')),
  keterangan TEXT NOT NULL DEFAULT ''
);
CREATE INDEX diskusi_naskah ON diskusi(naskah_id);

CREATE TABLE artikel (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kode TEXT NOT NULL DEFAULT '',
  nama TEXT NOT NULL DEFAULT '',
  naskah_id INTEGER REFERENCES naskah(id) ON DELETE SET NULL,
  terbitan_id INTEGER REFERENCES terbitan(id),
  bagian_id INTEGER REFERENCES bagian(id) ON DELETE SET NULL,
  penulis TEXT NOT NULL DEFAULT '',
  abstrak TEXT NOT NULL DEFAULT '',
  kata_kunci TEXT NOT NULL DEFAULT '',
  halaman TEXT NOT NULL DEFAULT '',
  doi TEXT NOT NULL DEFAULT '',
  pdf TEXT NOT NULL DEFAULT '',
  tgl TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'Draft' CHECK (status IN ('Draft','Terbit')),
  keterangan TEXT NOT NULL DEFAULT ''
);
CREATE UNIQUE INDEX artikel_naskah ON artikel(naskah_id) WHERE naskah_id IS NOT NULL;
CREATE INDEX artikel_terbitan ON artikel(terbitan_id);
