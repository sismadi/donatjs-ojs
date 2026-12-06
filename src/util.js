// util.js - pembantu kecil: respons JSON, escape HTML, tanggal, galat berstatus.

export class Galat extends Error {
  constructor(msg, status = 400) { super(msg); this.status = status; }
}

export const json = (obj, status = 200, extra = {}) =>
  new Response(JSON.stringify(obj), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...extra } });

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// tanggal hari ini menurut WIB (UTC+7), format YYYY-MM-DD
export const hariIni = () => new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10);

export function tglValid(s) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) { return false; }
  const d = new Date(s + 'T00:00:00Z');
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}
