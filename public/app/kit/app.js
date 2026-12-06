var ui = {
initial: function(name) {
var t = String(name || '?').split(' ').slice(0, 2).map(w => w.charAt(0)).join('').toUpperCase();
var bg = (getComputedStyle(document.body).getPropertyValue('--pColor') || '#427aa1').trim();
var svg = `<svg xmlns='http://www.w3.org/2000/svg' width='150' height='150'><rect width='150' height='150' fill='${bg}'/><text x='50%' y='50%' dy='.35em' text-anchor='middle' font-size='56' font-family='sans-serif' fill='#fff'>${t}</text></svg>`;
return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
},

renderHeader: function(user) {
const ctas = user.cta || user.media || [];
return `
<div class="row shadow">
<div class="col-1-4">
${user.avatar ? `<div class="user-avatar">
<img id="avatar" class="img" style="max-width:150px;" src="${user.avatar}" alt="${user.name || user.nama}" onerror="this.onerror=null;this.src=ui.initial(this.alt)" ></div>
${user.media ? `<div class="user-avatar"><p>
${(user.media || []).map(item => `<img data-src="${item.icon}" alt="Donat">`).join('')}
</p></div>` : ''}` : `<img class="img" style="max-width:150px;" data-src="${user.avatar || user.icon}">`}
</div>

<div class="col-3-4">
<div class="artikel">
<h1>${user.name || user.nama}</h1>
<p><strong>${user.role || user.tagline}</strong></p>
<p>
${user.bio || user.deskripsi}</p>
${user.location ? `<small>${user.location} | ${user.email}</small>` : ''}
</div>
${user.cta ? `<div class="artikel">
${ctas.map(item => `<button ${item.onclick ? `onclick="${item.onclick}"` : ''}> <img data-src="${item.icon}" alt="Donat"> ${item.text}</button> `).join('')}
</div>` : ''}
</div>
</div>`;
},

renderKpi: function(items) {
return items.map(item => {
const nm = String(item.icon || '').replace('?', '').split('/')[0];
return `
<div class="col-1-4">
<div class="card shadow">
<img data-src="?${nm}/150x150" alt="">
<strong>${item.nama || item.title}</strong>
<div class="artikel"><span class="kpi-val">${item.isi}</span>${item.info ? `<small class="kpi-trend">${item.info}</small>` : ''}</div>
</div>
</div>`;
}).join('');
},

renderBars: function(items, satuan) {
const max = Math.max.apply(null, items.map(i => i.value)) || 1;
return `<div class="bars">` + items.map(i => `
<div class="bar-col" title="${i.label}: ${i.value} ${satuan || ''}">
<div class="bar-plot"><div class="bar ${i.value === max ? 'top' : ''}" style="height:calc((100% - 22px) * ${i.value / max})"><span class="bar-val">${i.value}</span></div></div>
<span class="bar-label">${i.label}</span>
</div>`).join('') + `</div>`;
},

renderLegend: function(items, colors) {
return `<ul class="legend">` + items.map((it, i) => `<li><i style="background:${colors[i]}"></i><span>${it.nama}</span><b>${it.isi}%</b></li>`).join('') + `</ul>`;
},

renderStats: function(items) {
return items.map(item => `
<div class="col-1-4">
<div class="card shadow">
<img data-src="${item.icon}">
<strong>${item.nama || item.title || item.name}</strong>
<div class="artikel">${item.isi || item.desc || ''}<br/></div>
</div>
</div>`).join('');
},

renderTable: function(data) {
if (!data || data.length === 0) return "<p>Data tidak tersedia.</p>";
const headers = Object.keys(data[0]);
let html = `<table class="table"><thead><tr>`;
headers.forEach(h => html += `<th>${h.toUpperCase()}</th>`);
html += `</tr></thead><tbody>`;
data.forEach(row => {
html += `<tr>`;
headers.forEach(h => html += `<td>${row[h]}</td>`);
html += `</tr>`;
});
return html + `</tbody></table>`;
},

// Render Progress Bars
renderProgress: function(progressData, colors) {
return progressData.map((p, i) => `
<div class="progress-bar-linear"><p class="progress-bar-text"><span>${p.label}</span><span>${p.value} (${p.percent}%)</span></p>
<div class="progress-bar">
<span data-percent="${p.percent}" style="background:${colors[i]}; width:${p.percent}%;"> </span>
</div>
</div>`).join('');
},

/* ===== komponen daftar & drawer (tabel gaya Master) =====
   Dipakai halaman daftar: kuliah.js (Kelas Kuliah, Jadwal Perkuliahan) dan mkuliah.js (Mata Kuliah).
   Pola: ui.listPage -> toolbar (ui.sel / ui.search) -> ui.list (tabel #table + paging #paging) -> klik baris -> ui.drawer (ringkasan, tombol Edit -> form DonatJS). */
esc: function(v) { return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); },

// render ikon <img data-src> yang baru disisipkan (satu pintu untuk semua halaman)
gambar: function() { if (typeof d.renderImage === 'function') { d.renderImage(); } },

// nama program studi: "S1 - Informatika"
prodi: function(p) { return p && p.nama ? p.jenjang + ' - ' + p.nama : ''; },

badge: function(t, c) { return '<span class="badge" style="white-space:nowrap;background:' + c + '">' + ui.esc(t) + '</span>'; },

// fungsi tombol menurut ikon -> atribut data-action (warna latar diatur di tambahan.css); selain yang terdaftar = Info
AKSI: { plus: 'Add', pen: 'Edit', prev: 'Back', trush: 'Delete' },

// aksi = fungsi tombol (menentukan warna di tambahan.css); kosong = menurut ikon
btn: function(label, icon, act, on, aksi) {
return '<button class="' + css.button + '" data-action="' + (aksi || ui.AKSI[icon] || 'Info') + '"' + (on ? ' onclick="' + act + '"' : ' disabled title="Belum tersedia" style="opacity:.45;cursor:not-allowed"') + '> <img data-src="?' + icon + '/32x32" alt="Donat"> ' + label + '</button>';
},

// tombol pilihan (chip): on = terpilih, extra = atribut tambahan (style/title)
chip: function(label, on, act, extra) {
return '<button class="' + css.button + (on ? ' aktif' : '') + '"' + (extra || '') + ' onclick="' + act + '">' + label + '</button>';
},

head: function(judul, sub) {
return '<div class="dash-head"><div><h2>' + judul + '</h2><small>' + sub + '</small></div>' + (window.notif ? notif.bell() : '') + (window.beranda && beranda.chip ? beranda.chip() : '') + '</div>';
},

// pilihan <option>; all = teks pilihan "semua" (nilainya allVal, default 0)
opt: function(arr, val, label, all, allVal) {
return (all ? '<option value="' + (allVal == null ? 0 : allVal) + '">' + all + '</option>' : '') +
arr.map(function(x) { return '<option value="' + ui.esc(x.id) + '"' + (x.id == val ? ' selected' : '') + '>' + ui.esc(label(x)) + '</option>'; }).join('');
},

