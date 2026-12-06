/* Laporan (tabel baca-saja + Cetak), generik: setiap laporan dibaca dari appLaporan di config.js, tidak ada laporan domain di kode ini.
   Entri appLaporan[id] = { judul, sub, tb: tabel sumber, per: kolom pengelompok (ref | date | option), pJudul?: judul kolom pengelompok, kolom: [[judul, kolom?]], chip: kolom option penyaring? }
   kolom tanpa nama kolom = banyak baris; dengan nama kolom atau "#hitungan" = jumlahnya (hitung.js). chip = pilihan variasi lewat param rute (huruf kecil).
   Rute: lap/<id>/<param>. Menu kiri dari menu.subnav; Cetak dan Ekspor CSV dari ui.laporan. Komponen bersama: lihat ui di app.js. */
var lap = {
    st: {},

    model: {
        // baris laporan: [{l: label kelompok, rows}] setelah disaring param p (nilai chip huruf kecil)
        data: function(c, p) {
            var rows = hitung.baris(c.tb);
            if (c.chip && p !== 'semua') { rows = rows.filter(function(r) { return String(r[c.chip]).toLowerCase() === p; }); }
            return hitung.kelompok(c.tb, c.per, rows);
        },
        // nilai chip yang sah (huruf kecil) untuk param rute
        opsi: function(c) { return String(ui.tipe(c.tb, c.chip).arr).split(','); }
    },

    view: {
        // chip pilihan satu laporan (param rute): pasangan [param, teks]
        pilih: function(fn, opsi, p) {
            return opsi.map(function(o) { return ui.chip(o[1], o[0] === p, "navigate('lap/" + fn + '/' + o[0] + "')"); }).join('');
        }
    },

    controller: {
        // tampilkan laporan id; param p memilih variasi chip
        tampil: function(id, p) {
            var c = appLaporan[id], opsi = c.chip ? lap.model.opsi(c) : [];
            p = String(p || '').toLowerCase(); p = opsi.some(function(o) { return o.toLowerCase() === p; }) ? p : 'semua';
            var rows = lap.model.data(c, p).map(function(g) {
                var o = { b: g.l };
                c.kolom.forEach(function(k, i) { o['k' + i] = k[1] ? hitung.tampil(c.tb, k[1], hitung.jumlah(g.rows, k[1])) : String(g.rows.length); });
                return o;
            });
            var cols = [[c.pJudul || ui.judul(c.per), 'b']].concat(c.kolom.map(function(k, i) { return [k[0], 'k' + i, 1]; }));
            ui.laporan(c.judul, c.sub, cols, rows, c.chip ? lap.view.pilih(id, [['semua', 'Semua']].concat(opsi.map(function(o) { return [o.toLowerCase(), o]; })), p) : '');
        },
        view: function() { lap.controller[Object.keys(appLaporan)[0]](); }
    }
};
Object.keys(appLaporan).forEach(function(k) { lap.controller[k] = function(p) { lap.controller.tampil(k, p); }; });
