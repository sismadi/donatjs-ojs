/* Pustaka dokumen cetak (nota, surat jalan, struk, kwitansi, dan tabel): satu pintu cetak untuk seluruh aplikasi. Dokumen dibaca dari appCetak (app.data.js); tabel dari ui.tbl (ui.aksiTabel).
   Semua cetak wajib lewat halaman templat ini (kop, judul, tanggal, isi): tidak ada window.print() di luar cetak.controller.cetak.
   Pustaka bersama lintas proyek seperti donat/ dan svg/: ubah hanya di sumbernya. Gaya: cetak/cetak.css (variabel tema, tanpa hex).
   Rute: cetak/dok/<jenis>.<id>, mis. ?cetak/dok/nota.1 (bisa di-bookmark; data langsung dari dataset, tanpa serah-terima lewat localStorage).
   Rute tabel: cetak/tabel/<id tabel>, mis. ?cetak/tabel/laporan atau ?cetak/tabel/m_barang (id = kunci ui.tbl; tabel daftar, tab anak, laporan). Tidak bisa di-bookmark: isi tabel (filter, pencarian) hidup di halaman asal; dibuka ulang tanpa halaman asal = pesan + tombol Kembali.
   Isi dokumen = satu rekaman tabel utama (appCetak[jenis].tb) + rincian tabel anak + kolom hitung hitung.js; kop dari appInfo.organisasi dan appInfo.kop.
   Dokumen yang hanya berbeda isi = satu entri appCetak lagi, bukan berkas HTML baru. Komponen bersama: ui di app.js. */
