/* Konfigurasi aplikasi OJS dan OMP (data saja; tanpa kode). Dibaca modul bersama di kit/ (lihat kit/README.md).
   Skema tabel: ojs.data.js (dihasilkan dari src/schema.js). Data tinggal di D1 lewat Worker (appInfo.api, kit/api.js);
   hak akses dan penyaringan baris ditegakkan server, "peran" pada menu hanya menyembunyikan menu yang tidak relevan. */
var appInfo = {
  "nama": "Sistem Jurnal dan Buku (OJS + OMP)",
  "organisasi": "Jurnal Contoh",
  "deskripsi": "Pengelolaan naskah jurnal dan monograf buku: pengiriman, penugasan reviewer, review buta, keputusan editor, penerbitan artikel, dan katalog buku.",
  "prefix": "ojs",
  "login": true,
  "api": "/api",
  "sembunyi": {
    "*": {"diskusi": ["pengguna_id","tgl","status","keterangan"], "penugasan": ["ronde","tgl"], "diskusi_buku": ["pengguna_id","tgl","status","keterangan"], "telaah": ["ronde","tgl"], "bab": ["status","keterangan"]},
    "Penulis": {"naskah": ["penulis_id","terbitan_id","keterangan"], "monograf": ["penulis_id","keterangan"]},
    "Reviewer": {"naskah": ["penulis_id","penulis_lain","terbitan_id","keterangan"], "penugasan": ["nama","keterangan"], "monograf": ["penulis_id","penulis_lain","keterangan"], "telaah": ["nama","keterangan"]}
  },
  "labelTombol": {
    "tambah": {"naskah":"Kirim Naskah","monograf":"Kirim Monograf","penugasan":"Tugaskan Reviewer","telaah":"Tugaskan Reviewer","diskusi":"Kirim Pesan","diskusi_buku":"Kirim Pesan","bab":"Tambah Bab"},
    "nama": {"Insert":"Simpan","Update":"Simpan Perubahan","Cancel":"Batal","Delete":"Hapus","Edit":"Ubah"}
  },
  "tombol": {
    "*": {
      "pengguna": {"tambah":0,"hapus":0,"impor":0},
      "jurnal": {"tambah":0,"hapus":0,"impor":0},
      "naskah": {"impor":0}, "monograf": {"impor":0}, "penugasan": {"impor":0}, "telaah": {"impor":0},
      "diskusi": {"impor":0}, "diskusi_buku": {"impor":0}, "bab": {"impor":0}
    },
    "Admin": {},
    "Editor": {
      "pengguna": {"edit":{"id":["@me"]}},
      "jurnal": {"edit":0},
      "diskusi": {"edit":{"pengguna_id":["@me"]},"hapus":{"pengguna_id":["@me"]}},
      "diskusi_buku": {"edit":{"pengguna_id":["@me"]},"hapus":{"pengguna_id":["@me"]}}
    },
    "Penulis": {
      "pengguna": {"edit":{"id":["@me"]}},
      "jurnal": {"edit":0},
      "naskah": {"edit":{"status":["Diajukan","Revisi"]},"hapus":{"status":["Diajukan"]},"alur":0},
      "monograf": {"edit":{"status":["Diajukan","Revisi"]},"hapus":{"status":["Diajukan"]},"alur":0},
      "bab": {"tambah":{"induk":"monograf","status":["Diajukan","Revisi"]},"edit":{"induk":"monograf","fk":"monograf_id","status":["Diajukan","Revisi"]},"hapus":{"induk":"monograf","fk":"monograf_id","status":["Diajukan","Revisi"]}},
      "penugasan": {"tambah":0,"edit":0,"hapus":0,"alur":0}, "telaah": {"tambah":0,"edit":0,"hapus":0,"alur":0},
      "terbitan": {"tambah":0,"edit":0,"hapus":0}, "artikel": {"tambah":0,"edit":0,"hapus":0}, "bagian": {"tambah":0,"edit":0,"hapus":0, "impor":0},
      "seri": {"tambah":0,"edit":0,"hapus":0,"impor":0}, "katalog": {"tambah":0,"edit":0,"hapus":0,"impor":0},
      "diskusi": {"edit":{"pengguna_id":["@me"]},"hapus":{"pengguna_id":["@me"]}},
      "diskusi_buku": {"edit":{"pengguna_id":["@me"]},"hapus":{"pengguna_id":["@me"]}}
    },
    "Reviewer": {
      "pengguna": {"edit":{"id":["@me"]}},
      "jurnal": {"edit":0},
      "naskah": {"tambah":0,"edit":0,"hapus":0,"alur":0}, "monograf": {"tambah":0,"edit":0,"hapus":0,"alur":0},
      "bab": {"tambah":0,"edit":0,"hapus":0},
      "penugasan": {"tambah":0,"hapus":0,"edit":{"status":["Ditugaskan","Diterima"]},"alur":{"status":["Ditugaskan","Diterima"]}},
      "telaah": {"tambah":0,"hapus":0,"edit":{"status":["Ditugaskan","Diterima"]},"alur":{"status":["Ditugaskan","Diterima"]}},
      "terbitan": {"tambah":0,"edit":0,"hapus":0}, "artikel": {"tambah":0,"edit":0,"hapus":0}, "bagian": {"tambah":0,"edit":0,"hapus":0},
      "seri": {"tambah":0,"edit":0,"hapus":0}, "katalog": {"tambah":0,"edit":0,"hapus":0},
      "diskusi": {"tambah":0}, "diskusi_buku": {"tambah":0}
    }
  },
  "kop": {
    "logo": "",
    "kota": "Kota Anda",
    "alamat": ["Redaksi Jurnal Contoh", "Alamat redaksi | email@jurnal.example"]
  },
  "profil": {
    "nama": "Pengguna",
    "jabatan": "",
    "peran": "",
    "unit": "Jurnal Contoh",
    "email": "",
    "telepon": "",
    "bio": ""
  }
};