// fn = nama fungsi controller (k, v); k = kunci filter
sel: function(fn, k, html, min) {
return '<select class="input" style="flex:1;min-width:' + (min || 160) + 'px" onchange="' + fn + '(\'' + k + '\',this.value)">' + html + '</select>';
},

// kolom cari + baris per halaman; l = {q, rpp, page}
search: function(fn, l, ph) {
return '<input class="input" style="flex:2;min-width:180px" type="text" placeholder="' + ph + '" value="' + ui.esc(l.q) + '" onkeyup="' + fn + '(\'q\',this.value)">' +
'<select class="input" onchange="' + fn + '(\'rpp\',this.value)">' + [5, 10, 50].map(function(n) { return '<option' + (n == l.rpp ? ' selected' : '') + '>' + n + '</option>'; }).join('') + '</select>';
},

/* filter toolbar bersama, dikendalikan konfigurasi per modul (defs); dipakai bersama ui.listPage.
   o = { fn: nama fungsi controller (k, v) penerima perubahan (pasangkan dengan ui.filterSet), st: state filter modul, l: state daftar {q, rpp, page},
         rows: fungsi -> semua baris SEBELUM difilter, kolom: [kunci baris yang dicari], cari: {fn: fungsi kset, ph: placeholder},
         defs: [{k: kunci di st, label: judul di atas pilihan, all: teks "semua", nilai: fungsi(row) -> nilai yang dibandingkan,
                 opsi: fungsi -> [{id, nama}] (kosong = nilai unik dari baris), nama: fungsi(x) -> teks opsi (bawaan x.nama atau x.id),
                 angka: true bila nilai angka (kosong = 0), tipe: 'sel' (bawaan) | 'chip', min: lebar minimum}] }
   Hitungan di tiap opsi = jumlah baris bila opsi itu dipilih (filter lain dan pencarian tetap berlaku). Di bawahnya: "Menampilkan n dari N data", chip filter aktif, Reset.
   Panggilan pertama mengembalikan html; filter(o, true) menyegarkan pilihan dan info yang sudah ada di halaman (panggil dari draw modul).
   Tanpa o.defs: bentuk lama o = {fn, st, sel: [{k, arr, label, all, allVal, min}], chip: {k, semua, n, items}}. Contoh: mkuliah.js. */
filter: function(o, isi) {
var nm = function(x) { return x.nama || x.id; };
if (!o.defs) {
var sel0 = (o.sel || []).map(function(s) {
return ui.sel(o.fn, s.k, ui.opt(s.arr, o.st[s.k], s.label || nm, s.all, s.allVal == null ? '' : s.allVal), s.min);
}).join('');
var c0 = o.chip, chip0 = '';
if (c0) {
var tombol0 = function(id, teks, n) {
return ui.chip(ui.esc(teks) + (n == null ? '' : ' (' + n + ')'), o.st[c0.k] === id, o.fn + "('" + c0.k + "','" + id + "')");
};
chip0 = (c0.semua ? tombol0('', c0.semua, c0.n) : '') + (c0.items || []).map(function(i) { return tombol0(i.id, i.nama, i.n); }).join('');
}
return sel0 + chip0;
}
var st = o.st, l = o.l, defs = o.defs, rows = o.rows(), aktif = [], e = ui.esc;
var label = function(t) { return '<small style="opacity:.7">' + e(t) + '</small>'; };
var sel = defs.map(function(f) {
var base = ui.filterRows(rows, defs, st, l.q, o.kolom, f.k), seen = {}, lab = f.nama || nm, on = ui.filterAktif(st[f.k]);
var arr = f.opsi ? f.opsi() : rows.map(function(r) { return f.nilai(r); }).filter(function(v) {
if (v === '' || v == null || seen[v]) { return false; }
seen[v] = 1; return true;
}).sort(function(a, b) { return a < b ? -1 : (a > b ? 1 : 0); }).map(function(v) { return { id: v }; });
var opts = arr.map(function(x) {
return { id: x.id, teks: lab(x), n: base.filter(function(r) { return f.nilai(r) == x.id; }).length };
});
if (on) {
var hit = opts.filter(function(x) { return x.id == st[f.k]; })[0];
aktif.push({ k: f.k, t: f.label + ': ' + (hit ? hit.teks : st[f.k]) });
}
if (f.tipe === 'chip') {
var tombol = function(id, teks, n, pilih) {
return ui.chip(e(teks) + ' (' + n + ')', pilih, o.fn + "('" + f.k + "','" + e(id) + "')");
};
return '<div style="flex-basis:100%;display:flex;flex-wrap:wrap;gap:6px;align-items:center">' + label(f.label) +
tombol(f.angka ? 0 : '', f.all || 'Semua', base.length, !on) +
opts.map(function(x) { return tombol(x.id, x.teks, x.n, on && x.id == st[f.k]); }).join('') + '</div>';
}
return '<label style="flex:1;min-width:' + (f.min || 160) + 'px;display:flex;flex-direction:column;gap:2px">' + label(f.label) +
ui.sel(o.fn, f.k, ui.opt(opts.map(function(x) { return { id: x.id, t: x.teks + ' (' + x.n + ')' }; }), st[f.k], function(x) { return x.t; },
(f.all || 'Semua') + ' (' + base.length + ')', f.angka ? 0 : ''), f.min) + '</label>';
}).join('');
var cocok = ui.filterRows(rows, defs, st, l.q, o.kolom).length;
if (l.q) { aktif.push({ k: 'q', t: 'Cari: "' + l.q + '"' }); }
var info = '<span>Menampilkan <b>' + cocok + '</b> dari <b>' + rows.length + '</b> data</span>' +
aktif.map(function(a) { return ui.chip(e(a.t) + ' <img data-src="?x/12x12/#fff" alt="">', true, o.fn + "('" + a.k + "','')", ' title="Hapus filter ini"'); }).join('') +
(aktif.length ? ui.chip('Reset', false, o.fn + "('*','')", ' title="Hapus semua filter dan pencarian"') : '');
if (isi) {
d.gebi('filter-sel').innerHTML = sel;
d.gebi('filter-info').innerHTML = info;
var inp = d.qs('#filter-cari input');
if (inp && inp.value !== l.q) { inp.value = l.q; }
return '';
}
return '<div id="filter-sel" style="display:contents">' + sel + '</div>' +
'<div id="filter-cari" style="flex:2;min-width:240px;display:flex;flex-direction:column;gap:2px">' + label('Pencarian') +
'<div style="display:flex;gap:8px">' + ui.search(o.cari.fn, l, o.cari.ph) + '</div></div>' +
'<div id="filter-info" style="flex-basis:100%;display:flex;flex-wrap:wrap;gap:6px;align-items:center">' + info + '</div>';
},

// true bila nilai filter v sedang dipakai (bukan kosong / 0)
filterAktif: function(v) { return v !== '' && v !== 0 && v != null; },

