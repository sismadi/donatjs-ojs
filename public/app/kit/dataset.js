// dataset.js (bersama) - hanya helper _T untuk menyusun tabel. Isi dataset ada di <aplikasi>.data.js (var dataset, var datasetVersi).
// MODE DEVELOP: 2 record per tabel; lebih dari itu hanya dengan persetujuan.
// Tiap tabel punya id, nama, status, keterangan (kolom yang tidak ditulis di spesifikasi ditambahkan otomatis oleh _T).
// Format DonatJS: { tipe: [definisi form], data: [isi] }. Tipe field: hidden | text | textarea | option | number | rp | date | ref
//   rp = rupiah bulat; date = YYYY-MM-DD; ref = kunci asing (arr = nama tabel, nilai = id). Helper _T menyusun tipe dari teks "kolom:tipe:arr|...".
var _tipe = function (id, nama, arr, info, perlu) { return { id: id, nama: nama, arr: arr || '', info: info || '', perlu: perlu || '0' }; };
var _ID = _tipe('id', 'hidden', '', 'otomatis', '0');
var _T = function (f, rows, nama) {
  // nama (teks atau fungsi baris) dipakai bila spesifikasi tidak punya kolom nama; status bawaan "Aktif" bila tidak ada kolom status
  var tipe = [_ID];
  f.split('|').forEach(function (s) { var p = s.split(':'); tipe.push(_tipe(p[0], p[1] || 'text', p[2] || '', '', p[0] === 'nama' ? '1' : '0')); });
  var ks = tipe.slice(1).map(function (t) { return t.id; }), autoNama = ks.indexOf('nama') < 0, autoStatus = ks.indexOf('status') < 0;
  // auto = kolom pelengkap skema (tidak ditampilkan di tabel inti, tetap ada di drawer dan form)
  if (autoNama) { var tn = _tipe('nama', 'text', '', '', '1'); tn.auto = 1; tipe.splice(2, 0, tn); }
  if (autoStatus) { var ts = _tipe('status', 'option', 'Aktif,Nonaktif'); ts.auto = 1; tipe.push(ts); }
  tipe.push(_tipe('keterangan', 'textarea'));
  return { tipe: tipe, data: rows.map(function (r, i) {
    var o = { id: i + 1 }; ks.forEach(function (k, j) { o[k] = r[j]; });
    if (autoNama) { o.nama = typeof nama === 'function' ? nama(r) : (nama || ''); }
    if (autoStatus) { o.status = 'Aktif'; }
    o.keterangan = ''; return o; }) };
};