var appModul = {
  "m_naskah": {"tb":"naskah","judul":"Naskah","sub":"Pengiriman sampai terbit; penugasan reviewer dan diskusi ada di tab","cols":["nomor","tgl","nama","penulis_id","bagian_id","ronde","status"],"filter":["status","bagian_id"],"alur":["Diajukan","Dalam Review","Diterima","Terbit"],"anak":[{"tb":"penugasan","cols":["reviewer_id","ronde","tenggat","rekomendasi","status"]},{"tb":"diskusi","cols":["tgl","pengguna_id","pesan"]}]},
  "m_penugasan": {"tb":"penugasan","judul":"Tugas Review","sub":"Terima penugasan, isi rekomendasi dan komentar, lalu selesaikan","cols":["naskah_id","reviewer_id","ronde","tenggat","rekomendasi","status"],"filter":["status","rekomendasi"],"alur":["Ditugaskan","Diterima","Selesai"]},
  "m_terbitan": {"tb":"terbitan","judul":"Terbitan","sub":"Volume dan nomor; artikel ada di tab","cols":["kode","nama","tahun","tgl","#narti","status"],"anak":[{"tb":"artikel","cols":["nama","penulis","halaman","status"]}]},
  "m_artikel": {"tb":"artikel","judul":"Artikel","sub":"Artikel terbit: halaman, DOI, dan tautan PDF","cols":["kode","nama","penulis","terbitan_id","halaman","doi","status"]},
  "m_monograf": {"tb":"monograf","judul":"Monograf","sub":"Naskah buku: pengiriman sampai terbit; telaah, bab, dan diskusi ada di tab","cols":["nomor","tgl","nama","penulis_id","seri_id","ronde","status"],"filter":["status","seri_id"],"alur":["Diajukan","Dalam Review","Diterima","Produksi","Terbit"],"anak":[{"tb":"telaah","cols":["reviewer_id","ronde","tenggat","rekomendasi","status"]},{"tb":"bab","cols":["urutan","nama","penulis","halaman"]},{"tb":"diskusi_buku","cols":["tgl","pengguna_id","pesan"]}]},
  "m_telaah": {"tb":"telaah","judul":"Tugas Telaah Buku","sub":"Terima penugasan, isi rekomendasi dan komentar, lalu selesaikan","cols":["monograf_id","reviewer_id","ronde","tenggat","rekomendasi","status"],"filter":["status","rekomendasi"],"alur":["Ditugaskan","Diterima","Selesai"]},
  "m_katalog": {"tb":"katalog","judul":"Katalog Buku","sub":"Buku terbit: ISBN, penerbit, format, harga, dan tautan PDF","cols":["kode","nama","penulis","isbn","tahun","format","status"],"filter":["status","format","seri_id"]},
  "m_seri": {"tb":"seri","judul":"Seri Buku","sub":"Kelompok buku dalam katalog","cols":["kode","nama","issn","status"]},
  "m_bagian": {"tb":"bagian","judul":"Bagian","sub":"Kategori artikel jurnal"},
  "m_pengguna": {"tb":"pengguna","judul":"Pengguna","sub":"Akun mendaftar sendiri; admin mengatur peran dan status","cols":["nama","email","afiliasi","peran","status"],"filter":["peran","status"]},
  "m_jurnal": {"tb":"jurnal","judul":"Jurnal","sub":"Identitas jurnal yang tampil di situs publik","cols":["kode","nama","singkatan","issn","penerbit"]},
  "m_pengumuman": {"tb":"pengumuman","judul":"Pengumuman","sub":"Tampil di beranda dan halaman Pengumuman situs publik","cols":["tgl","nama","status"],"filter":["status"]},
  "m_halaman": {"tb":"halaman","judul":"Halaman","sub":"Halaman Tentang Kami dan panduan penulis di situs publik","cols":["slug","nama","grup","urutan","status"],"filter":["grup","status"]},
  "m_pengindeks": {"tb":"pengindeks","judul":"Pengindeks","sub":"Layanan pengindeks yang tampil di kolom samping situs publik","cols":["nama","tautan","urutan","status"]}
};

