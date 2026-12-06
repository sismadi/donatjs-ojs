# ojs-worker

OJS (jurnal) dan OMP (buku) sederhana di **Cloudflare Worker + D1**, dengan antarmuka admin **DonatJS Kit** dan situs publik yang dibuat Worker.

- `/` situs pembaca: beranda, arsip, terbitan, artikel (metadata Google Scholar dan Dublin Core), pencarian
- `/buku`, `/buku/:id`, `/seri/:id` katalog buku (metadata Google Scholar dan Dublin Core, ISBN)
- `/app/` aplikasi editorial (DonatJS): login, naskah dan monograf, reviewer, review buta, keputusan, terbitan, katalog, laporan
- `/api/*` Worker: login, data, dan semua aturan hak akses

## Fitur

| Area | Isi |
| --- | --- |
| Peran | Admin, Editor, Reviewer, Penulis (pendaftaran sendiri = Penulis; admin menaikkan peran) |
| Alur naskah | Diajukan, Dalam Review, Revisi (ronde berikutnya), Diterima, Ditolak, Terbit |
| Review | Editor menugaskan reviewer; reviewer terima, isi rekomendasi dan komentar, selesai; **review buta** (reviewer tidak melihat penulis, penulis tidak melihat reviewer) |
| Penerbitan | Naskah Diterima dipasang ke Terbitan lalu Terbit; artikel dibuat otomatis; tampil publik setelah terbitan berstatus Terbit |
| OMP (buku) | Monograf dengan alur Diajukan, Dalam Review, Revisi, Diterima, **Produksi**, Terbit; telaah (review buta sama seperti naskah), bab/daftar isi, diskusi, seri. Saat Terbit, entri **katalog** dibuat otomatis (editor melengkapi ISBN, harga, format, tautan PDF) dan tampil di `/buku` |
| Lainnya | Diskusi editorial, laporan, cetak tanda terima, dashboard per peran |

## Jalankan lokal (tanpa akun Cloudflare)

Butuh Node 22.13 atau lebih baru.

```bash
npm run dev          # http://localhost:8787/  dan  /app/  (akun contoh, kata sandi Rahasia123)
npm test             # 17 uji: hak akses, alur editorial jurnal dan buku, auth, skema
npm run e2e          # uji peramban (butuh: npm i -D playwright && npx playwright install chromium)
```

Server lokal memakai Worker yang sama dengan produksi, tetapi database tiruan di atas SQLite (`scripts/d1-node.mjs`). Akun contoh: `admin@`, `editor@`, `reviewer@`, `penulis@contoh.id`.

## Konten situs publik dan data demo

Menu Tentang Kami, blok Penyerahan Naskah, Pengumuman, dan daftar pengindeks diatur di aplikasi: **Pengaturan > Halaman / Pengumuman / Pengindeks** (tabel `halaman`, `pengumuman`, `pengindeks`; migrasi `0004_konten.sql`). Migrasi hanya mengisi halaman bawaan yang bisa diubah. Isi contoh lengkap (pengumuman, pengindeks, satu terbitan dengan tiga artikel, dua buku, dan identitas jurnal) ada di `scripts/demo.sql`: dimuat otomatis oleh `npm run dev`; untuk D1 sungguhan jalankan sekali dan hanya bila ingin data contoh: `npx wrangler d1 execute ojs --remote --file scripts/demo.sql`.

## Deploy ke Cloudflare lewat GitHub

1. Buat database dan catat `database_id`:
   ```bash
   npm install
   npx wrangler login
   npx wrangler d1 create ojs
   ```
   Tempel `database_id` ke `wrangler.toml`.
2. Dorong folder ini ke repositori GitHub (cabang `main`).
3. Di GitHub, **Settings > Secrets and variables > Actions**, tambahkan:
   - `CLOUDFLARE_API_TOKEN` (template "Edit Cloudflare Workers" plus izin D1 Edit)
   - `CLOUDFLARE_ACCOUNT_ID`
   - `JWT_SECRET` (teks acak minimal 32 karakter, mis. `openssl rand -base64 32`)
