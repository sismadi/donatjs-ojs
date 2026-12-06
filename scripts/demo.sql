-- demo.sql - isi contoh untuk mencoba situs publik: pengumuman, pengindeks, satu terbitan dengan tiga artikel, dan dua buku.
-- Dipakai otomatis oleh `npm run dev` (mode --demo). Untuk database D1 sungguhan jalankan SEKALI, hanya bila ingin data contoh:
--   npx wrangler d1 execute ojs --remote --file scripts/demo.sql
-- Skrip ini mengubah identitas jurnal (nama, ISSN, penerbit, keterangan). Hapus data contoh lewat aplikasi bila sudah tidak dipakai.

UPDATE jurnal SET nama = 'Jurnal Pejuang', singkatan = 'JP', issn = '1234-5678', penerbit = 'Penerbit Contoh',
  keterangan = 'Jurnal ilmiah akses terbuka untuk berbagi hasil penelitian dan gagasan. Terbit dua kali setahun dengan telaah buta ganda.'
WHERE id = (SELECT MIN(id) FROM jurnal);

INSERT INTO pengumuman (tgl, nama, isi, status) VALUES
('2026-12-01', 'Call for Papers Volume 1 Nomor 2', 'Redaksi membuka penerimaan naskah untuk Volume 1 Nomor 2 (Juni 2027). Naskah dikirim lewat tombol Kirim Naskah paling lambat 31 Maret 2027.', 'Terbit'),
('2026-09-07', 'Undangan Menulis Artikel Volume 1 Nomor 1', 'Kami mengundang peneliti, dosen, dan praktisi untuk mengirim artikel pada terbitan perdana jurnal ini. Tema bebas sesuai ruang lingkup jurnal.', 'Terbit'),
('2026-11-20', 'Terbitan Volume 1 Nomor 1 telah terbit', 'Volume 1 Nomor 1 (2026) memuat tiga artikel dan dapat dibaca bebas tanpa biaya langganan.', 'Terbit');

INSERT INTO pengindeks (nama, tautan, urutan) VALUES
('Crossref', 'https://www.crossref.org/', 1),
('Google Scholar', 'https://scholar.google.com/', 2),
('Garuda', 'https://garuda.kemdikbud.go.id/', 3),
('DOAJ', 'https://doaj.org/', 4);

INSERT INTO terbitan (kode, nama, volume, nomor, tahun, tgl, status) VALUES ('V1N1', 'Vol. 1 No. 1 (2026)', 1, 1, 2026, '2026-11-20', 'Terbit');

INSERT INTO artikel (kode, nama, terbitan_id, bagian_id, penulis, abstrak, kata_kunci, halaman, doi, tgl, status) VALUES
('A-0001', 'Pengaruh Kebijakan Keterbukaan Informasi terhadap Kualitas Layanan Publik', (SELECT id FROM terbitan WHERE kode = 'V1N1'), (SELECT id FROM bagian WHERE kode = 'ART'),
 'Nailah Putri; Dadang Hermawan', 'Penelitian ini menelaah hubungan keterbukaan informasi dan kualitas layanan publik pada sepuluh pemerintah daerah.', 'keterbukaan informasi; layanan publik', '1-14', '10.1234/jp.2026.1', '2026-11-20', 'Terbit'),
('A-0002', 'Telaah Buta Ganda dalam Penerbitan Jurnal Akses Terbuka: Tinjauan Pustaka', (SELECT id FROM terbitan WHERE kode = 'V1N1'), (SELECT id FROM bagian WHERE kode = 'TIN'),
 'Nama Admin', 'Tinjauan ini merangkum praktik telaah buta ganda dan dampaknya pada kualitas serta waktu penerbitan artikel.', 'telaah sejawat; akses terbuka', '15-28', '10.1234/jp.2026.2', '2026-11-20', 'Terbit'),
('A-0003', 'Rancangan Sistem Informasi Jurnal Sederhana Berbasis Worker dan Basis Data Tepi', (SELECT id FROM terbitan WHERE kode = 'V1N1'), (SELECT id FROM bagian WHERE kode = 'ART'),
 'Wawan Sismadi', 'Artikel ini memaparkan rancangan sistem jurnal ringan yang berjalan tanpa server tradisional.', 'sistem informasi; jurnal; cloudflare', '29-40', '', '2026-11-20', 'Terbit');

INSERT INTO seri (kode, nama, issn) VALUES ('TEK', 'Seri Teknologi', '');

INSERT INTO katalog (kode, nama, seri_id, penulis, abstrak, kata_kunci, isbn, penerbit, tahun, halaman, format, harga, tgl, status) VALUES
('B-0001', 'Pengembangan Aplikasi Web dengan DonatJS', (SELECT id FROM seri WHERE kode = 'TEK'), 'Wawan Sismadi', 'Panduan membangun aplikasi web berbasis JSON dengan pola MVC tanpa dependensi.', 'web; javascript; mvc', '', 'Penerbit Contoh', 2026, 210, 'Cetak dan Digital', 85000, '2026-10-01', 'Terbit'),
('B-0002', 'Dasar-Dasar Penerbitan Ilmiah Akses Terbuka', NULL, 'Tim Redaksi', 'Pengantar alur editorial, telaah sejawat, dan metadata untuk penerbit jurnal dan buku.', 'penerbitan; akses terbuka', '', 'Penerbit Contoh', 2026, 120, 'PDF', NULL, '2026-11-01', 'Terbit');
