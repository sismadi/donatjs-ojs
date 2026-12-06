-- 0004_konten.sql - konten situs publik yang diubah Admin/Editor di aplikasi: pengumuman, halaman statis (menu Tentang Kami dan
-- blok Penyerahan Naskah), dan daftar pengindeks. Kolom harus sama dengan src/schema.js (diperiksa test/skema.test.mjs).
-- Isi demo (pengumuman, pengindeks, terbitan, artikel, buku) ada di scripts/demo.sql, bukan di migrasi.

CREATE TABLE pengumuman (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  tgl TEXT NOT NULL DEFAULT '',
  nama TEXT NOT NULL DEFAULT '',
  isi TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'Draft' CHECK (status IN ('Draft','Terbit')),
  keterangan TEXT NOT NULL DEFAULT ''
);

CREATE TABLE halaman (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL DEFAULT '',
  nama TEXT NOT NULL DEFAULT '',
  grup TEXT NOT NULL DEFAULT 'Tentang' CHECK (grup IN ('Tentang','Penulis')),
  urutan INTEGER,
  isi TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'Draft' CHECK (status IN ('Draft','Terbit')),
  keterangan TEXT NOT NULL DEFAULT ''
);
CREATE UNIQUE INDEX halaman_slug ON halaman(slug) WHERE slug <> '';

CREATE TABLE pengindeks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nama TEXT NOT NULL DEFAULT '',
  tautan TEXT NOT NULL DEFAULT '',
  urutan INTEGER,
  status TEXT NOT NULL DEFAULT 'Aktif' CHECK (status IN ('Aktif','Nonaktif')),
  keterangan TEXT NOT NULL DEFAULT ''
);

-- halaman bawaan (ubah isinya di Pengaturan > Halaman)
INSERT INTO halaman (slug, nama, grup, urutan, isi, status) VALUES
('tentang-jurnal', 'Tentang Jurnal Ini', 'Tentang', 1, 'Jurnal ilmiah akses terbuka. Ubah teks ini di Pengaturan > Halaman: ruang lingkup, fokus, frekuensi terbit, dan kebijakan akses terbuka.', 'Terbit'),
('editorial', 'Masthead Editorial', 'Tentang', 2, 'Ketua Penyunting, penyunting pelaksana, dan dewan redaksi. Ubah teks ini di Pengaturan > Halaman.', 'Terbit'),
('mitra-bestari', 'Mitra Bestari', 'Tentang', 3, 'Daftar mitra bestari (reviewer). Ubah teks ini di Pengaturan > Halaman.', 'Terbit'),
('privasi', 'Pernyataan Privasi', 'Tentang', 4, 'Nama dan alamat surel yang dimasukkan ke situs jurnal ini hanya dipakai untuk keperluan penerbitan dan tidak dibagikan kepada pihak lain.', 'Terbit'),
('kontak', 'Kontak', 'Tentang', 5, 'Alamat dan surel redaksi. Ubah teks ini di Pengaturan > Halaman.', 'Terbit'),
('panduan-penulis', 'Panduan Penulis', 'Penulis', 1, 'Naskah dikirim lewat tombol Kirim Naskah (masuk atau daftar lebih dulu). Tuliskan judul, abstrak, kata kunci, dan tautan berkas naskah. Ubah teks ini di Pengaturan > Halaman.', 'Terbit'),
('kebijakan-bagian', 'Kebijakan Bagian', 'Penulis', 2, 'Setiap naskah masuk ke satu bagian (mis. Artikel Penelitian atau Tinjauan Pustaka). Telaah dilakukan buta ganda oleh mitra bestari.', 'Terbit'),
('hak-cipta', 'Pemberitahuan Hak Cipta', 'Penulis', 3, 'Penulis mempertahankan hak cipta atas karyanya dan memberi jurnal hak terbit pertama. Ubah teks ini di Pengaturan > Halaman.', 'Terbit');