var appHitung = {
  "review": {"tb":"naskah","t":"Review","fmt":"angka","n":"penugasan"},
  "narti": {"tb":"terbitan","t":"Artikel","fmt":"angka","n":"artikel"},
  "nbab": {"tb":"monograf","t":"Bab","fmt":"angka","n":"bab"},
  "nbuku": {"tb":"seri","t":"Buku","fmt":"angka","n":"katalog"}
};

var appCetak = {
  "terima": {"judul":"Tanda Terima Naskah","kop":"ringkas","tb":"naskah","nomor":"nomor","tanggal":"tgl","meta":["nama","penulis_id","bagian_id","status"],"ttd":[["Penulis","",""],["Redaksi","","Editor"]],"catatan":["Naskah diterima untuk diproses sesuai kebijakan jurnal."]},
  "terima_buku": {"judul":"Tanda Terima Monograf","kop":"ringkas","tb":"monograf","nomor":"nomor","tanggal":"tgl","meta":["nama","penulis_id","seri_id","status"],"ttd":[["Penulis","",""],["Redaksi","","Editor"]],"catatan":["Monograf diterima untuk diproses sesuai kebijakan penerbit."]},
  "review": {"judul":"Lembar Review","kop":"ringkas","tb":"penugasan","nomor":"nama","tanggal":"tgl","meta":["naskah_id","reviewer_id","ronde","rekomendasi","status"],"ttd":[["Reviewer","",""]],"catatan":["Komentar lengkap ada di aplikasi."]}
};

var appLaporan = {
  "status": {"judul":"Naskah per Status","sub":"Jumlah naskah pada tiap tahap","tb":"naskah","per":"status","pJudul":"Status","kolom":[["Naskah"]]},
  "bulanan": {"judul":"Naskah Masuk per Bulan","sub":"Chip memilih status","tb":"naskah","per":"tgl","pJudul":"Bulan","kolom":[["Naskah"]],"chip":"status"},
  "terbitan": {"judul":"Artikel per Terbitan","sub":"Jumlah artikel tiap terbitan","tb":"artikel","per":"terbitan_id","pJudul":"Terbitan","kolom":[["Artikel"]]},
  "status_buku": {"judul":"Monograf per Status","sub":"Jumlah monograf pada tiap tahap","tb":"monograf","per":"status","pJudul":"Status","kolom":[["Monograf"]]},
  "buku_seri": {"judul":"Buku per Seri","sub":"Jumlah buku dalam katalog tiap seri","tb":"katalog","per":"seri_id","pJudul":"Seri","kolom":[["Buku"]]},
  "reviewer": {"judul":"Beban Reviewer","sub":"Jumlah tugas review per reviewer; chip memilih status","tb":"penugasan","per":"reviewer_id","pJudul":"Reviewer","kolom":[["Tugas"]],"chip":"status"}
};

