-- 0002_awal_data.sql - isi awal: satu jurnal (diubah Admin di aplikasi) dan dua bagian.
-- Akun Admin pertama dibuat dengan scripts/buat-admin.mjs (lihat README).
INSERT INTO jurnal (kode, nama, singkatan, issn, penerbit, keterangan)
VALUES ('JURNAL', 'Jurnal Contoh', 'JC', '', 'Penerbit Contoh', 'Jurnal ilmiah akses terbuka. Ubah deskripsi ini di Pengaturan > Jurnal.');
INSERT INTO bagian (kode, nama) VALUES ('ART', 'Artikel Penelitian'), ('TIN', 'Tinjauan Pustaka');
