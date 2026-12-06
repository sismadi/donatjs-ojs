/* Halaman daftar generik (meniru pola mkuliah.js: ui.listPage, ui.filter, ui.list, klik baris -> ui.drawer, Edit -> form DonatJS).
   Data dari dataset.js; kolom, filter, pencarian, ringkasan drawer, form dan rincian anak dibaca dari dataset[tb].tipe (ui di app.js),
   konfigurasi di app.data.js hanya untuk hal yang tidak bisa dibaca dari dataset (alur status, kolom hitung, tabel anak).
   Pilihan seperti jenis dokumen atau level Unit/Perusahaan = chip filter (bukan menu terpisah); menu kiri halaman dari menu.subnav (pola dkelas.js).
   Pola: crud.buat(kunci, cfg) memasang var window[kunci] = { st, model, view, controller } seperti modul biasa. Rute: kunci/kunci/1.
   Tabel yang membuka tabel lain (cfg.anak): klik baris induk -> HALAMAN detail bertab (rute kunci/detail/param), satu tab per tabel anak;
   klik baris tabel anak -> bila tabel itu punya anak lagi, halaman detail berikutnya (tabs lagi, bisa bersarang); bila tidak -> drawer edit.
   param = id.tab.id.tab... (mis. 1.geser atau 1.geser.2); breadcrumb dan tombol Kembali naik satu tingkat.
   cfg.anak = ["tabel", {"tb":"tabel","anak":[...],"cols":[...]}]; satu tabel hanya boleh muncul satu kali per modul.
   Komponen bersama: lihat ui di app.js. */