4. Push ke `main`: `.github/workflows/deploy.yml` menjalankan uji, migrasi D1, lalu deploy.
5. Buat Admin pertama (sekali):
   ```bash
   node scripts/buat-admin.mjs "Nama Admin" admin@domain.id 'PasswordKuat123' > admin.sql
   npx wrangler d1 execute ojs --remote --file admin.sql
   rm admin.sql
   ```
   Skrip yang sama mengatur ulang password akun yang sudah ada.
6. Buka `/app/`, masuk, ubah identitas jurnal di Pengaturan > Jurnal, tambah Terbitan, dan jalankan alurnya.

Migrasi: `0003_omp.sql` menambah tabel buku; database yang sudah berjalan cukup menjalankan `npm run db:migrasi`.

Migrasi baru: tambah berkas `migrations/000N_nama.sql`, ubah `src/schema.js` bila kolom berubah, jalankan `npm run gen`, lalu push.

## Struktur

```
src/schema.js     sumber tunggal skema (server dan ojs.data.js)
src/data.js       baca per peran, validasi, aturan tulis; satu pabrik alur editorial untuk naskah (OJS) dan monograf (OMP)
src/auth.js       PBKDF2, token sesi HMAC, pembatas percobaan
src/publik.js     situs pembaca (tema donatjs-kit; CSP melarang skrip, burger dan slider murni CSS)
src/index.js      router Worker
migrations/       skema dan data awal D1
public/app/       aplikasi DonatJS (config.js, ojs.data.js dihasilkan, kit/ salinan kit)
scripts/          dev server, D1 tiruan, generator, pembuat admin
test/             uji unit (node:test) dan e2e (Playwright)
```

`public/app/kit/` adalah salinan [donatjs-kit](https://github.com/sismadi/donatjs-kit) dengan patch **mode API** (`api.js`, menu per peran). Patch yang sama tersedia sebagai commit terpisah untuk repositori kit; bila kit sudah memuatnya, `kit/` dapat diganti dengan tautan ke kit.

## Keamanan

- Semua hak akses dan penyaringan baris ada di Worker; menu dan form hanya kemudahan tampilan.
- Password PBKDF2-SHA256 (100.000 iterasi, batas Workers); sesi cookie `HttpOnly; Secure; SameSite=Strict` 12 jam; pembatas percobaan masuk dan daftar di D1; pemeriksaan Origin dan Content-Type untuk POST.
- Tabel dan kolom di SQL hanya berasal dari `schema.js`; nilai selalu lewat parameter.
- Halaman publik di-escape dan memakai CSP ketat.

## Batasan (dibandingkan OJS/OMP dari PKP)

- **Satu jurnal/penerbit.** Multi-jurnal dan multi-penerbit belum ada. OMP mencakup alur editorial inti dan katalog; belum ada tahap produksi rinci (berkas siap cetak, penyusunan tata letak), penjualan, atau kanal distribusi.
- **Tidak ada unggah berkas.** Berkas naskah, PDF artikel, dan PDF buku berupa tautan `https://` (mis. Drive atau repositori). Unggah memerlukan R2 dan komponen file di kit.
- **Tidak ada email.** Tidak ada notifikasi dan tidak ada reset password lewat email: admin menjalankan `buat-admin.mjs`. Ubah password sendiri lewat `POST /api/auth/ganti` belum punya layar.
- Belum ada: OAI-PMH, DOI otomatis (kolom DOI diisi manual), ORCID, multi-bahasa, statistik unduhan, plugin PKP, impor dari OJS.
- Daftar data dimuat penuh ke peramban (cocok untuk ribuan naskah, bukan ratusan ribu).
- Form kit menampilkan nama kolom mentah (mis. `penulis_id`).
- Tombol (Tambah, Ubah, Hapus, Lanjut, Impor) disembunyikan menurut peran dan status data lewat `appInfo.tombol` di `config.js` (mis. Penulis hanya dapat mengubah naskahnya saat Diajukan atau Revisi). Ini kemudahan tampilan; server tetap menegakkan hak akses. Nama tombol diatur di `appInfo.labelTombol`.
- Diuji dengan D1 tiruan SQLite dan Chromium. **Belum diuji di `wrangler dev` atau Cloudflare sungguhan.**
