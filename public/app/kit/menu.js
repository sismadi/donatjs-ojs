/* Menu aplikasi dari menu.data.js (menuData: nav + rute). Sidebar datar: tiap grup = satu item. Di ponsel (<= 450 px) menjadi bar bawah 5 slot (field slot di menu.data.js; slot yang sama = tombol Lainnya + sheet; slot tengah = lingkaran);
   isi grup tampil sebagai menu kiri halaman lewat ui.subnav (pola dkelas.js), di layar <= 900 px menjadi tabs gaya Master (ui.tabs). Menu baru: tambahkan di menu.data.js, bukan di index.html.
   Komponen bersama: lihat ui di app.js. */
var menu = {
    RUTE: menuData.rute,

    // menu per peran: nav[].peran = ["Admin", ...] (kosong = semua); tanpa sesi atau tanpa auth.peran, semua menu tampil. Grup tanpa isi tersisa disembunyikan
    nav: function() {
        var p = window.auth && auth.peran ? auth.peran() : '';
        if (!p) { return menuData.nav; }
        var ok = menuData.nav.filter(function(n) { return !n.peran || n.peran.indexOf(p) >= 0; });
        return ok.filter(function(n) { return n.url || n.parent_id || ok.some(function(x) { return x.parent_id == n.id; }); });
    },
    anak: function(id) { return menu.nav().filter(function(n) { return n.parent_id == id; }); },
    path: function(n) { return menu.RUTE[n.url] || (n.url ? 'halaman/halaman/' + n.url : ''); },
    // kunci halaman = modul/fungsi (param diabaikan, mis. chip LRA Unit/Perusahaan tetap satu menu)
    kunci: function(p) { return String(p || '').toLowerCase().split('/').slice(0, 2).join('/'); },
    // item menu halaman sekarang
    aktif: function() {
        var k = menu.kunci((window.location.search || '').replace('?', ''));
        var a = menu.nav().find(function(n) { return n.url && menu.kunci(menu.path(n)) === k; });
        // halaman detail bertab (modul/detail/param) ikut menu halaman induknya
        if (!a && k.split('/')[1] === 'detail') { a = menu.nav().find(function(n) { return n.url && menu.path(n).split('/')[0] === k.split('/')[0]; }); }
        return a;
    },
    // grup (menu utama) dari item n
    induk: function(n) { return n && n.parent_id ? menu.nav().find(function(x) { return x.id == n.parent_id; }) : n; },

    // ---- bar bawah ponsel (<= 450 px): maks 5 slot; grup dengan slot sama digabung jadi satu tombol "Lainnya" (sheet) ----
    MOBILE: '(max-width: 450px)',
    LAINNYA: { nama: 'Lainnya', singkat: 'Lainnya', ikon: 'kebab' },
    ponsel: function() { return !!(window.matchMedia && window.matchMedia(menu.MOBILE).matches); },
    // kelompok per slot, urut slot: [{slot, items:[menu utama]}]
    slot: function() {
        var m = {};
        menu.anak(0).forEach(function(n) { var k = n.slot || 99; (m[k] = m[k] || []).push(n); });
        return Object.keys(m).map(Number).sort(function(a, b) { return a - b; }).map(function(k) { return { slot: k, items: m[k] }; });
    },
    // kunci li menu utama yang aktif untuk grup g ('more' bila g ikut tombol Lainnya di ponsel)
    kunciLi: function(g) {
        if (!g) { return ''; }
        if (menu.ponsel()) { var s = menu.slot().find(function(x) { return x.items.some(function(i) { return i.id == g.id; }); }); if (s && s.items.length > 1) { return 'more' + s.slot; } }
        return String(g.id);
    },

    item: function(n, extra) {
        var kids = menu.anak(n.id), e = ui.esc, p = kids.length ? menu.path(kids[0]) : menu.path(n);
        return '<li data-grp="' + (n.key || n.id) + '"' + (extra ? ' class="' + extra + '"' : '') + ' title="' + e(n.deskripsi) + '" onclick="navigate(\'' + e(p) + '\')"><img data-src="?' + e(n.ikon) + '/32x32" alt=""><span class="lg">' + e(n.nama) + '</span><span class="sg">' + e(n.singkat || n.nama) + '</span></li>';
    },
    // tombol Lainnya (membuka sheet berisi grup-grup slot tsb)
    itemLainnya: function(k) {
        var e = ui.esc, L = menu.LAINNYA;
        return '<li data-grp="more' + k + '" onclick="menu.buka(' + k + ')"><img data-src="?' + e(L.ikon) + '/32x32" alt=""><span class="lg">' + e(L.nama) + '</span><span class="sg">' + e(L.singkat) + '</span></li>';
    },
    build: function() {
        var ul = document.getElementById('leftmenu'); if (!ul) { return; }
        var hp = menu.ponsel(), html;
        if (hp) {
            var sl = menu.slot();
            // slot tengah (bila jumlah slot ganjil) = lingkaran yang menonjol di atas bar
            var tengah = sl.length % 2 ? Math.floor(sl.length / 2) : -1;
            html = sl.map(function(s, i) { return s.items.length > 1 ? menu.itemLainnya(s.slot) : menu.item(s.items[0], i === tengah ? 'item' : ''); }).join('');
        } else { html = menu.anak(0).map(function(n) { return menu.item(n); }).join(''); }
        if (ul.getAttribute('data-mode') === (hp ? 'hp' : 'dt') && ul.children.length) { return; }
        ul.setAttribute('data-mode', hp ? 'hp' : 'dt'); ul.innerHTML = html;
        ui.gambar(); menu.sync();
    },
    // sheet Lainnya: daftar grup slot k; pilih grup -> buka halaman pertamanya
    buka: function(k) {
        var s = menu.slot().find(function(x) { return x.slot == k; }); if (!s) { return; }
        var e = ui.esc, g = menu.induk(menu.aktif());
        var sh = document.getElementById('lainnya');
        if (!sh) { sh = document.createElement('div'); sh.id = 'lainnya'; sh.className = 'lainnya'; document.body.appendChild(sh); }
        sh.innerHTML = '<div class="lainnya-bg" onclick="menu.tutup()"></div><div class="lainnya-box" role="dialog" aria-label="Menu lainnya"><div class="lainnya-grip"></div><h3>Menu ' + e(menu.LAINNYA.nama) + '</h3><ul>' +
            s.items.map(function(n) {
                var kids = menu.anak(n.id), p = kids.length ? menu.path(kids[0]) : menu.path(n);
                return '<li' + (g && g.id == n.id ? ' class="active"' : '') + ' onclick="navigate(\'' + e(p) + '\')"><img data-src="?' + e(n.ikon) + '/32x32" alt=""><div><b>' + e(n.nama) + '</b><small>' + (kids.length ? kids.length + ' menu' : e(n.deskripsi)) + '</small></div></li>';
            }).join('') + '</ul></div>';
        ui.gambar();
        requestAnimationFrame(function() { sh.classList.add('open'); });
    },
    tutup: function() { var sh = document.getElementById('lainnya'); if (sh) { sh.classList.remove('open'); } },
    // menu kiri halaman: saudara item aktif dalam grupnya (kosong untuk menu tanpa grup); desktop = daftar kiri, layar kecil = tabs gaya Master (ui.tabs)
    subnav: function() {
        var a = menu.aktif(); if (!a || !a.parent_id) { return ''; }
        var it = menu.anak(a.parent_id).map(function(n) { return { t: n.nama, go: menu.path(n), on: n.id === a.id }; });
        return ui.subnav(it) + ui.tabs(it);
    },
    // tandai menu utama dari halaman sekarang
    sync: function() {
        var k = menu.kunciLi(menu.induk(menu.aktif()));
        document.querySelectorAll('#leftmenu li.active').forEach(function(x) { x.classList.remove('active'); });
        var li = k && document.querySelector('#leftmenu li[data-grp="' + k + '"]'); if (li) { li.classList.add('active'); }
    }
};

(function() {
    var asli = window.navigate;
    // panel samping (drawer) ditutup saat pindah halaman
    window.navigate = function(path) { d.closePanel(); menu.tutup(); asli(path); menu.sync(); };
    window.addEventListener('popstate', function() { menu.sync(); });
    document.addEventListener('DOMContentLoaded', function() { menu.build(); });
    // pindah desktop <-> ponsel (putar layar, ubah ukuran): susun ulang menu utama
    if (window.matchMedia) { var mq = window.matchMedia(menu.MOBILE), ulang = function() { menu.tutup(); menu.build(); }; if (mq.addEventListener) { mq.addEventListener('change', ulang); } else if (mq.addListener) { mq.addListener(ulang); } }
})();
