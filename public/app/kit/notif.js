/* Notifikasi: lonceng + badge di kepala halaman (ui.head) dan menu atas landing (ui.navbar); daftar dibuka di drawer (d.sidePanel).
   Tidak ada data baru: pemberitahuan dihitung dari dataset lewat beranda.model.dokumen.
   Yang sudah dibaca disimpan di localStorage (kunci tabel:id:status, jadi perubahan status memunculkan pemberitahuan baru).
   Komponen bersama: lihat ui di app.js. */
var notif = {
    KUNCI: appInfo.prefix + '.notif',

    model: {
        // pemberitahuan yang perlu tindakan: baris berstatus appBeranda.tunggu (sama dengan beranda.model.tunggu). Aturan lain = satu forEach lagi yang mengisi o
        daftar: function() {
            var o = [], dibaca = notif.model.dibaca(), m = beranda.model;
            m.dokumen().forEach(function(x) {
                if (x.r.status !== appBeranda.tunggu) { return; }
                var k = m.modul(x.tb);
                o.push({ key: x.tb + ':' + x.r.id + ':' + x.r.status, modul: k, warna: ui.warna(x.r.status), urut: 0,
                    judul: (k && appModul[k] ? appModul[k].judul : ui.judul(x.tb)) + ' ' + appBeranda.tungguTeks, teks: x.r.nomor || x.r.nama || '#' + x.r.id });
            });
            o.forEach(function(n) { n.baca = dibaca.indexOf(n.key) >= 0; });
            return o.sort(function(a, b) { return (a.baca - b.baca) || (a.urut - b.urut); });
        },
        belum: function() { return notif.model.daftar().filter(function(n) { return !n.baca; }).length; },
        dibaca: function() { try { var a = JSON.parse(localStorage.getItem(notif.KUNCI) || '[]'); return Array.isArray(a) ? a : []; } catch (x) { return []; } },
        simpan: function(a) { try { localStorage.setItem(notif.KUNCI, JSON.stringify(a)); } catch (x) { } },
        tandai: function(key) { var a = notif.model.dibaca(); if (a.indexOf(key) < 0) { a.push(key); notif.model.simpan(a); } },
        tandaiSemua: function() { notif.model.simpan(notif.model.daftar().map(function(n) { return n.key; })); }
    },

    // lonceng + badge; dipanggil ui.head (kepala halaman) dan ui.navbar (menu atas landing)
    bell: function() {
        var n = notif.model.belum();
        return '<button type="button" class="nf-bell" title="Notifikasi" aria-label="Notifikasi" onclick="notif.controller.buka()"><img data-src="?bel/32x32" alt=""><span class="nf-badge"' + (n ? '' : ' hidden') + '>' + n + '</span></button>';
    },

    view: {
        item: function(n) {
            return '<li class="nf-item' + (n.baca ? '' : ' unread') + '" onclick="notif.controller.klik(\'' + ui.esc(n.key) + '\')"><i style="background:' + n.warna + '"></i><div><b>' + ui.esc(n.judul) + '</b><p>' + ui.esc(n.teks) + '</p></div></li>';
        },
        daftar: function(a) {
            var belum = a.filter(function(n) { return !n.baca; }).length;
            if (!a.length) { return '<p class="nf-empty">Tidak ada pemberitahuan.</p>'; }
            return '<div class="nf-tools"><span>' + belum + ' belum dibaca</span>' + (belum ? '<button type="button" onclick="notif.controller.semua()">Tandai semua dibaca</button>' : '') + '</div>' +
                '<ul class="nf-list">' + a.map(notif.view.item).join('') + '</ul>';
        }
    },

    controller: {
        // buka (atau segarkan) drawer
        buka: function() {
            var a = notif.model.daftar();
            ui.navToggle(false);
            d.sidePanel('Notifikasi', notif.view.daftar(a));
            notif.controller.badge();
        },
        // klik satu pemberitahuan: tandai dibaca lalu buka halaman modulnya (navigate menutup drawer)
        klik: function(key) {
            notif.model.tandai(key);
            var n = notif.model.daftar().filter(function(x) { return x.key === key; })[0];
            notif.controller.badge();
            if (n && n.modul) { navigate(n.modul + '/' + n.modul + '/1'); } else { notif.controller.buka(); }
        },
        semua: function() { notif.model.tandaiSemua(); notif.controller.buka(); d.info('Semua pemberitahuan ditandai dibaca'); },
        // samakan angka di semua lonceng yang tampil
        badge: function() {
            var n = notif.model.belum();
            document.querySelectorAll('.nf-badge').forEach(function(b) { b.textContent = n; b.hidden = !n; });
        }
    }
};