var crud = {
    MAKS_KOLOM: 7,   // kolom tabel inti; selebihnya di drawer
    MAKS_FILTER: 4,

    buat: function(key, c) {
        var tb = c.tb, e = ui.esc, anak = c.anak || [], M = window[key] = {}, fil = c.filter || ui.filterDasar(tb, crud.MAKS_FILTER);

        M.st = { f: {}, list: { q: '', rpp: 10, page: 1 }, lv: null, par: '', sub: { q: '', rpp: 10, page: 1 } };

        // pohon tabel anak: M.node[tabel] = { tb, induk, anak: [node], cols }; M.root = tabel utama
        M.node = {};
        var norm = function(a, induk) {
            return (a || []).map(function(x) {
                x = typeof x === 'string' ? { tb: x } : x;
                var n = { tb: x.tb, induk: induk, cols: x.cols };
                n.anak = norm(x.anak, x.tb); M.node[x.tb] = n; return n;
            });
        };
        M.root = { tb: tb, induk: '', anak: norm(c.anak, tb) };
        var kfk = function(n) { return ui.fk(n.tb, n.induk); };

        M.model = {
            data: function() { return ui.data(tb); },
            find: function(id) { return ui.rec(tb, id); },
            row: function(r) { return ui.baris2(tb, r); },
            all: function() { return ui.baris(tb).map(M.model.row); },
            rows: function() { return ui.filterRows(M.model.all(), M.view.filters, M.st.f, M.st.list.q, M.view.cari); },
            // rincian anak: baris tabel t2 milik induk id
            anak: function(t2, id) { var fk = kfk(M.node[t2]); return ui.baris(t2).filter(function(x) { return x[fk] == id; }).map(function(x) { return ui.baris2(t2, x); }); },
            // baris tab anak nt milik induk halaman yang dibuka, setelah pencarian tab
            anakRows: function(nt) { var lv = M.st.lv, L = lv[lv.length - 1]; return ui.filterRows(M.model.anak(nt.tb, L.id), [], {}, M.st.sub.q, ui.cariDasar(nt.tb)); },
            // param rute dari daftar tingkat: [{id, tab}] -> "id.tab.id.tab"; tanpa tab di tingkat terakhir bila tab = ''
            param: function(lv) { return lv.map(function(l) { return l.id + (l.tab ? '.' + l.tab : ''); }).join('.'); },
            // param rute -> daftar tingkat [{node, id, tab}], null bila rekaman tidak ada
            parse: function(p) {
                var s = String(p || '').split('.'), lv = [], node = M.root, i = 0;
                while (i < s.length && node) {
                    var kid = node.anak.filter(function(a) { return a.tb === s[i + 1]; })[0] || node.anak[0];
                    if (!ui.rec(node.tb, s[i])) { return null; }
                    lv.push({ node: node, id: s[i], tab: kid ? kid.tb : '' });
                    if (s[i + 2] === undefined || !kid) { break; }
                    node = kid; i += 2;
                }
                return lv.length ? lv : null;
            }
        };

        M.view = {
            cari: c.cari || ui.cariDasar(tb),
            filters: ui.filterDefs(tb, fil, ui.kunciChip(tb, fil)),
            cols: ui.kolom(tb, c.cols || ui.kolomDasar(tb, crud.MAKS_KOLOM), hitung.kol),
            bar: function() { return { fn: key + '.controller.filter', st: M.st.f, l: M.st.list, defs: M.view.filters, rows: M.model.all, kolom: M.view.cari, cari: { fn: key + '.controller.kset', ph: 'Cari ' + c.judul } }; },
            // sumber menu tabel Ekspor / Impor / Cetak untuk daftar utama (ui.aksiTabel)
            tabel: function() { return { tb: tb, judul: c.judul, cols: M.view.cols, rows: M.model.rows, sesudah: M.controller.view }; },
            // kolom tabel anak (node n): dari cfg node, bila tidak ada dari dataset
            colsAnak: function(n) { return ui.kolom(n.tb, n.cols || ui.kolomDasar(n.tb, 6, [kfk(n)]), hitung.kol); },
            // sumber menu tabel untuk tab anak nt di bawah rekaman L: Impor selalu menetapkan kunci induknya
            tabelAnak: function(nt, L) {
                var tetap = {}; tetap[kfk(nt)] = Number(L.id);
                return { tb: nt.tb, judul: ui.judul(nt.tb), cols: M.view.colsAnak(nt), rows: function() { return M.model.anakRows(nt); }, tetap: tetap, sesudah: M.controller.view };
            },
            // ringkasan satu rekaman (kartu di atas tabs): kolom kosong dilewati
            info: function(t, r) {
                var h = ui.data(t).tipe.filter(function(x) { return x.nama !== 'hidden' && r[x.id] !== '' && r[x.id] != null; }).map(function(x) {
                    return '<div><small>' + e(ui.judul(x.id)) + '</small><b>' + ui.nilai(t, x.id, r[x.id]) + '</b></div>';
                }).join('');
                return '<div class="info-grid">' + h + '</div>';
            },
            // tab antar tabel anak: [{t, n, on, go}] -> ui.tabBar
            tabs: function(lv) {
                var L = lv[lv.length - 1];
                return ui.tabBar(L.node.anak.map(function(a) {
                    var lv2 = lv.slice(0, -1).concat([{ id: L.id, tab: a.tb }]);
                    return { t: ui.judul(a.tb), n: M.model.anak(a.tb, L.id).length, on: a.tb === L.tab, go: key + '/detail/' + M.model.param(lv2) };
                }));
            },
            // remah roti: Judul > Rekaman > Tab > Rekaman ...
            crumb: function(lv) {
                var a = function(go, t) { return '<a href="javascript:void(0)" onclick="navigate(\'' + go + '\')">' + e(t) + '</a>'; };
                var h = a(key + '/' + key + '/1', c.judul);
                lv.forEach(function(l, i) {
                    var r = ui.rec(l.node.tb, l.id), last = i === lv.length - 1;
                    h += ' <span>&rsaquo;</span> ' + (last ? '<b>' + e(ui.label(r) || '#' + l.id) + '</b>' : a(key + '/detail/' + M.model.param(lv.slice(0, i + 1)), ui.label(r) || '#' + l.id) + ' <span>&rsaquo;</span> ' + e(ui.judul(l.tab)));
                });
                return '<nav class="crumb">' + h + '</nav>';
            }
        };

        M.controller = {
            // satu pintu untuk d.url(modul) setelah simpan: halaman detail bila sedang di dalamnya, selain itu daftar
            view: function() { if (M.st.lv) { M.controller.halaman(); } else { M.controller.lihat(); } },

            lihat: function() {
                d.gebi('content').innerHTML = ui.listPage(ui.head(c.judul, c.sub || ''),
                    '<div class="aksi-bar" style="flex-basis:100%">' + ui.btn('Tambah', 'plus', key + '.controller.tambah()', true) + ui.aksiTabel(key, M.view.tabel()) + '</div>' + ui.filter(M.view.bar()), menu.subnav());
                ui.tabsFit(); M.controller.draw();
            },
            filter: function(k, v) { ui.filterSet(M.st.f, M.st.list, k, v, M.view.filters); M.controller.draw(); },
            kset: function(k, v) { ui.query(M.st.list, k, v); M.controller.draw(); },
            go: function(n) { M.st.list.page = n; M.controller.draw(); },
            draw: function() { ui.filter(M.view.bar(), true); ui.list({ rows: M.model.rows(), l: M.st.list, cols: M.view.cols, click: key + '.controller.buka', go: key + '.controller.go' }); },

            tambah: function() {
                // nilai awal = filter yang sedang aktif (mis. chip Jenis = SPP)
                var b = ui.kosong(tb);
                M.view.filters.forEach(function(f) { if (ui.filterAktif(M.st.f[f.k])) { b[f.k] = M.st.f[f.k]; } });
                if (c.alur) { b.status = c.alur[0]; }
                ui.form(key, tb, b, 'Tambah ' + c.judul);
            },

            // klik baris daftar: punya tabel anak -> halaman detail bertab; tidak -> drawer ringkasan
            buka: function(id) { if (M.root.anak.length) { navigate(key + '/detail/' + id); } else { M.controller.edit(id); } },

            // drawer ringkasan (tabel tanpa anak); "Edit" = form DonatJS
            edit: function(id, mode) {
                var r = M.model.find(id); if (!r) { return; }
                var ring = ui.detail(M.model.data().tipe.filter(function(t) { return t.nama !== 'hidden'; }).map(function(t) { return [ui.judul(t.id), ui.nilai(tb, t.id, r[t.id])]; }));
                ui.drawer({ judul: ui.label(r) || (c.judul + ' #' + id), tb: tb, modul: key, row: r, mode: mode, aksi: M.controller.tombolAlur(id), ringkas: ring,
                    back: key + '.controller.edit(' + id + ')', edit: key + '.controller.edit(' + id + ",'form')", hapus: key + '.controller.hapus(' + id + ')' });
            },
            tombolAlur: function(id) {
                var r = M.model.find(id), i = c.alur ? c.alur.indexOf(r.status) : -1;
                return i >= 0 && i < c.alur.length - 1 ? ui.btn('Lanjut: ' + c.alur[i + 1], 'check', key + '.controller.alur(' + id + ')', true, 'Add') : '';
            },
            // tombol Cetak: dokumen pertama untuk tabel ini di appCetak (jenis lain = chip di halaman cetak); kosong bila tidak ada
            tombolCetak: function(id) {
                var j = window.cetak ? cetak.model.jenis(tb)[0] : '';
                return j ? ui.btn('Cetak', 'printer', "navigate('cetak/dok/" + j + '.' + id + "')", true, 'Info') : '';
            },
            alur: function(id) {
                var r = M.model.find(id), i = c.alur.indexOf(r.status); if (i < 0 || i >= c.alur.length - 1) { return; }
                ui.ubah(tb, r, { status: c.alur[i + 1] }, function() {
                    d.info('Status: ' + c.alur[i + 1]);
                    if (M.st.lv) { M.controller.halaman(); } else { M.controller.draw(); M.controller.edit(id); }
                });
            },
            hapus: function(id) {
                var r = M.model.find(id); if (!r) { return; }
                ui.hapusRow(tb, id, 'Hapus ' + c.judul, 'Yakin menghapus <b>' + e(ui.label(r) || '#' + id) + '</b>? Tindakan ini tidak dapat dibatalkan.', M.controller[key]);
            },

            // ---- halaman detail bertab: rute kunci/detail/param ----
            detail: function(p) {
                var lv = M.model.parse(p);
                if (!lv) { M.controller[key](); return; }
                var par = M.model.param(lv);
                if (par !== M.st.par) { M.st.sub = { q: '', rpp: 10, page: 1 }; M.st.par = par; }
                M.st.lv = lv; M.controller.halaman();
            },
            halaman: function() {
                var lv = M.st.lv, L = lv[lv.length - 1], r = M.model.find2(L);
                if (!r) { M.controller[key](); return; }
                var aksi = ui.btn('Kembali', 'prev', key + '.controller.naik()', true) +
                    (lv.length === 1 ? M.controller.tombolAlur(L.id) + M.controller.tombolCetak(L.id) : '') +
                    ui.btn('Edit', 'pen', key + ".controller.fm('" + L.node.tb + "'," + L.id + ')', true);
                var nt = L.node.anak.filter(function(a) { return a.tb === L.tab; })[0];
                var isi = M.view.crumb(lv) + '<div class="aksi-bar">' + aksi + '</div>' + M.view.info(L.node.tb, r) + M.view.tabs(lv) +
                    '<div class="tab-isi"><div class="aksi-bar">' + ui.btn('Tambah ' + ui.judul(L.tab), 'plus', key + '.controller.ab_' + L.tab + '(' + L.id + ')', true) + ui.aksiTabel(key + '.' + L.tab, M.view.tabelAnak(nt, L)) + '</div>' +
                    '<div style="display:flex;gap:8px;flex-wrap:wrap;margin:0 0 8px">' + ui.search(key + '.controller.sset', M.st.sub, 'Cari ' + ui.judul(L.tab)) + '</div>' +
                    '<div id="table" class="gTable"></div><div id="paging" class="gpaging" style="margin-top:10px"></div></div>';
                d.gebi('content').innerHTML = ui.panel(ui.head(ui.label(r) || (c.judul + ' #' + L.id), c.judul + (lv.length > 1 ? ' &rsaquo; ' + e(ui.judul(L.node.tb)) : '')), isi, menu.subnav());
                ui.tabsFit(); M.controller.drawTab(nt);
            },
            drawTab: function(nt) {
                var lv = M.st.lv, L = lv[lv.length - 1];
                nt = nt || L.node.anak.filter(function(a) { return a.tb === L.tab; })[0]; if (!nt) { return; }
                ui.list({ rows: M.model.anakRows(nt), l: M.st.sub, cols: M.view.colsAnak(nt), click: key + '.controller.a_' + nt.tb, go: key + '.controller.sgo' });
            },
            sset: function(k, v) { ui.query(M.st.sub, k, v); M.controller.drawTab(); },
            sgo: function(n) { M.st.sub.page = n; M.controller.drawTab(); },
            // naik satu tingkat: ke halaman detail induk, atau ke daftar
            naik: function() {
                var lv = M.st.lv;
                if (lv && lv.length > 1) { navigate(key + '/detail/' + M.model.param(lv.slice(0, -1))); } else { navigate(key + '/' + key + '/1'); }
            },
            // drawer edit (form DonatJS) satu rekaman tabel t2
            fm: function(t2, id) {
                var x = ui.rec(t2, id); if (!x) { return; }
                ui.drawer({ judul: (ui.label(x) || ui.judul(t2)) + (t2 === tb ? '' : ' (' + ui.judul(t2) + ')'), tb: t2, modul: key, row: x, mode: 'form', hapus: key + ".controller.hs('" + t2 + "'," + id + ')' });
            },
            // hapus rekaman t2 dari drawer edit; bila itu rekaman halaman yang sedang dibuka, naik satu tingkat
            hs: function(t2, id) {
                var x = ui.rec(t2, id); if (!x) { return; }
                ui.hapusRow(t2, id, 'Hapus ' + ui.judul(t2), 'Yakin menghapus <b>' + e(ui.label(x) || '#' + id) + '</b>? Tindakan ini tidak dapat dibatalkan.', function() {
                    var lv = M.st.lv, L = lv && lv[lv.length - 1];
                    if (L && L.node.tb === t2 && L.id == id) { if (lv.length > 1) { M.controller.naik(); } else { M.controller[key](); } } else { M.controller.view(); }
                });
            }
        };
        M.model.find2 = function(L) { return ui.rec(L.node.tb, L.id); };

        // tabel anak: a_<tabel> (klik baris: punya anak -> halaman detail lebih dalam, tidak -> drawer edit), ab_<tabel> (tambah)
        Object.keys(M.node).forEach(function(t2) {
            var n = M.node[t2], fk = kfk(n);
            M.controller['a_' + t2] = function(id) {
                if (!ui.rec(t2, id)) { return; }
                if (n.anak.length) { navigate(key + '/detail/' + M.model.param(M.st.lv) + '.' + id); } else { M.controller.fm(t2, id); }
            };
            M.controller['ab_' + t2] = function(pid) { var b = ui.kosong(t2); b[fk] = pid; ui.form(key, t2, b, 'Tambah ' + ui.judul(t2)); };
        });

        M.controller[key] = function() {
            var dari = M.st.lv;   // kembali dari halaman detail: pencarian dan filter daftar dipertahankan
            M.st.lv = null; M.st.par = '';
            if (!dari) {
                M.st.list.q = ''; M.st.list.page = 1;
                M.view.filters.forEach(function(f) { M.st.f[f.k] = f.angka ? 0 : ''; });
            }
            M.controller.lihat();
        };
        return M;
    }
};
Object.keys(appModul).forEach(function(k) { crud.buat(k, appModul[k]); });
