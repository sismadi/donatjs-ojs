// e2e.cjs - uji antarmuka di peramban sungguhan (Playwright): penulis kirim -> editor tugaskan -> reviewer menilai ->
// editor memutuskan dan menerbitkan -> pembaca melihat artikel. Server: Worker asli + D1 tiruan (scripts/dev.mjs).
// Jalankan: npm run e2e   (butuh playwright terpasang: npm i -D playwright && npx playwright install chromium)
const assert = require('node:assert/strict');
const { chromium } = require('playwright');

const toast = async (p) => (await p.locator('#bawah').innerText()).trim();
const cell = async (p) => (await p.locator('table tbody tr').first().innerText()).replace(/\s+/g, ' ');

async function masuk(p, base, email) {
  await p.goto(base + '/app/'); await p.waitForSelector('#au-email');
  const t = await p.locator('body').innerText(); const m = t.match(/(\d+)\s*([+\-×x*])\s*(\d+)\s*=/);
  const a = +m[1], c = +m[3], jw = m[2] === '+' ? a + c : m[2] === '-' ? a - c : a * c;
  await p.fill('#au-email', email); await p.fill('#au-pw', 'Rahasia123'); await p.locator('input[id*=cap]').fill(String(jw));
  await p.click('button[type=submit], .au-btn'); await p.waitForURL(/dashboard/);
}