// baris yang lolos defs (lihat ui.filter) + pencarian q pada kolom (daftar kunci); skip = kunci filter yang dilewati (untuk menghitung opsinya)
filterRows: function(rows, defs, st, q, kolom, skip) {
q = String(q || '').toLowerCase();
return rows.filter(function(r) {
for (var i = 0; i < defs.length; i++) {
var f = defs[i];
if (f.k !== skip && ui.filterAktif(st[f.k]) && f.nilai(r) != st[f.k]) { return false; }
}
return !q || !kolom || kolom.map(function(c) { return r[c]; }).join(' ').toLowerCase().indexOf(q) >= 0;
});
},

/* terapkan satu perubahan filter ke st; halaman daftar l kembali ke 1 (l kosong = tidak ada).
   angka = daftar kunci angka (bentuk lama) atau defs dari ui.filter (angka dibaca dari def.angka).
   k = 'q' mengubah pencarian l.q; k = '*' mengosongkan semua defs dan pencarian. */
filterSet: function(st, l, k, v, angka) {
var a = angka || [], def = a.filter(function(x) { return x && x.k === k; })[0];
if (k === '*') {
a.forEach(function(x) { if (x && x.k) { st[x.k] = x.angka ? 0 : ''; } });
if (l) { l.q = ''; }
} else if (k === 'q') {
if (l) { l.q = v; }
} else {
st[k] = (a.indexOf(k) >= 0 || (def && def.angka)) ? Number(v) : v;
}
if (l) { l.page = 1; }
},

// ubah state daftar dari toolbar: q = teks, selain itu angka; halaman kembali ke 1
query: function(l, k, v) { l[k] = (k === 'q') ? v : Number(v); l.page = 1; },

// kerangka kartu halaman: judul (ui.head) + satu kartu isi; nav (opsional, ui.subnav) = menu di sisi kiri isi (halaman detail)
panel: function(head, body, nav) {
if (nav) { return '<div class="dash">' + head + '<div class="dt-layout"><aside class="shadow dt-nav">' + nav + '</aside><div class="shadow dt-main">' + body + '</div></div></div>'; }
return '<div class="dash">' + head + '<div class="row"><div class="col-1-1"><div class="shadow">' + body + '</div></div></div></div>';
},

// tabs isi halaman detail (antar tabel anak): items = [{t: teks, n: jumlah baris, on: aktif, go: rute navigate}]; gulir mendatar bila sempit
tabBar: function(items) {
return '<div class="tabbar" role="tablist">' + items.map(function(i) {
return '<button type="button" role="tab" class="' + (i.on ? 'aktif' : '') + '" aria-selected="' + (i.on ? 'true' : 'false') + '" onclick="navigate(\'' + i.go + '\')">' + ui.esc(i.t) + (i.n == null ? '' : ' <span class="n">' + i.n + '</span>') + '</button>';
}).join('') + '</div>';
},

// menu samping halaman detail: items = [{t: teks, go: rute navigate, on: aktif, dim: belum tersedia}]
subnav: function(items) {
return '<ul class="dt-menu">' + items.map(function(i) {
return '<li class="' + (i.on ? 'active' : '') + (i.dim ? ' belum' : '') + '" onclick="navigate(\'' + i.go + '\')">' + ui.esc(i.t) + '</li>';
}).join('') + '</ul>';
},

// kerangka halaman daftar (id #table dan #paging sama dengan Master, sehingga gaya hover/terpilih ikut berlaku)
listPage: function(head, bar, nav) {
return ui.panel(head, '<div style="display:flex;flex-wrap:wrap;gap:8px">' + bar + '</div>' +
'<div id="table" class="gTable"></div><div id="paging" class="gpaging" style="margin-top:10px"></div>', nav);
},

// cols = [{t: judul, k: kunci | v: fungsi(row) -> html, s: style}]; baris diklik -> click(id) (click kosong = baris tidak bisa diklik)
table: function(cols, rows, click) {
if (!rows.length) { return '<p>Data tidak ditemukan.</p>'; }
return '<table class="table"><thead><tr>' + cols.map(function(c) { return '<th scope="col">' + c.t + '</th>'; }).join('') + '</tr></thead><tbody>' +
rows.map(function(r) {
return '<tr data-id="' + r.id + '"' + (click ? ' onclick="' + click + '(' + r.id + ')"' : '') + '>' + cols.map(function(c) {
return '<td data-title="' + c.t + '"' + (c.s ? ' style="' + c.s + '"' : '') + '>' + (c.v ? c.v(r) : ui.esc(r[c.k])) + '</td>';
}).join('') + '</tr>';
}).join('') + '</tbody></table>';
},

paging: function(id, page, np, n, rpp, fn) {
var p = page === 1 ? 'hide' : 'show', x = page === np ? 'hide' : 'show';
if (n < rpp) { p = 'hide'; x = 'hide'; }
d.gebi(id).innerHTML = '<div class="gPaging">' +
'<button class="button ' + p + '" onclick="' + fn + '(' + (page - 1) + ')"><img data-src="?prev/32x32"> Prev </button>' +
'<button class="button ' + x + '" onclick="' + fn + '(' + (page + 1) + ')"> <img data-src="?next/32x32"> Next </button>' +
'<span>page: ' + page + '/' + np + ' data:' + n + ' row(s) </span></div>';
},

// gambar tabel + paging dari o = {rows (sudah difilter), l ({rpp, page}), cols, click, go (fungsi halaman)}
list: function(o) {
var np = Math.max(1, Math.ceil(o.rows.length / o.l.rpp));
if (o.l.page > np) { o.l.page = np; }
d.gebi('table').innerHTML = ui.table(o.cols, o.rows.slice((o.l.page - 1) * o.l.rpp, o.l.page * o.l.rpp), o.click);
ui.paging('paging', o.l.page, np, o.rows.length, o.l.rpp, o.go);
ui.gambar();
},

// tabel ringkasan di drawer: pairs = [[label, html], ...]
detail: function(pairs) {
return '<table class="table ringkas"><tbody>' + pairs.map(function(p) { return '<tr><th>' + p[0] + '</th><td>' + p[1] + '</td></tr>'; }).join('') + '</tbody></table>';
},

// tandai baris terpilih (dibersihkan d.controller.unselect saat drawer ditutup)
pick: function(id) {
d.controller.unselect();
var r = d.qs('.table tr[data-id="' + id + '"]'); if (r) { r.classList.add('selected'); }
},

/* drawer data: mode ringkasan (default) atau form DonatJS.
   o = {judul, tb (tabel dataset), modul, row, mode, ringkas (html), aksi (html tombol), back/edit/hapus (aksi onclick; hapus kosong = tanpa tombol Delete; back kosong di mode form = tanpa tombol kembali), kembali (label tombol back, default Ringkasan), lanjut (kolom teknis)} */
drawer: function(o) {
d.service.init();
modul = o.modul;
d.service.param.t = o.tb;
d.model.edit.input.tipe = dataset[o.tb].tipe;
d.model.edit.input.data = o.row;
ui.pick(o.row.id);
if (o.mode === 'form') {
d.sidePanel(o.judul, (o.back ? '<div class="aksi-bar">' + ui.btn(o.kembali || 'Ringkasan', 'prev', o.back, true) + '</div>' : '') + d.view.edit(d.model.edit));
if (o.lanjut) { ui.lanjut(o.lanjut, 'Lanjutan'); }
if (o.hapus) { ui.hapus(o.hapus); }
} else {
d.sidePanel(o.judul, '<div class="aksi-bar">' + (o.aksi || '') + ui.btn('Edit', 'pen', o.edit, true) + '</div>' + o.ringkas);
}
ui.gambar();
},