var appBeranda = {
  "istilah": "Naskah",
  "tunggu": "Diajukan",
  "tungguTeks": "menunggu penugasan reviewer",
  "slides": [
    {"kelas":"v0","art":"buku","judul":"Sistem Jurnal","teks":"Kirim naskah, pantau review, dan terbitkan artikel dari satu aplikasi.","tombol":[["Buka Dashboard","dashboard"],["Daftar Naskah","m_naskah-m_naskah"]]},
    {"kelas":"v1","art":"edu","pill":"Editorial","judul":"Dari pengiriman sampai terbit","teks":"Penulis mengirim, editor menugaskan reviewer, reviewer menilai tanpa mengetahui penulis. Saat ini {tunggu} naskah {tungguTeks}.","tombol":[["Naskah","m_naskah-m_naskah"],["Naskah per Status","lap-status"]]},
    {"kelas":"v2","art":"laporan","pill":"Terbitan","judul":"Artikel terbit tampil di situs publik","teks":"{naskah} naskah tercatat. Artikel pada terbitan yang diterbitkan muncul di situs pembaca dengan metadata Google Scholar.","tombol":[["Terbitan","m_terbitan-m_terbitan"],["Artikel per Terbitan","lap-terbitan"]]}
  ],
  "kpi": [
    {"nama":"Jumlah Naskah","icon":"file","tb":"naskah"},
    {"nama":"Tugas Review","icon":"edu","tb":"penugasan"},
    {"nama":"Artikel","icon":"buku","tb":"artikel"},
    {"nama":"Terbitan","icon":"calendar","tb":"terbitan"}
  ],
  "kpi2": [
    {"nama":"Menunggu Reviewer","icon":"bel","tunggu":1},
    {"nama":"Dalam Review","icon":"edu","tb":"naskah","saring":{"status":"Dalam Review"}},
    {"nama":"Diterima","icon":"check","tb":"naskah","saring":{"status":"Diterima"}},
    {"nama":"Terbit","icon":"buku","tb":"naskah","saring":{"status":"Terbit"}}
  ],
  "bar": {"judul":"Artikel per Terbitan","tb":"terbitan","per":"nama","jumlah":"#narti","satuan":"artikel"},
  "terbaru": {"tb":"naskah","tgl":"tgl","kolom":["tgl","nomor","nama","status"]},
  "alur": {"judul":"Alur editorial","teks":"Setiap naskah melewati tahap yang sama; hak akses ditegakkan server.","langkah":[["Diajukan","Penulis mengirim naskah; editor menugaskan reviewer."],["Dalam Review","Reviewer menerima tugas lalu mengisi rekomendasi dan komentar."],["Keputusan","Editor memutuskan: revisi, diterima, atau ditolak."],["Terbit","Naskah diterbitkan pada sebuah terbitan dan tampil di situs publik."]]}
};