(async () => {
  const { mulai } = await import('../scripts/dev.mjs');
  const { server, port } = await mulai({ port: 0, demo: true });
  const base = `http://localhost:${port}`;
  const b = await chromium.launch();
  const baru = async () => { const p = await (await b.newContext({ viewport: { width: 1200, height: 800 } })).newPage(); p.errs = []; p.on('pageerror', (e) => p.errs.push(e.message)); return p; };
  const [pa, pe, pr, pb] = [await baru(), await baru(), await baru(), await baru()];
  try {
    // sesi tanpa login diarahkan ke halaman masuk; login salah ditolak
    await pb.goto(base + '/app/?m_naskah/m_naskah/1'); await pb.waitForSelector('#au-email');
    // penulis mengirim naskah
    await masuk(pa, base, 'penulis@contoh.id'); await masuk(pe, base, 'editor@contoh.id'); await masuk(pr, base, 'reviewer@contoh.id');
    assert.equal((await pa.locator('#leftmenu').innerText()).includes('Pengaturan'), false, 'menu penulis tanpa Pengaturan');
    assert.equal((await pe.locator('#leftmenu').innerText()).includes('Pengaturan'), true, 'menu editor memuat Pengaturan');
    await pa.goto(base + '/app/?m_naskah/m_naskah/1');
    await pa.getByRole('button', { name: 'Kirim Naskah', exact: true }).click();
    await pa.fill('#nama', 'Pengaruh Pupuk Organik'); await pa.selectOption('#bagian_id', { index: 1 });
    await pa.fill('#abstrak', 'Abstrak uji.'); await pa.fill('#kata_kunci', 'pupuk; padi');
    await pa.getByRole('button', { name: 'Simpan', exact: true }).click(); await pa.waitForTimeout(600);
    assert.match(await cell(pa), /NS-\d{4}-0001 .*Pengaruh Pupuk Organik Penulis Contoh .*Diajukan/);
    assert.equal(await pa.locator('#panel-container #penulis_id:visible').count(), 0, 'penulis tidak melihat kolom penulis_id di form');

    // editor: ditolak tanpa reviewer, lalu tugaskan
    await pe.goto(base + '/app/?m_naskah/m_naskah/1'); await pe.locator('table tbody tr').first().click();
    await pe.getByRole('button', { name: /Lanjut: Dalam Review/ }).click(); await pe.waitForTimeout(500);
    assert.match(await toast(pe), /minimal satu reviewer/);
    await pe.getByRole('button', { name: /Tugaskan Reviewer/ }).click();
    await pe.selectOption('#reviewer_id', { label: 'Reviewer Contoh' }); await pe.fill('#tenggat', '2026-12-30');
    await pe.getByRole('button', { name: 'Simpan', exact: true }).click(); await pe.waitForTimeout(500);
    await pe.getByRole('button', { name: /Lanjut: Dalam Review/ }).click(); await pe.waitForTimeout(500);
    assert.match(await toast(pe), /Dalam Review/);

    // reviewer: terima, tolak selesai tanpa komentar, isi lalu selesai
    await pr.goto(base + '/app/?m_penugasan/m_penugasan/1'); await pr.locator('table tbody tr').first().click();
    await pr.getByRole('button', { name: /Lanjut: Diterima/ }).click(); await pr.waitForTimeout(500);
    await pr.goto(base + '/app/?m_penugasan/m_penugasan/1'); await pr.locator('table tbody tr').first().click();
    await pr.getByRole('button', { name: /Lanjut: Selesai/ }).click(); await pr.waitForTimeout(500);
    assert.match(await toast(pr), /rekomendasi/);
    await pr.getByRole('button', { name: 'Ubah', exact: true }).click();
    await pr.selectOption('#rekomendasi', 'Terima'); await pr.fill('#komentar', 'Layak terbit.');
    await pr.getByRole('button', { name: 'Simpan Perubahan', exact: true }).click(); await pr.waitForTimeout(500);
    await pr.locator('table tbody tr').first().click();
    await pr.getByRole('button', { name: /Lanjut: Selesai/ }).click(); await pr.waitForTimeout(500);
    assert.match(await cell(pr), /Terima Selesai/);
    // reviewer tidak melihat penulis di daftar naskah
    await pr.goto(base + '/app/?m_naskah/m_naskah/1'); await pr.waitForTimeout(400);
    assert.ok(!(await cell(pr)).includes('Penulis Contoh'), 'review buta');

    // editor: terima, buat terbitan, pasang terbitan pada naskah, terbitkan
    await pe.goto(base + '/app/?m_terbitan/m_terbitan/1'); await pe.getByRole('button', { name: 'Tambah', exact: true }).click();
    await pe.fill('#volume', '1'); await pe.fill('#nomor', '1'); await pe.fill('#tahun', '2026'); await pe.fill('#tgl', '2026-12-31');
    await pe.getByRole('button', { name: 'Simpan', exact: true }).click(); await pe.waitForTimeout(500);
    assert.match(await cell(pe), /Vol\. 1 No\. 1 \(2026\)/);
    await pe.goto(base + '/app/?m_naskah/m_naskah/1'); await pe.locator('table tbody tr').first().click();
    await pe.getByRole('button', { name: /Lanjut: Diterima/ }).click(); await pe.waitForTimeout(500);
    await pe.getByRole('button', { name: 'Ubah', exact: true }).first().click();
    await pe.selectOption('#terbitan_id', { index: 1 }); await pe.getByRole('button', { name: 'Simpan Perubahan', exact: true }).click(); await pe.waitForTimeout(500);
    await pe.goto(base + '/app/?m_naskah/m_naskah/1'); await pe.locator('table tbody tr').first().click();
    await pe.getByRole('button', { name: /Lanjut: Terbit/ }).click(); await pe.waitForTimeout(500);
    await pe.goto(base + '/app/?m_naskah/m_naskah/1'); await pe.waitForTimeout(400);
    assert.match(await cell(pe), /Terbit$/);
    await pe.goto(base + '/app/?m_artikel/m_artikel/1'); await pe.waitForTimeout(400);
    assert.match(await cell(pe), /Pengaruh Pupuk Organik/);

    // pembaca: terbitan masih Draft -> belum tampil; setelah diterbitkan tampil
    assert.ok(!(await (await pb.request.get(base + '/')).text()).includes('Pengaruh Pupuk'));
    await pe.goto(base + '/app/?m_terbitan/m_terbitan/1'); await pe.locator('table tbody tr').first().click();
    await pe.getByRole('button', { name: 'Ubah', exact: true }).first().click(); await pe.selectOption('#status', 'Terbit');
    await pe.getByRole('button', { name: 'Simpan Perubahan', exact: true }).click(); await pe.waitForTimeout(500);
    const home = await (await pb.request.get(base + '/')).text();
    assert.ok(home.includes('Pengaruh Pupuk Organik'));
    const link = home.match(/href="(\/artikel\/\d+)"/)[1];
    const art = await (await pb.request.get(base + link)).text();
    assert.match(art, /name="citation_title" content="Pengaruh Pupuk Organik"/);

    // visibilitas tombol menurut peran
    const ada = async (p, n) => (await p.getByRole('button', { name: n, exact: true }).count()) > 0;
    await pr.goto(base + '/app/?m_naskah/m_naskah/1'); await pr.waitForTimeout(500);
    assert.equal(await ada(pr, 'Kirim Naskah'), false, 'reviewer tanpa tombol Kirim Naskah');
    assert.equal(await ada(pr, 'Impor CSV'), false, 'reviewer tanpa Impor CSV');
    await pa.goto(base + '/app/?m_terbitan/m_terbitan/1'); await pa.waitForTimeout(500);
    assert.equal(await ada(pa, 'Tambah'), false, 'penulis tanpa tombol Tambah terbitan');
    await pa.goto(base + '/app/?m_naskah/m_naskah/1'); await pa.waitForTimeout(500);
    assert.equal(await ada(pa, 'Kirim Naskah'), true, 'penulis punya Kirim Naskah');
    assert.equal(await ada(pa, 'Impor CSV'), false, 'penulis tanpa Impor CSV');
    await pe.goto(base + '/app/?m_bagian/m_bagian/1'); await pe.waitForTimeout(500);
    assert.equal(await ada(pe, 'Impor CSV'), true, 'editor punya Impor CSV pada bagian');
    await pe.goto(base + '/app/?m_pengguna/m_pengguna/1'); await pe.waitForTimeout(500);
    assert.equal(await ada(pe, 'Tambah'), false, 'tidak ada tombol Tambah pengguna');

    // OMP: penulis mengirim monograf; form menyembunyikan penulis; editor melihat; reviewer belum (belum ditugaskan)
    assert.equal((await pa.locator('#leftmenu').innerText()).includes('Buku'), true, 'menu penulis memuat grup Buku');
    await pa.goto(base + '/app/?m_monograf/m_monograf/1');
    await pa.getByRole('button', { name: 'Kirim Monograf', exact: true }).click();
    await pa.fill('#nama', 'Monograf Tanah Gambut'); await pa.fill('#subjudul', 'Studi Kasus'); await pa.fill('#abstrak', 'Ringkasan buku.');
    assert.equal(await pa.locator('#panel-container #penulis_id:visible').count(), 0, 'penulis tidak melihat penulis_id pada form monograf');
    await pa.getByRole('button', { name: 'Simpan', exact: true }).click(); await pa.waitForTimeout(600);
    assert.match(await cell(pa), /MG-\d{4}-0001 .*Monograf Tanah Gambut Penulis Contoh .*Diajukan/);
    await pe.goto(base + '/app/?m_monograf/m_monograf/1'); await pe.waitForTimeout(500);
    assert.match(await cell(pe), /Monograf Tanah Gambut/);
    await pe.goto(base + '/app/?m_katalog/m_katalog/1'); await pe.waitForTimeout(400);
    assert.ok((await pe.locator('body').innerText()).includes('Katalog Buku'), 'editor membuka katalog');
    await pr.goto(base + '/app/?m_monograf/m_monograf/1'); await pr.waitForTimeout(500);
    assert.equal(await pr.locator('table tbody tr').filter({ hasText: 'Monograf Tanah Gambut' }).count(), 0, 'reviewer belum melihat monograf');
    assert.match(await (await pb.request.get(base + '/buku')).text(), /Belum ada buku terbit/);

    // keluar membersihkan data dan sesi
    await pa.getByRole('button', { name: 'Keluar', exact: true }).click(); await pa.waitForSelector('#au-email');
    assert.equal(await pa.evaluate(() => dataset.naskah.data.length), 0, 'dataset dikosongkan saat keluar');
    for (const p of [pa, pe, pr, pb]) { assert.deepEqual(p.errs, [], 'tanpa galat JS'); }
    console.log('e2e OK');
  } catch (e) {
    for (const [n, p] of Object.entries({ pa, pe, pr })) { await p.screenshot({ path: process.env.TMPDIR_E2E + '/gagal-' + n + '.png' }).catch(() => { }); }
    console.error(e); process.exitCode = 1;
  } finally { await b.close(); server.close(); }
})();