var cetak = {
    st: {},

    model: {
        // jenis dokumen untuk tabel tb (kunci appCetak); dipakai tombol Cetak di crud.js dan chip jenis
        jenis: function(tb) { return Object.keys(appCetak).filter(function(j) { return appCetak[j].tb === tb; }); },
        // satu dokumen: definisi, rekaman utama, baris rincian; null bila jenis atau rekaman tidak ada
        data: function(j, id) {
            var c = appCetak[j], r = c && ui.rec(c.tb, id), a = c && c.anak;
            if (!r) { return null; }
            var fk = a ? ui.fk(a.tb, c.tb) : '';
            return { c: c, r: r, rows: a ? ui.baris(a.tb).filter(function(x) { return x[fk] == id; }) : [] };
        },
        // satu tabel yang didaftarkan ui.aksiTabel: judul, kolom ui.table, SEMUA baris terfilter (bukan satu halaman paging); null bila belum terdaftar
        tabel: function(id) {
            var o = ui.tbl[id];
            return o ? { o: o, rows: o.rows() } : null;
        },
        // tanggal hari ini (lokal) YYYY-MM-DD
        hariIni: function() { var n = new Date(), p = function(x) { return ('0' + x).slice(-2); }; return n.getFullYear() + '-' + p(n.getMonth() + 1) + '-' + p(n.getDate()); },
        // bilangan bulat dari teks uang hasil ui.uang (kolom hitung bertipe rupiah)
        angka: function(h) { return Number(String(h).replace(/<[^>]*>/g, '').replace(/\D/g, '')); },
        // terbilang rupiah: 1250000 -> "Satu juta dua ratus lima puluh ribu rupiah"
        terbilang: function(n) {
            var s = ['', 'satu', 'dua', 'tiga', 'empat', 'lima', 'enam', 'tujuh', 'delapan', 'sembilan', 'sepuluh', 'sebelas'];
            var u = [[1e12, 'triliun'], [1e9, 'miliar'], [1e6, 'juta'], [1e3, 'ribu']];
            var f = function(n) {
                if (n < 12) { return s[n]; }
                if (n < 20) { return s[n - 10] + ' belas'; }
                if (n < 100) { return f(Math.floor(n / 10)) + ' puluh ' + f(n % 10); }
                if (n < 200) { return 'seratus ' + f(n - 100); }
                if (n < 1000) { return f(Math.floor(n / 100)) + ' ratus ' + f(n % 100); }
                if (n < 2000) { return 'seribu ' + f(n - 1000); }
                var x = u.filter(function(y) { return n >= y[0]; })[0];
                return f(Math.floor(n / x[0])) + ' ' + x[1] + ' ' + f(n % x[0]);
            };
            var t = n ? f(n).replace(/\s+/g, ' ').trim() + ' rupiah' : 'nol rupiah';
            return t.charAt(0).toUpperCase() + t.slice(1);
        }
    },

    view: {
        // satu kolom: kunci kolom dataset atau "#hitung" -> { t: judul, v: fungsi(baris) -> html }
        kol: function(tb, k) { return ui.kolom(tb, [k], hitung.kol)[0]; },
        // pasangan judul: nilai dari daftar kunci (info di atas tabel, ringkasan jumlah di bawah tabel)
        pasang: function(tb, keys, r, kelas) {
            if (!keys) { return ''; }
            return '<dl class="' + kelas + '">' + keys.map(function(k) { var o = cetak.view.kol(tb, k); return '<div><dt>' + o.t + '</dt><dd>' + o.v(r) + '</dd></div>'; }).join('') + '</dl>';
        },
        // kop: logo (appInfo.kop.logo atau logo pustaka svg/), nama organisasi, baris alamat; kop "ringkas" hanya baris pertama
        kop: function(c) {
            var k = appInfo.kop || {}, a = k.alamat || [];
            return '<div class="dok-kop">' + (k.logo ? '<img src="' + ui.esc(k.logo) + '" alt="">' : '<img data-src="?donat/80x80" alt="">') +
                '<div><h2>' + ui.esc(appInfo.organisasi) + '</h2>' + (c.kop === 'ringkas' ? a.slice(0, 1) : a).map(function(x) { return '<p>' + ui.esc(x) + '</p>'; }).join('') + '</div></div>';
        },
        // judul dokumen, nomor, dan tanggal (kota dari appInfo.kop.kota bila ada); c.tgl = tanggal YYYY-MM-DD langsung (tabel), tanpa rekaman
        judul: function(c, r) {
            var k = appInfo.kop || {}, tgl = c.tanggal ? ui.nilai(c.tb, c.tanggal, r[c.tanggal]) : (c.tgl ? ui.tgl(c.tgl) : '');
            return '<div class="dok-judul"><h1>' + ui.esc(c.judul) + '</h1>' + (c.nomor ? '<p>No: <b>' + ui.nilai(c.tb, c.nomor, r[c.nomor]) + '</b></p>' : '') +
                (tgl ? '<p>' + (k.kota ? ui.esc(k.kota) + ', ' : '') + tgl + '</p>' : '') + '</div>';
        },
        // tanda tangan: tiap entri [judul, nama, jabatan]; nama kosong = garis kosong untuk diisi tangan
        ttd: function(l) {
            return '<div class="dok-ttd">' + l.map(function(t) { return '<div><p>' + ui.esc(t[0]) + ',</p><b>' + ui.esc(t[1]) + '</b>' + (t[2] ? '<p>' + ui.esc(t[2]) + '</p>' : '') + '</div>'; }).join('') + '</div>';
        },
        catatan: function(l) { return '<div class="dok-cat"><b>Catatan</b><ul>' + l.map(function(x) { return '<li>' + ui.esc(x) + '</li>'; }).join('') + '</ul></div>'; },
        // dokumen lengkap dari cetak.model.data
        dok: function(m) {
            var c = m.c, r = m.r, v = cetak.view, a = c.anak, t = c.terbilang ? v.kol(c.tb, c.terbilang) : null;
            return '<article class="dok"><header class="dok-atas">' + v.kop(c) + v.judul(c, r) + '</header>' + v.pasang(c.tb, c.meta, r, 'dok-meta') +
                (a ? '<div class="gTable">' + ui.table(ui.kolom(a.tb, a.cols || ui.kolomDasar(a.tb, 6, [ui.fk(a.tb, c.tb)]), hitung.kol), m.rows) + '</div>' : '') +
                v.pasang(c.tb, c.ringkas, r, 'dok-ring') + (t ? '<p class="dok-terb">Terbilang: <b>' + ui.esc(cetak.model.terbilang(cetak.model.angka(t.v(r)))) + '</b></p>' : '') +
                (c.ttd ? v.ttd(c.ttd) : '') + (c.catatan ? v.catatan(c.catatan) : '') + '</article>';
        },
        // tabel: templat yang sama dengan dokumen (kop penuh, judul, tanggal cetak), isi = tabel dari ui.tbl, kaki = jumlah baris
        tabel: function(m) {
            var v = cetak.view, o = m.o;
            return '<article class="dok dok-tabel"><header class="dok-atas">' + v.kop({}) + v.judul({ judul: o.judul, tgl: cetak.model.hariIni() }, {}) + '</header>' +
                '<div class="gTable">' + ui.table(o.cols, m.rows) + '</div><p class="dok-foot">Jumlah baris: <b>' + m.rows.length + '</b></p></article>';
        },
        // bar aksi satu-satunya jalan ke printer: Kembali, chip (opsional), dan Cetak
        bar: function(chips) {
            return '<div class="aksi-bar">' + ui.btn('Kembali', 'prev', 'history.back()', true) + chips + ui.btn('Cetak', 'printer', 'cetak.controller.cetak()', true, 'Info') + '</div>';
        },
        // bar dokumen: chip jenis bila tabel punya lebih dari satu jenis
        aksi: function(j, id, tb) {
            var l = cetak.model.jenis(tb);
            return cetak.view.bar(l.length > 1 ? l.map(function(x) { return ui.chip(ui.esc(appCetak[x].judul), x === j, "navigate('cetak/dok/" + x + '.' + id + "')"); }).join('') : '');
        }
    },

    controller: {
        // param = jenis.id (slug rute huruf kecil, mis. nota.1)
        dok: function(p) {
            var s = String(p || '').split('.'), m = cetak.model.data(s[0], s[1]);
            d.gebi('content').innerHTML = m ? cetak.view.aksi(s[0], s[1], m.c.tb) + cetak.view.dok(m) : '<p>Dokumen tidak ditemukan.</p>';
            ui.gambar();
        },
        // param = id tabel (kunci ui.tbl, huruf kecil; tab anak: kunci.tabel)
        tabel: function(p) {
            var m = cetak.model.tabel(p);
            d.gebi('content').innerHTML = m ? cetak.view.bar('') + cetak.view.tabel(m) : cetak.view.bar('') + '<p>Tabel tidak tersedia. Buka dari halaman asal, lalu pilih Cetak.</p>';
            ui.gambar();
        },
        // satu-satunya pemanggil window.print() di aplikasi
        cetak: function() { window.print(); }
    }
};