var menuData = {
  "rute": { "beranda": "beranda/beranda/1", "dashboard": "beranda/dashboard/1", "profil": "beranda/profil/1", "m_naskah-m_naskah": "m_naskah/m_naskah/1", "m_penugasan-m_penugasan": "m_penugasan/m_penugasan/1", "m_terbitan-m_terbitan": "m_terbitan/m_terbitan/1", "m_artikel-m_artikel": "m_artikel/m_artikel/1", "m_bagian-m_bagian": "m_bagian/m_bagian/1", "m_pengguna-m_pengguna": "m_pengguna/m_pengguna/1", "m_jurnal-m_jurnal": "m_jurnal/m_jurnal/1", "lap-status": "lap/status/1", "lap-bulanan": "lap/bulanan/semua", "lap-terbitan": "lap/terbitan/1", "lap-reviewer": "lap/reviewer/semua", "m_monograf-m_monograf": "m_monograf/m_monograf/1", "m_telaah-m_telaah": "m_telaah/m_telaah/1", "m_katalog-m_katalog": "m_katalog/m_katalog/1", "m_seri-m_seri": "m_seri/m_seri/1", "lap-status_buku": "lap/status_buku/1", "lap-buku_seri": "lap/buku_seri/1", "m_pengumuman-m_pengumuman": "m_pengumuman/m_pengumuman/1", "m_halaman-m_halaman": "m_halaman/m_halaman/1", "m_pengindeks-m_pengindeks": "m_pengindeks/m_pengindeks/1" },
  "nav": [
    {"id":1,"parent_id":0,"slot":1,"nama":"Beranda","singkat":"Beranda","deskripsi":"","url":"beranda","ikon":"house"},
    {"id":2,"parent_id":0,"slot":3,"nama":"Dashboard","singkat":"Dashboard","deskripsi":"Ringkasan data","url":"dashboard","ikon":"menu"},
    {"id":3,"parent_id":0,"slot":2,"nama":"Jurnal","singkat":"Jurnal","deskripsi":"","url":"","ikon":"edu"},
    {"id":4,"parent_id":3,"nama":"Naskah","singkat":"Naskah","deskripsi":"Naskah, reviewer, dan diskusi","url":"m_naskah-m_naskah","ikon":""},
    {"id":5,"parent_id":3,"nama":"Tugas Review","singkat":"Tugas Review","deskripsi":"Penugasan review","url":"m_penugasan-m_penugasan","ikon":"","peran":["Admin","Editor","Reviewer"]},
    {"id":6,"parent_id":0,"slot":4,"nama":"Terbitan","singkat":"Terbitan","deskripsi":"","url":"","ikon":"buku","peran":["Admin","Editor"]},
    {"id":7,"parent_id":6,"nama":"Terbitan","singkat":"Terbitan","deskripsi":"Volume dan nomor","url":"m_terbitan-m_terbitan","ikon":""},
    {"id":8,"parent_id":6,"nama":"Artikel","singkat":"Artikel","deskripsi":"Artikel terbit","url":"m_artikel-m_artikel","ikon":""},
    {"id":9,"parent_id":0,"slot":4,"nama":"Pengaturan","singkat":"Pengaturan","deskripsi":"","url":"","ikon":"setting","peran":["Admin","Editor"]},
    {"id":10,"parent_id":9,"nama":"Jurnal","singkat":"Jurnal","deskripsi":"Identitas jurnal","url":"m_jurnal-m_jurnal","ikon":""},
    {"id":11,"parent_id":9,"nama":"Bagian","singkat":"Bagian","deskripsi":"Kategori artikel","url":"m_bagian-m_bagian","ikon":""},
    {"id":12,"parent_id":9,"nama":"Pengguna","singkat":"Pengguna","deskripsi":"Akun dan peran","url":"m_pengguna-m_pengguna","ikon":""},
    {"id":26,"parent_id":9,"nama":"Pengumuman","singkat":"Pengumuman","deskripsi":"Berita di beranda","url":"m_pengumuman-m_pengumuman","ikon":""},
    {"id":27,"parent_id":9,"nama":"Halaman","singkat":"Halaman","deskripsi":"Tentang Kami dan panduan","url":"m_halaman-m_halaman","ikon":""},
    {"id":28,"parent_id":9,"nama":"Pengindeks","singkat":"Pengindeks","deskripsi":"Layanan pengindeks","url":"m_pengindeks-m_pengindeks","ikon":""},
    {"id":13,"parent_id":0,"slot":4,"nama":"Laporan","singkat":"Laporan","deskripsi":"","url":"","ikon":"chart","peran":["Admin","Editor"]},
    {"id":14,"parent_id":13,"nama":"Naskah per Status","singkat":"Per Status","deskripsi":"","url":"lap-status","ikon":""},
    {"id":15,"parent_id":13,"nama":"Naskah per Bulan","singkat":"Per Bulan","deskripsi":"","url":"lap-bulanan","ikon":""},
    {"id":16,"parent_id":13,"nama":"Artikel per Terbitan","singkat":"Per Terbitan","deskripsi":"","url":"lap-terbitan","ikon":""},
    {"id":17,"parent_id":13,"nama":"Beban Reviewer","singkat":"Reviewer","deskripsi":"","url":"lap-reviewer","ikon":""},
    {"id":19,"parent_id":0,"slot":2,"nama":"Buku","singkat":"Buku","deskripsi":"","url":"","ikon":"buku"},
    {"id":20,"parent_id":19,"nama":"Monograf","singkat":"Monograf","deskripsi":"Naskah buku, telaah, bab, dan diskusi","url":"m_monograf-m_monograf","ikon":""},
    {"id":21,"parent_id":19,"nama":"Tugas Telaah","singkat":"Tugas Telaah","deskripsi":"Penugasan telaah buku","url":"m_telaah-m_telaah","ikon":"","peran":["Admin","Editor","Reviewer"]},
    {"id":22,"parent_id":19,"nama":"Katalog","singkat":"Katalog","deskripsi":"Buku terbit","url":"m_katalog-m_katalog","ikon":"","peran":["Admin","Editor"]},
    {"id":23,"parent_id":9,"nama":"Seri Buku","singkat":"Seri","deskripsi":"Kelompok buku","url":"m_seri-m_seri","ikon":""},
    {"id":24,"parent_id":13,"nama":"Monograf per Status","singkat":"Monograf","deskripsi":"","url":"lap-status_buku","ikon":""},
    {"id":25,"parent_id":13,"nama":"Buku per Seri","singkat":"Buku per Seri","deskripsi":"","url":"lap-buku_seri","ikon":""},
    {"id":18,"parent_id":0,"slot":5,"nama":"Profil","singkat":"Profil","deskripsi":"Akun dan hak akses","url":"profil","ikon":"person"}
  ]
};