// bungkus kolom teknis form (yang sudah dirender DonatJS) ke <details> tertutup; kolom tetap di dalam <form> sehingga ikut tersimpan
lanjut: function(ids, label) {
var f = d.gebi('form'); if (!f) { return; }
var box = document.createElement('details'), n = 0; box.className = 'lanjut';
ids.forEach(function(i) { var el = f.querySelector('[name="' + i + '"]'), w = el && el.closest('.col-1-1'); if (w) { box.appendChild(w); n++; } });
if (!n) { return; }
var sm = document.createElement('summary'); sm.textContent = label + ' (' + n + ' kolom)'; box.insertBefore(sm, box.firstChild);
f.appendChild(box);
},

// tombol Delete pada baris tombol bawaan form (Cancel, Update)
hapus: function(act) {
var bs = document.querySelectorAll('#panel-body [data-action="Update"]'), g = bs.length ? bs[bs.length - 1].parentNode : document.querySelector('#panel-body .gButton[class*="kanan"]');
if (!g) { return; }
g.insertAdjacentHTML('beforeend', ui.btn('Delete', 'x', act, true, 'Delete'));
},

// konfirmasi lalu hapus 1 baris dataset: after = fungsi penyegar halaman
hapusRow: function(tb, id, judul, pesan, after) {
ui.konfirmasi(judul, pesan, function() {
d.model.id = String(id);
d.service.param.mod = 'delete';
d.service.param.t = tb;
d.service.get(function() { d.closePanel(); d.info('Terhapus'); after(); });
});
},

// modal konfirmasi (kelas .depan/.modal/.modalbar bawaan DonatJS), pengganti confirm() browser
konfirmasi: function(judul, pesan, ya, label) {
ui.tutupKonfirmasi();
var o = document.createElement('div');
o.id = 'konfirmasi'; o.className = 'depan konfirm'; ui._ya = ya;
o.innerHTML = '<div class="modal" role="dialog" aria-modal="true"><div class="row modalbar"><span class="kiri">' + ui.esc(judul) + '</span>' +
'<button class="merah" title="Tutup" onclick="ui.tutupKonfirmasi()">x</button></div>' +
'<div class="row modalcontent"><div class="info">' + pesan + '</div>' +
'<div class="gButton kanan">' +
ui.btn('Cancel', 'x', 'ui.tutupKonfirmasi()', true, 'Cancel') + ui.btn(label || 'Delete', 'check', 'ui.yaKonfirmasi()', true, label ? 'Add' : 'Delete') + '</div></div></div>';
o.onclick = function(ev) { if (ev.target === o) { ui.tutupKonfirmasi(); } };
document.body.appendChild(o);
ui.gambar();
var b = o.querySelector('[data-action="Cancel"]'); if (b) { b.focus(); }
},
tutupKonfirmasi: function() { var o = document.getElementById('konfirmasi'); if (o) { o.remove(); } ui._ya = null; },
yaKonfirmasi: function() { var f = ui._ya; ui.tutupKonfirmasi(); if (f) { f(); } }

};

document.addEventListener('keydown', function(e) { if (e.key === 'Escape') { ui.tutupKonfirmasi(); } });

/* ===== komponen berbasis dataset (dipakai crud.js, laporan.js, beranda.js, hitung.js) =====
   Semua dibaca dari dataset[tb].tipe: tipe rp, date, ref, option diformat otomatis, sehingga tabel atau kolom baru tidak perlu kode baru. */
ui.data = function(tb) { d.service.init(); if (!dataset[tb]) { throw new Error('Tabel "' + tb + '" tidak ada di dataset (cek *.data.js, atau hapus localStorage aplikasi lalu naikkan datasetVersi)'); } return dataset[tb]; };
ui.baris = function(tb) { return ui.data(tb).data; };
ui.rec = function(tb, id) { return ui.baris(tb).find(function(r) { return r.id == id; }); };
ui.tipe = function(tb, k) { return ui.data(tb).tipe.find(function(t) { return t.id === k; }) || {}; };

ui.uang = function(n) { return 'Rp ' + Number(n || 0).toLocaleString('id-ID'); };
ui.tgl = function(s) { var p = String(s || '').split('-'); return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : (s || ''); };
// judul kolom dari kunci: kategori_id -> Kategori
ui.judul = function(k) { k = String(k).replace(/_id$/, '').replace(/_/g, ' '); return k.charAt(0).toUpperCase() + k.slice(1); };
// teks satu baris untuk pilihan dan ringkasan: "kode/nomor - nama"
ui.label = function(r) { return r ? [r.kode || r.nomor, r.nama].filter(Boolean).join(' - ') : ''; };
ui.warna = function(v) {
    var m = Object.assign({ Draft: '#8a8f98', Nonaktif: '#8a8f98', Diajukan: '#e0a100', Rusak: '#d64545' }, window.appInfo && appInfo.warna);
    return m[v] || (/^(Aktif|Final|Selesai|Baik)$/.test(v) ? '#2e9e5b' : '#2b9fc9');
};

// tampilan satu nilai menurut tipe kolom (html aman)
ui.nilai = function(tb, k, v) {
    var t = ui.tipe(tb, k);
    if (t.nama === 'rp') { return ui.uang(v); }
    if (t.nama === 'date') { return ui.esc(ui.tgl(v)); }
    if (t.nama === 'ref') { return ui.esc(ui.label(ui.rec(t.arr, v))); }
    if (t.nama === 'option' && /^(status|kondisi|hasil)$/.test(k) && v) { return ui.badge(v, ui.warna(v)); }
    return ui.esc(v);
};
// baris + teks kunci asing (kolom_t) agar bisa dicari
ui.baris2 = function(tb, r) {
    var o = Object.assign({}, r);
    ui.data(tb).tipe.forEach(function(t) { if (t.nama === 'ref') { o[t.id + '_t'] = ui.label(ui.rec(t.arr, r[t.id])); } });
    return o;
};
// kolom ref di tabel tb yang menunjuk tabel induk (untuk rincian anak)
ui.fk = function(tb, induk) { var t = ui.data(tb).tipe.find(function(x) { return x.nama === 'ref' && x.arr === induk; }); return t ? t.id : ''; };

