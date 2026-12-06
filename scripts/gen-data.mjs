// gen-data.mjs - menulis public/app/ojs.data.js (skema untuk DonatJS Kit) dari src/schema.js.
// Jalankan: node scripts/gen-data.mjs   (npm run gen). Jangan edit ojs.data.js langsung.
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';
import { SPEC, VERSI } from '../src/schema.js';

const keluaran = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'app', 'ojs.data.js');
const baris = Object.entries(SPEC).map(([k, v]) => `  ${k}: _T(${JSON.stringify(v)}, [])`).join(',\n');
writeFileSync(keluaran, `// ojs.data.js - skema tabel OJS untuk DonatJS Kit (DIHASILKAN dari src/schema.js oleh scripts/gen-data.mjs; jangan diedit).
// Isi baris tidak ada di sini: dimuat dari server (D1) lewat kit/api.js sesuai peran pengguna.
var datasetVersi = ${JSON.stringify(VERSI)};

var dataset = {
${baris}
};
`);
console.log('ditulis', keluaran);
