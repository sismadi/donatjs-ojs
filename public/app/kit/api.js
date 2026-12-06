/* api.js (bersama) - mode API opsional: data tinggal di server (mis. Cloudflare Worker + D1), bukan di localStorage.
   Aktif HANYA bila config.js memuat appInfo.api (alamat dasar API pada origin yang sama, mis. "/api"). Tanpa appInfo.api berkas ini
   tidak mengubah apa pun, jadi aplikasi mode dataset tetap berjalan seperti semula. donat/donat.js tidak diubah: d.service
   (init, req) hanya ditimpa di sini. Muat SETELAH semua berkas kit lain (juga auth.js bila appInfo.login dipakai).

   Kontrak server (cookie sesi HttpOnly diatur server; skema kolom tetap dari <aplikasi>.data.js, server hanya mengirim isi baris):
     GET  {api}/data         -> {status, user:{id,nama,email,peran}, dataset:{tabel:{data:[...]}}}   baris yang boleh dilihat pengguna
     POST {api}/data         {t, mod:'create'|'update'|'delete', id, data} -> {status, tb, data:[...], extra:{tabel:[...]}}
                             galat: HTTP 4xx/5xx + {status:false, msg}; 401 = sesi habis
     POST {api}/auth/masuk   {email, password} -> {status, user}
     POST {api}/auth/daftar  {nama, email, password} -> {status}
     POST {api}/auth/keluar  -> {status}
   Menu per peran: menuData.nav[].peran = ["Admin", ...] (dibaca menu.js; kosong = semua peran). */
