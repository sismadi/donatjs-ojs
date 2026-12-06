// buat-admin.mjs - membuat SQL untuk akun Admin pertama (atau mengatur ulang password akun yang ada).
// Pemakaian:  node scripts/buat-admin.mjs "Nama Admin" admin@contoh.id 'PasswordKuat123' > admin.sql
//   lalu:     npx wrangler d1 execute ojs --remote --file admin.sql      (hapus admin.sql sesudahnya; berisi hash password)
import { hashPassword, aturanPassword } from '../src/auth.js';

const [nama, email, pw] = process.argv.slice(2);
if (!nama || !email || !pw) { console.error('Pemakaian: node scripts/buat-admin.mjs "Nama" email password'); process.exit(1); }
try { aturanPassword(pw); } catch (e) { console.error(e.message); process.exit(1); }
if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { console.error('Format email tidak valid'); process.exit(1); }
const q = (s) => "'" + String(s).replace(/'/g, "''") + "'";
const e = email.toLowerCase();
const hash = await hashPassword(pw);
console.log(`INSERT INTO pengguna (nama, email, peran, status) VALUES (${q(nama)}, ${q(e)}, 'Admin', 'Aktif')
  ON CONFLICT(email) WHERE email <> '' DO UPDATE SET peran = 'Admin', status = 'Aktif';
INSERT INTO kredensial (pengguna_id, hash) SELECT id, ${q(hash)} FROM pengguna WHERE email = ${q(e)}
  ON CONFLICT(pengguna_id) DO UPDATE SET hash = excluded.hash, diubah = datetime('now');`);