// ---- bawaan dari dataset (tanpa konfigurasi) ----
// kolom tabel inti: semua kolom tampil, dibatasi maks (kolom status tetap ikut); kecuali = kunci yang dibuang
ui.kolomDasar = function(tb, maks, kecuali) {
    var ks = ui.data(tb).tipe.filter(function(t) { return t.nama !== 'hidden' && t.nama !== 'textarea' && !t.auto && (kecuali || []).indexOf(t.id) < 0; }).map(function(t) { return t.id; });
    return ks.length > maks ? ks.slice(0, maks - 1).concat(ks.indexOf('status') >= 0 ? ['status'] : [ks[maks - 1]]) : ks;
};
// filter: kolom option dan ref, dibatasi maks
ui.filterDasar = function(tb, maks) {
    return ui.data(tb).tipe.filter(function(t) { return t.nama === 'option' || t.nama === 'ref'; }).map(function(t) { return t.id; }).slice(0, maks);
};
// kolom option (bukan status) dengan pilihan sedikit tampil sebagai chip berhitung di toolbar
ui.kunciChip = function(tb, keys) {
    return keys.filter(function(k) { var t = ui.tipe(tb, k); return t.nama === 'option' && k !== 'status' && String(t.arr).split(',').length <= 6; })[0] || '';
};
// pencarian: kolom text dan teks kunci asing
ui.cariDasar = function(tb) {
    return ui.data(tb).tipe.filter(function(t) { return t.nama === 'text' || t.nama === 'ref'; }).map(function(t) { return t.nama === 'ref' ? t.id + '_t' : t.id; });
};

// kolom ui.table/ui.list; kunci '#nama' = kolom hitung dari hit (lihat hitung.js)
ui.kolom = function(tb, keys, hit) {
    return keys.map(function(k) {
        if (k.charAt(0) === '#') { var h = hit && hit[k.slice(1)]; if (!h) { throw new Error('Kolom hitung "' + k + '" untuk tabel "' + tb + '" tidak ada di appHitung (config.js), atau hitung.js lama/ter-cache'); } return { t: h.t, s: h.s, v: h.f }; }
        return { t: ui.judul(k), s: ui.tipe(tb, k).nama === 'rp' ? 'text-align:right' : '', v: function(r) { return ui.nilai(tb, k, r[k]); } };
    });
};
// definisi ui.filter dari kunci kolom (ref = pilihan dari tabel induk)
ui.filterDefs = function(tb, keys, chip) {
    return keys.map(function(k) {
        var t = ui.tipe(tb, k), ref = t.nama === 'ref';
        return { k: k, label: ui.judul(k), all: 'Semua ' + ui.judul(k), angka: ref, tipe: k === chip ? 'chip' : 'sel',
            opsi: ref ? function() { return ui.baris(t.arr).map(function(r) { return { id: r.id, nama: ui.label(r) }; }); } : null,
            nilai: function(r) { return r[k]; } };
    });
};
// baris kosong untuk form tambah
ui.kosong = function(tb) { var o = {}; ui.data(tb).tipe.forEach(function(t) { o[t.id] = ''; }); return o; };
// form tambah DonatJS (panel samping); mod = nama modul untuk d.url(modul) setelah simpan
ui.form = function(mod, tb, row, judul) {
    d.service.init(); modul = mod; d.service.param.t = tb;
    d.model.add.input.tipe = dataset[tb].tipe; d.model.add.input.data = row;
    d.sidePanel(judul, d.view.edit(d.model.add)); ui.gambar();
};
// ubah satu baris lewat d.service (mengikuti mode offline atau API host)
ui.ubah = function(tb, row, ubahan, after) {
    d.service.req({ t: tb, mod: 'update', id: row.id, data: Object.assign({}, row, ubahan) }, function() { after(); });
};
// halaman laporan: tabel baca-saja + Ekspor CSV dan Cetak (ui.aksiTabel) + menu kiri grup (menu.subnav); cols = [[judul, kunci, rataKanan]], rows = [{kunci: teks}], bar = html chip pilihan (opsional)
ui.laporan = function(judul, sub, cols, rows, bar) {
    var c = cols.map(function(x) { return { t: x[0], k: x[1], s: x[2] ? 'text-align:right' : '' }; });
    rows.forEach(function(r, i) { r.id = i + 1; });
    d.gebi('content').innerHTML = ui.panel(ui.head(judul, sub), '<div class="aksi-bar">' + (bar || '') + ui.aksiTabel('laporan', { judul: judul, cols: c, rows: function() { return rows; } }) + '</div><div class="gTable">' + ui.table(c, rows) + '</div>', window.menu ? menu.subnav() : '');
    ui.tabsFit(); ui.gambar();
};

/* ===== menu tabel seragam: Ekspor CSV, Impor CSV, Cetak =====
   Satu pintu untuk semua tabel (daftar crud.js, tab tabel anak, ui.laporan): ui.aksiTabel(id, o) mengembalikan tiga tombolnya dan mendaftarkan o di ui.tbl[id].
   o = { judul: nama berkas dan judul, tb: tabel dataset (kosong = tabel baca-saja seperti laporan: tanpa Impor), rows: fungsi -> baris terfilter (semua halaman),
         cols: kolom ui.table (untuk Cetak; laporan: juga untuk Ekspor), tetap: {kolom: nilai} kunci asing induk (tab anak),
         sesudah: fungsi penyegar halaman (setelah Impor)}.
   Ekspor = semua kolom dataset[tb].tipe (id ikut agar bisa diimpor kembali sebagai pembaruan), mengikuti filter dan pencarian; daftar kosong = templat impor.
   Impor = tinjau dulu (baris baru, diperbarui, galat) lalu simpan lewat d.service.req; baris dengan id yang ada diperbarui, selain itu ditambahkan.
   CSV: pemisah ui.csv.PEMISAH (Excel lokal Indonesia memakai titik koma; impor mengenali koma, titik koma, dan tab), UTF-8 + BOM. */
ui.tbl = {};
ui.aksiTabel = function(id, o) {
    ui.tbl[id] = o;
    var a = "('" + id + "')";
    return ui.btn('Ekspor CSV', 'download', 'ui.ekspor' + a, true, 'Info') + (o.tb ? ui.btn('Impor CSV', 'upload', 'ui.impor' + a, true, 'Info') : '') +
        ui.btn('Cetak', 'printer', 'ui.cetakTabel' + a, true, 'Info');
};