(function () {
    if (!window.appInfo || !appInfo.api) { return; }
    var dasar = String(appInfo.api).replace(/\/+$/, '');

    var api = window.api = {
        dasar: dasar,
        siap: false,   // dataset sudah dimuat untuk sesi ini

        // permintaan JSON ke server; galat dilempar sebagai Error(msg) dengan .status; .diam = sesi habis (sudah ditangani)
        minta: function (path, body) {
            var opt = { method: body === undefined ? 'GET' : 'POST', credentials: 'same-origin', headers: { 'Accept': 'application/json' } };
            if (body !== undefined) { opt.headers['Content-Type'] = 'application/json'; opt.body = JSON.stringify(body); }
            return fetch(dasar + path, opt).then(function (r) {
                return r.json().catch(function () { return { status: false, msg: 'Respons server tidak valid' }; }).then(function (j) {
                    if (r.ok && j.status !== false) { return j; }
                    var e = new Error(j.msg || ('Galat server (' + r.status + ')')); e.status = r.status;
                    if (r.status === 401 && path.indexOf('/auth/') !== 0) { api.habis(); e.diam = true; }
                    throw e;
                });
            }, function () { throw new Error('Tidak dapat menghubungi server'); });
        },

        // pasang baris dari server ke dataset (tabel utama, daftar penuh, dan tabel terdampak)
        terapkan: function (res) {
            var ganti = function (tb, rows) { if (dataset[tb] && Array.isArray(rows)) { dataset[tb].data = rows; } };
            if (res.dataset) { Object.keys(res.dataset).forEach(function (k) { ganti(k, res.dataset[k].data); }); }
            if (res.tb) { ganti(res.tb, res.data); }
            if (res.extra) { Object.keys(res.extra).forEach(function (k) { ganti(k, res.extra[k]); }); }
        },
        kosongkan: function () { Object.keys(dataset).forEach(function (k) { dataset[k].data = []; }); },

        // profil dari akun yang masuk (mengganti bawaan appInfo.profil)
        profil: function (u) {
            if (!u) { return; }
            appInfo.profil = Object.assign({}, appInfo.profil, { nama: u.nama, jabatan: u.peran, peran: u.peran, email: u.email, unit: appInfo.organisasi });
        },
        // sembunyikan kolom dari FORM menurut peran: appInfo.sembunyi = {"*": {tabel: [kolom]}, "Penulis": {tabel: [kolom]}}
        // (kemudahan tampilan saja; server tetap menimpa atau menolak nilai yang tidak boleh)
        sembunyikanForm: function () {
            var cfg = appInfo.sembunyi || {}, tb = d.service.param && d.service.param.t, panel = document.getElementById('panel-container');
            var ls = [].concat((cfg['*'] || {})[tb] || [], (cfg[auth.peran()] || {})[tb] || []);
            ls.forEach(function (k) {
                var el = panel && panel.querySelector('[id="' + k + '"]'), w = el && el.closest('.gInput');
                if (w) { w.classList.add('hide'); }
            });
        },
        // sesi lokal hanya berisi info tampilan (bukan rahasia); kuncinya cookie HttpOnly di server
        simpanSesi: function (u) { auth.db.set('auth_session', { id: u.id, name: u.nama, email: u.email, peran: u.peran, at: Date.now() }); api.profil(u); },
        menuUlang: function () {
            var ul = document.getElementById('leftmenu'); if (ul) { ul.removeAttribute('data-mode'); }
            if (window.menu) { menu.build(); }
        },
        // muat dataset sesudah masuk atau saat halaman dibuka dengan sesi lama
        boot: function (cb) {
            if (!auth.session()) { cb(); return; }
            api.minta('/data').then(function (res) {
                api.terapkan(res); api.simpanSesi(res.user); api.siap = true; api.menuUlang(); cb();
            }).catch(function (e) { if (e.diam) { return; } d.info(ui.esc(e.message)); cb(); });
        },
        // sesi berakhir di server: bersihkan lalu ke halaman masuk
        habis: function () {
            auth.db.del('auth_session'); api.kosongkan(); api.siap = false; api.menuUlang();
            auth.flash = 'Sesi berakhir. Silakan masuk lagi.'; navigate(auth.rute.beranda);
        }
    };

    // ---- data: d.service membaca dan menulis lewat server ----
    d.service.offline = false;
    d.service.init = function () { d.service.loaded = true; };
    d.service.req = function (param, cb) {
        if (param.mod === 'table') {   // pembacaan lama d.service.read(): dari dataset yang sudah dimuat
            var tb = param.nama || param.t;
            setTimeout(function () { cb(JSON.stringify({ status: true, tb: tb, tipe: dataset[tb].tipe, data: dataset[tb].data })); }, 0);
            return;
        }
        api.minta('/data', { t: param.t, mod: param.mod, id: param.id, data: param.data }).then(function (res) {
            api.terapkan(res); setTimeout(function () { cb(JSON.stringify(res)); }, 0);
        }).catch(function (e) { if (!e.diam) { d.info(ui.esc(e.message)); } });
    };

    // ---- form: kolom yang disembunyikan menurut peran ----
    var panelAsli = d.sidePanel;
    d.sidePanel = function () { var r = panelAsli.apply(this, arguments); api.sembunyikanForm(); return r; };

    // ---- rute: data dimuat dulu sebelum halaman pertama digambar ----
    var asli = window.url, sedang = false;
    window.url = function (id) {
        if (api.siap || !auth.session()) { return asli(id); }
        if (sedang) { return; }
        sedang = true;
        api.boot(function () { sedang = false; asli(id); });
    };

    // ---- auth: akun di server ----
    if (window.auth) {
        auth.peran = function () { var s = auth.session(); return s ? s.peran : ''; };
        auth.login = async function (ev) {
            ev.preventDefault();
            if (!auth.checkCap()) { return false; }
            var email = d.gebi('au-email').value.trim(), pw = d.gebi('au-pw').value;
            try {
                var r = await api.minta('/auth/masuk', { email: email, password: pw });
                api.simpanSesi(r.user);
                api.boot(function () { navigate(auth.rute.setelah); });
            } catch (e) { auth.msg(e.message); auth.refreshCap(); }
            return false;
        };
        auth.register = async function (ev) {
            ev.preventDefault();
            var name = d.gebi('au-name').value.trim(), email = d.gebi('au-email').value.trim();
            var pw = d.gebi('au-pw').value, pw2 = d.gebi('au-pw2').value;
            if (name.length < 2) { auth.msg('Nama minimal 2 karakter.'); return false; }
            if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { auth.msg('Format email tidak valid.'); return false; }
            if (!auth.cekPw(pw, pw2)) { return false; }
            if (!auth.checkCap()) { return false; }
            try {
                await api.minta('/auth/daftar', { nama: name, email: email, password: pw });
                auth.flash = 'Akun berhasil dibuat. Silakan masuk.'; navigate('auth/login/1');
            } catch (e) { auth.msg(e.message); auth.refreshCap(); }
            return false;
        };
        auth.logout = function () {
            api.minta('/auth/keluar', {}).catch(function () { });
            auth.db.del('auth_session'); api.kosongkan(); api.siap = false;
            try { localStorage.removeItem(appInfo.prefix + '.profil'); localStorage.removeItem(appInfo.prefix + '.foto'); } catch (x) { }
            api.menuUlang(); d.info('Anda sudah keluar'); navigate(auth.rute.beranda);
        };
        auth.controller.logout = function () { auth.logout(); };
        // reset password lewat email tidak ada di mode API: dilakukan admin
        auth.controller.forgot = function () {
            auth.shell('Lupa password', 'Reset password dilakukan oleh admin.',
                '<p class="au-sub">Hubungi admin agar password Anda diatur ulang.</p>' +
                '<p class="au-links"><a href="javascript:void(0)" onclick="navigate(\'auth/login/1\')">Kembali ke halaman masuk</a></p>');
        };
    }
})();
