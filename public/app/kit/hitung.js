/* Hitungan bersama (generik): semua rumus dibaca dari appHitung di config.js, tidak ada rumus domain di kode ini.
   Dipakai bersama oleh kolom hitung halaman daftar ("#nama" di cols), laporan.js, beranda.js, dan cetak/.
   Entri appHitung[nama] = { tb: tabel pemilik baris, t: judul kolom, fmt: "angka" (bawaan rupiah), dan SATU rumus:
     kali: [a, b]                  hasil kali dua kolom baris
     kurang: [a, b]                selisih a - b
     jumlah: {tb, kol}             jumlah kol di baris tabel anak (tb punya kolom ref ke tabel pemilik)
     n: tabelAnak                  banyak baris anak }
   a, b, kol = nama kolom, atau "#nama" untuk hitungan lain. Angka rupiah selalu bilangan bulat. Komponen bersama: lihat ui di app.js. */
var hitung = {
    // nilai angka satu kolom baris r; "#nama" = hitungan appHitung
    v: function(k, r) { return k.charAt(0) === '#' ? hitung.angka(k.slice(1), r) : Number(r[k] || 0); },

    angka: function(nama, r) {
        var h = appHitung[nama];
        if (h.kali) { return Math.round(h.kali.reduce(function(s, k) { return s * hitung.v(k, r); }, 1)); }
        if (h.kurang) { return hitung.v(h.kurang[0], r) - hitung.v(h.kurang[1], r); }
        var tb = h.n || h.jumlah.tb, fk = ui.fk(tb, h.tb), anak = ui.baris(tb).filter(function(x) { return x[fk] == r.id; });
        return h.n ? anak.length : anak.reduce(function(s, x) { return s + hitung.v(h.jumlah.kol, x); }, 0);
    },

    // teks tampil angka n untuk kolom k tabel tb: rupiah bila kolom rp atau hitungan tanpa fmt "angka"
    tampil: function(tb, k, n) {
        var rp = k.charAt(0) === '#' ? appHitung[k.slice(1)].fmt !== 'angka' : ui.tipe(tb, k).nama === 'rp';
        return rp ? ui.uang(n) : Number(n).toLocaleString('id-ID');
    },

    // baris tabel tb yang cocok dengan saring = {kolom: nilai} (kosong = semua)
    baris: function(tb, saring) {
        return ui.baris(tb).filter(function(r) { return Object.keys(saring || {}).every(function(k) { return r[k] == saring[k]; }); });
    },
    jumlah: function(rows, k) { return rows.reduce(function(s, r) { return s + hitung.v(k, r); }, 0); },

    // kelompokkan baris tabel tb menurut kolom per: ref = semua baris tabel acuan, date = per bulan, lainnya = nilai kolom
    // hasil [{l: label, rows: [baris]}]
    kelompok: function(tb, per, rows) {
        var t = ui.tipe(tb, per), g = {}, urut = [];
        var add = function(key, l) { if (!g[key]) { g[key] = { l: l, rows: [] }; urut.push(key); } return g[key]; };
        if (t.nama === 'ref') { ui.baris(t.arr).forEach(function(x) { add(String(x.id), ui.label(x)); }); }
        rows.forEach(function(r) {
            var v = String(r[per]), b = t.nama === 'date' ? v.slice(0, 7) : v;
            add(b, t.nama === 'date' ? b.slice(5) + '/' + b.slice(0, 4) : t.nama === 'ref' ? ui.label(ui.rec(t.arr, r[per])) : v).rows.push(r);
        });
        if (t.nama === 'date') { urut.sort(); }
        return urut.map(function(k) { return g[k]; });
    },

    // kolom hitung untuk ui.kolom: { t: judul, s: gaya, f: fungsi(baris) -> html }
    kol: {}
};
Object.keys(appHitung).forEach(function(k) {
    var h = appHitung[k];
    hitung.kol[k] = { t: h.t, s: 'text-align:right', f: function(r) { return hitung.tampil(h.tb, '#' + k, hitung.angka(k, r)); } };
});