ui.csv = {
    PEMISAH: ';', MAKS: 500,   // MAKS = baris per impor (data di localStorage, bagian 14 INSTRUKSI)

    // satu sel: kutip bila perlu; teks yang diawali = + - @ diberi ' agar Excel tidak menjalankannya sebagai rumus (aman = kolom teks)
    sel: function(v, aman) {
        v = v == null ? '' : String(v);
        if (aman && /^[=+\-@]/.test(v)) { v = "'" + v; }
        return /["\r\n]/.test(v) || v.indexOf(ui.csv.PEMISAH) >= 0 ? '"' + v.replace(/"/g, '""') + '"' : v;
    },
    // kolom yang diekspor dan diimpor: semua kolom dataset kecuali id dan kunci induk tetap
    kolom: function(o) { return ui.data(o.tb).tipe.filter(function(t) { return t.nama !== 'hidden' && !(o.tetap && o.tetap[t.id] !== undefined); }); },
    // isi CSV: baris judul + satu baris per rekaman
    buat: function(o) {
        var rows = o.rows(), j = ui.csv.PEMISAH;
        if (o.tb) {
            var tp = ui.csv.kolom(o);
            return [['id'].concat(tp.map(function(t) { return t.id; })).map(function(x) { return ui.csv.sel(x); }).join(j)].concat(rows.map(function(r) {
                return [ui.csv.sel(r.id)].concat(tp.map(function(t) {
                    var v = t.nama === 'ref' ? (ui.label(ui.rec(t.arr, r[t.id])) || r[t.id]) : r[t.id];
                    return ui.csv.sel(v, t.nama !== 'number' && t.nama !== 'rp');
                })).join(j);
            })).join('\r\n');
        }
        return [o.cols.map(function(c) { return ui.csv.sel(c.t); }).join(j)].concat(rows.map(function(r) {
            return o.cols.map(function(c) { return ui.csv.sel(r[c.k], true); }).join(j);
        })).join('\r\n');
    },
    simpan: function(judul, teks) {
        var nama = String(judul).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '-' + new Date().toISOString().slice(0, 10) + '.csv';
        var a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob(['\ufeff' + teks], { type: 'text/csv;charset=utf-8' })); a.download = nama;
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(function() { URL.revokeObjectURL(a.href); }, 1000);
    },

    // teks CSV -> [[sel]]; mengenali pemisah dari baris pertama, sel berkutip (termasuk baris baru), BOM
    urai: function(s) {
        s = String(s).replace(/^\ufeff/, '');
        var h = s.split(/\r?\n/)[0], sep = [';', ',', '\t'].map(function(c) { return [c, h.split(c).length]; }).sort(function(a, b) { return b[1] - a[1]; })[0][0];
        var out = [], row = [], cur = '', q = false, i, ch;
        for (i = 0; i < s.length; i++) {
            ch = s.charAt(i);
            if (q) { if (ch === '"') { if (s.charAt(i + 1) === '"') { cur += '"'; i++; } else { q = false; } } else { cur += ch; } }
            else if (ch === '"') { q = true; }
            else if (ch === sep) { row.push(cur); cur = ''; }
            else if (ch === '\n' || ch === '\r') { if (ch === '\r' && s.charAt(i + 1) === '\n') { i++; } row.push(cur); out.push(row); row = []; cur = ''; }
            else { cur += ch; }
        }
        if (cur !== '' || row.length) { row.push(cur); out.push(row); }
        return out.filter(function(r) { return r.some(function(x) { return x.trim() !== ''; }); });
    },

    // angka dari teks: 25.000 / Rp 25.000 / 25000 / 12,5; bulat = bulatkan (rp); null bila bukan angka
    angka: function(v, bulat) {
        v = v.replace(/rp|\s/gi, '');
        if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(v)) { v = v.replace(/\./g, '').replace(',', '.'); } else { v = v.replace(',', '.'); }
        if (!/^-?\d+(\.\d+)?$/.test(v)) { return null; }
        return bulat ? Math.round(Number(v)) : Number(v);
    },
    // tanggal YYYY-MM-DD dari YYYY-MM-DD atau DD/MM/YYYY atau DD-MM-YYYY; null bila tidak sah
    tanggal: function(v) {
        var m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(v), x = /^(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})$/.exec(v);
        if (!m && x) { m = [x[0], x[3], x[2], x[1]]; }
        if (!m) { return null; }
        var t = new Date(Date.UTC(+m[1], m[2] - 1, +m[3]));
        if (t.getUTCFullYear() != m[1] || t.getUTCMonth() != m[2] - 1 || t.getUTCDate() != m[3]) { return null; }
        return m[1] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[3]).slice(-2);
    },
    // satu nilai sel menurut tipe kolom t -> { v } atau { e: pesan }
    nilai: function(t, v) {
        if (v === '') { return t.perlu === '1' && !t.auto ? { e: 'kolom ' + t.id + ' wajib diisi' } : { v: '' }; }
        var x;
        if (t.nama === 'rp' || t.nama === 'number') { x = ui.csv.angka(v, t.nama === 'rp'); return x == null ? { e: t.id + ' bukan angka: ' + v } : { v: x }; }
        if (t.nama === 'date') { x = ui.csv.tanggal(v); return x ? { v: x } : { e: t.id + ' bukan tanggal sah (YYYY-MM-DD): ' + v }; }
        if (t.nama === 'option') {
            x = String(t.arr).split(',').filter(function(a) { return a.toLowerCase() === v.toLowerCase(); })[0];
            return x ? { v: x } : { e: t.id + ' harus salah satu dari ' + t.arr + ': ' + v };
        }
        if (t.nama === 'ref') {   // id tabel induk, atau teks yang sama dengan labelnya ("kode - nama"), atau kode / nomor / nama
            var induk = ui.baris(t.arr);
            x = (/^\d+$/.test(v) && ui.rec(t.arr, v)) || induk.filter(function(r) { return ui.label(r).toLowerCase() === v.toLowerCase(); })[0] ||
                induk.filter(function(r) { return [r.kode, r.nomor, r.nama].some(function(a) { return a && String(a).toLowerCase() === v.toLowerCase(); }); })[0];
            return x ? { v: x.id } : { e: t.id + ' tidak ditemukan di ' + t.arr + ': ' + v };
        }
        return { v: v };
    },
    // CSV -> { tambah: [baris], ubah: [{id, row}], galat: [teks], abai: [judul kolom CSV yang tidak dikenal], n: jumlah baris data }
    analisis: function(o, tabel) {
        var tp = ui.csv.kolom(o), tetap = o.tetap || {}, idx = {}, abai = [], hasil = { tambah: [], ubah: [], galat: [], abai: abai, n: tabel.length - 1 };
        var h = tabel[0].map(function(x) { return x.trim().toLowerCase().replace(/\s+/g, '_'); }), iid = h.indexOf('id');
        tp.forEach(function(t) {
            var i = h.indexOf(t.id.toLowerCase()); if (i < 0) { i = h.indexOf(ui.judul(t.id).toLowerCase().replace(/\s+/g, '_')); }
            if (i >= 0) { idx[t.id] = i; }
        });
        h.forEach(function(x, i) { if (i !== iid && Object.keys(idx).every(function(k) { return idx[k] !== i; })) { abai.push(tabel[0][i]); } });
        if (!Object.keys(idx).length) { hasil.galat.push('Judul kolom tidak dikenal. Pakai hasil Ekspor CSV sebagai templat.'); return hasil; }
        if (hasil.n > ui.csv.MAKS) { hasil.galat.push('Maksimal ' + ui.csv.MAKS + ' baris per impor (berkas ini ' + hasil.n + ').'); return hasil; }
        tabel.slice(1).forEach(function(r, j) {
            var baru = {}, pesan = '', id = iid >= 0 ? String(r[iid] || '').trim() : '', rec = /^\d+$/.test(id) ? ui.rec(o.tb, id) : null;
            if (rec && Object.keys(tetap).some(function(k) { return rec[k] != tetap[k]; })) { hasil.galat.push('Baris ' + (j + 2) + ': id ' + id + ' milik induk lain'); return; }
            tp.forEach(function(t) {
                if (pesan) { return; }
                if (idx[t.id] === undefined) { if (!rec && t.nama === 'option') { baru[t.id] = String(t.arr).split(',')[0]; } return; }   // kolom tak ada di CSV: pembaruan memakai nilai lama
                var x = ui.csv.nilai(t, String(r[idx[t.id]] == null ? '' : r[idx[t.id]]).trim().replace(/^'(?=[=+\-@])/, ''));
                if (x.e) { pesan = x.e; } else { baru[t.id] = x.v; }
            });
            if (pesan) { hasil.galat.push('Baris ' + (j + 2) + ': ' + pesan); return; }
            Object.keys(tetap).forEach(function(k) { baru[k] = tetap[k]; });   // kunci induk selalu dari halaman, bukan dari CSV
            if (rec) { hasil.ubah.push({ id: rec.id, row: Object.assign({}, rec, baru) }); return; }
            var b = Object.assign(ui.kosong(o.tb), baru); delete b.id; hasil.tambah.push(b);
        });
        return hasil;
    },
    // simpan satu per satu lewat d.service.req (mengikuti mode offline atau API host), lalu after()
    terap: function(o, hasil, after) {
        var kerja = hasil.tambah.map(function(r) { return { t: o.tb, mod: 'create', data: r, id: 0 }; }).concat(hasil.ubah.map(function(u) { return { t: o.tb, mod: 'update', id: u.id, data: u.row }; }));
        (function lanjut(i) { if (i >= kerja.length) { after(); } else { d.service.req(kerja[i], function() { lanjut(i + 1); }); } })(0);
    },
    // tinjauan sebelum menyimpan: ringkasan jumlah dan beberapa galat pertama
    tinjau: function(o, nama, teks) {
        var tabel = ui.csv.urai(teks), e = ui.esc;
        if (tabel.length < 2) { d.info('Berkas CSV kosong atau tanpa baris data'); return; }
        var h = ui.csv.analisis(o, tabel), n = h.tambah.length + h.ubah.length;
        var pesan = '<p><b>' + e(nama) + '</b>: ' + h.n + ' baris data terbaca.</p><ul>' +
            (n ? '<li><b>' + h.tambah.length + '</b> baris ditambahkan</li><li><b>' + h.ubah.length + '</b> baris memperbarui data yang ada (id sama)</li>' : '') +
            (h.galat.length ? '<li><b>' + h.galat.length + '</b> galat' + (n ? ', dilewati' : '') + '</li>' : '') + '</ul>' +
            (h.abai.length ? '<p><small>Kolom tidak dikenal, diabaikan: ' + e(h.abai.join(', ')) + '</small></p>' : '') +
            (h.galat.length ? '<p><small>' + h.galat.slice(0, 5).map(e).join('<br>') + (h.galat.length > 5 ? '<br>dan ' + (h.galat.length - 5) + ' lainnya' : '') + '</small></p>' : '');
        ui.konfirmasi('Impor CSV: ' + o.judul, pesan, function() {
            if (n) { ui.csv.terap(o, h, function() { d.info('Impor selesai: ' + h.tambah.length + ' ditambahkan, ' + h.ubah.length + ' diperbarui'); o.sesudah(); }); }
        }, n ? 'Impor' : 'OK');
    }
};

ui.ekspor = function(id) { var o = ui.tbl[id]; if (o) { ui.csv.simpan(o.judul, ui.csv.buat(o)); } };

// pilih berkas .csv dari perangkat; UTF-8, atau Windows-1252 bila ada karakter rusak (CSV Excel lama)
ui.impor = function(id) {
    var o = ui.tbl[id]; if (!o || !o.tb) { return; }
    var inp = document.createElement('input');
    inp.type = 'file'; inp.accept = '.csv,text/csv,text/plain';
    inp.onchange = function() {
        var f = inp.files && inp.files[0]; if (!f) { return; }
        if (f.size > 1048576) { d.info('Berkas CSV maksimal 1 MB'); return; }
        var baca = function(enc, cb) { var fr = new FileReader(); fr.onload = function() { cb(String(fr.result)); }; fr.onerror = function() { d.info('Berkas tidak dapat dibaca'); }; fr.readAsText(f, enc); };
        baca('UTF-8', function(t) { if (t.indexOf('\ufffd') < 0) { ui.csv.tinjau(o, f.name, t); } else { baca('windows-1252', function(t2) { ui.csv.tinjau(o, f.name, t2); }); } });
    };
    inp.click();
};

// Cetak: tidak langsung ke printer; buka halaman templat pustaka cetak (cetak/tabel/<id>) yang memuat semua baris terfilter
ui.cetakTabel = function(id) { if (ui.tbl[id]) { navigate('cetak/tabel/' + id); } };

/* ===== tabs gaya Master (donat/tabs.css): menu kiri halaman di layar <= 900 px =====
   ui.tabs menggambar semua tab; ui.tabsFit (panggil setelah html masuk ke halaman) menyembunyikan yang tidak muat dan memindahkannya ke tombol menu.
   Tab aktif selalu terlihat. Dipakai lewat menu.subnav (daftar kiri di desktop, tabs di layar kecil). */
ui.tabs = function(items) {
    return '<div class="tabs-wrapper"><ul class="tabs" id="tabsBar">' + items.map(function(i) {
        return '<li' + (i.on ? ' class="active"' : '') + ' data-go="' + ui.esc(i.go) + '" onclick="navigate(\'' + ui.esc(i.go) + '\')"><span>' + ui.esc(i.t) + '</span></li>';
    }).join('') + '</ul><button id="moreBtn" type="button" onclick="ui.tabsMenu()" aria-label="Menu"><img data-src="?menu/24x24" alt=""></button><div id="moreMenu"></div></div>';
};
ui.tabsMenu = function() { var m = d.gebi('moreMenu'); if (m) { m.style.display = m.style.display === 'block' ? 'none' : 'block'; } };
ui.tabsFit = function() {
    var bar = d.gebi('tabsBar'), more = d.gebi('moreMenu'), btn = d.gebi('moreBtn');
    if (!bar || !bar.parentNode || !bar.parentNode.offsetWidth) { return; }   // tidak ada atau tersembunyi (desktop)
    var lis = Array.prototype.slice.call(bar.children), max = bar.parentNode.clientWidth - 60, tot = 0, cut = lis.length, act = -1, i;
    lis.forEach(function(x, n) { x.style.display = ''; if (x.className === 'active') { act = n; } });
    for (i = 0; i < lis.length; i++) { tot += lis[i].offsetWidth + 4; if (tot > max) { cut = i; break; } }
    var tampil = lis.slice(0, cut);
    if (act >= cut && cut > 0) { tampil[cut - 1] = lis[act]; }   // tab aktif tidak boleh tersembunyi
    var sembunyi = lis.filter(function(x) { return tampil.indexOf(x) < 0; });
    lis.forEach(function(x) { x.style.display = tampil.indexOf(x) < 0 ? 'none' : ''; });
    more.innerHTML = sembunyi.map(function(x) { return '<div onclick="navigate(\'' + x.getAttribute('data-go') + '\')"><span>' + x.textContent + '</span></div>'; }).join('');
    btn.style.display = sembunyi.length ? 'block' : 'none';
};
document.addEventListener('click', function(e) {
    var b = d.gebi('moreBtn'), m = d.gebi('moreMenu');
    if (b && m && !b.contains(e.target) && !m.contains(e.target)) { m.style.display = 'none'; }
});
(function() { var raf = 0; window.addEventListener('resize', function() { cancelAnimationFrame(raf); raf = requestAnimationFrame(ui.tabsFit); }); })();

/* ===== komponen bersama landing, dashboard, dan profil (dipakai beranda.js, notif.js) =====
   Satu pintu untuk slider gambar, menu atas sticky + burger, donut (pie), dan foto profil, sehingga halaman lain cukup memanggil ui.* tanpa menulis ulang. */

// donut + legenda dari d.view.pie (donat.js); items = [{label, value, percent}], warna = daftar warna (kosong = warna tema), pusat/label = teks di tengah
ui.pie = function(items, warna, pusat, label) {
    var data = items.map(function(x) { return { isi: x.percent, nama: x.label }; });
    var legenda = items.map(function(x) { return { nama: ui.esc(x.label) + ' (' + x.value + ')', isi: x.percent }; });
    var w = warna || d.color(items.length);
    return '<div id="pie-chart">' + d.view.pie({ data: data, warna: w, pusat: pusat, label: label }) + '</div><div id="pie-legend">' + ui.renderLegend(legenda, w) + '</div>';
};

// slider gambar: slides = [{kelas: 'v0', isi: html}]; detik = jeda otomatis (0 = manual). Panggil ui.sliderMulai() setelah html masuk ke halaman
ui.slider = function(slides, detik) {
    var n = slides.length;
    return '<div class="lp-slider" id="slider" role="region" aria-roledescription="carousel" aria-label="Sorotan" data-detik="' + (detik || 0) + '">' +
        slides.map(function(s, i) { return '<div class="lp-slide ' + s.kelas + (i ? '' : ' active') + '" aria-hidden="' + (i ? 'true' : 'false') + '">' + s.isi + '</div>'; }).join('') +
        (n > 1 ? '<button type="button" class="lp-arrow lp-prev" aria-label="Sebelumnya" onclick="ui.sliderGo(-1,true)">&lsaquo;</button><button type="button" class="lp-arrow lp-next" aria-label="Berikutnya" onclick="ui.sliderGo(1,true)">&rsaquo;</button>' +
        '<div class="lp-dots">' + slides.map(function(s, i) { return '<button type="button" class="lp-dot' + (i ? '' : ' active') + '" aria-label="Slide ' + (i + 1) + '" onclick="ui.sliderGo(' + i + ')"></button>'; }).join('') + '</div>' : '') + '</div>';
};
// pindah slide: rel = true berarti n adalah selisih (-1 / +1), selain itu n = nomor slide; pindah manual mengulang hitungan jeda
ui.sliderGo = function(n, rel) {
    var box = d.gebi('slider'); if (!box) { return; }
    var ss = Array.prototype.slice.call(box.querySelectorAll('.lp-slide')), ds = box.querySelectorAll('.lp-dot');
    var now = ss.findIndex(function(x) { return x.classList.contains('active'); }), to = ((rel ? now + n : n) + ss.length) % ss.length;
    ss.forEach(function(x, i) { x.classList.toggle('active', i === to); x.setAttribute('aria-hidden', i === to ? 'false' : 'true'); });
    Array.prototype.forEach.call(ds, function(x, i) { x.classList.toggle('active', i === to); });
    if (rel !== 'auto') { ui.sliderMulai(); }
};
// putar otomatis; berhenti sendiri bila slider sudah tidak di halaman, saat kursor di atasnya, tab tersembunyi, atau pengguna meminta gerak dikurangi
ui.sliderMulai = function() {
    clearInterval(ui._slider);
    var box = d.gebi('slider'), s = box ? Number(box.getAttribute('data-detik')) : 0;
    if (!s || window.matchMedia('(prefers-reduced-motion: reduce)').matches) { return; }
    ui._slider = setInterval(function() {
        var b = d.gebi('slider');
        if (!b) { clearInterval(ui._slider); return; }
        if (!b.matches(':hover') && !document.hidden) { ui.sliderGo(1, 'auto'); }
    }, s * 1000);
};

// menu atas landing (sticky): judul, tautan = [[teks, id bagian]], aksi = html tombol; burger di layar <= 700 px; lonceng dari notif bila ada
ui.navbar = function(judul, tautan, aksi) {
    return '<nav class="lp-nav" id="lpnav" aria-label="Menu halaman"><b>' + ui.esc(judul) + '</b>' +
        '<div class="lp-menu" id="lpmenu"><div class="lp-links">' + tautan.map(function(t) { return '<a href="#' + ui.esc(t[1]) + '" onclick="ui.gulir(\'' + ui.esc(t[1]) + '\');return false">' + ui.esc(t[0]) + '</a>'; }).join('') + '</div>' + (aksi || '') + '</div>' +
        (window.notif ? notif.bell() : '') +
        '<button type="button" class="lp-burger" aria-label="Menu" aria-expanded="false" aria-controls="lpmenu" onclick="ui.navToggle()"><span></span><span></span><span></span></button></nav>';
};
ui.navToggle = function(buka) {
    var n = d.gebi('lpnav'); if (!n) { return; }
    var on = typeof buka === 'boolean' ? buka : !n.classList.contains('open');
    n.classList.toggle('open', on); n.querySelector('.lp-burger').setAttribute('aria-expanded', on ? 'true' : 'false');
};
// gulir halus ke bagian id (alamat halaman memakai ?rute, jadi tautan #id tidak dipakai) dan tutup menu burger
ui.gulir = function(id) {
    ui.navToggle(false);
    var el = d.gebi(id); if (el) { el.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' }); }
};

// gambar avatar: foto pengguna bila ada, selain itu inisial (ui.initial)
ui.avatar = function(nama, foto) { return foto || ui.initial(nama); };
// pilih gambar dari perangkat, kecilkan (sisi terpanjang maks px, JPEG) lalu cb(dataURL); berkas bukan gambar ditolak
ui.pilihFoto = function(cb, maks) {
    var inp = document.createElement('input');
    inp.type = 'file'; inp.accept = 'image/*';
    inp.onchange = function() {
        var f = inp.files && inp.files[0]; if (!f) { return; }
        if (!/^image\//.test(f.type)) { d.info('Berkas harus berupa gambar'); return; }
        var fr = new FileReader();
        fr.onload = function() {
            var img = new Image();
            img.onload = function() {
                var sisi = Math.min(img.width, img.height), k = Math.min(1, (maks || 320) / sisi), c = document.createElement('canvas');
                c.width = c.height = Math.round(sisi * k);   // potong tengah menjadi persegi: avatar bulat tidak gepeng
                c.getContext('2d').drawImage(img, (img.width - sisi) / 2, (img.height - sisi) / 2, sisi, sisi, 0, 0, c.width, c.height);
                cb(c.toDataURL('image/jpeg', 0.85));
            };
            img.onerror = function() { d.info('Gambar tidak dapat dibaca'); };
            img.src = fr.result;
        };
        fr.readAsDataURL(f);
    };
    inp.click();
};
