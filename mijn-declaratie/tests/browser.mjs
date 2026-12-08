import { test, after, before } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const root = fileURLToPath(new URL('../public/', import.meta.url));
let server, browser, base;
before(async () => {
  server = createServer(async (req, res) => {
    try {
      const path = join(root, new URL(req.url, 'http://localhost').pathname === '/' ? 'index.html' : new URL(req.url, 'http://localhost').pathname);
      const types = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html' };
      res.setHeader('Content-Type', types[extname(path)] || 'application/octet-stream');
      res.end(await readFile(path));
    } catch { res.writeHead(404).end(); }
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
  browser = await chromium.launch({ headless: true });
});
after(async () => { if (browser) await browser.close(); if (server) await new Promise((r) => server.close(r)); });

const payload = (name, mimeType, size, signature) => {
  const buffer = Buffer.alloc(size);
  Buffer.from(signature).copy(buffer);
  return { name, mimeType, buffer };
};
const pdf = payload('bon.pdf', 'application/pdf', 2097152, [37, 80, 68, 70, 45]);
const png = payload('bon.png', 'image/png', 5242880, [137, 80, 78, 71, 13, 10, 26, 10]);
const jpg = payload('bon.jpg', 'image/jpeg', 30, [255, 216, 255]);
const exe = payload('bon.exe', 'application/x-msdownload', 1048576, [77, 90]);
const groot = payload('groot.pdf', 'application/pdf', 6291456, [37, 80, 68, 70, 45]);
const rij = (page, titel) => page.locator('li.declaratie').filter({ hasText: titel });

async function voeg(page, naam) {
  await page.locator('#omschrijving').fill(naam);
  await page.locator('#bedrag').fill('12');
  await page.locator('#datum').fill(new Date().toISOString().slice(0, 10));
  await page.locator('#categorie').selectOption('Maaltijd');
  await page.getByRole('button', { name: 'Opslaan als concept' }).click();
  await rij(page, naam).waitFor();
}
async function upload(page, naam, file) {
  const r = rij(page, naam);
  if (file) await r.locator('input[type=file]').setInputFiles(file);
  await r.getByRole('button', { name: 'Bijlage toevoegen' }).click();
}
async function download(page, naam, verwacht) {
  const [event] = await Promise.all([
    page.waitForEvent('download'),
    rij(page, naam).getByRole('button', { name: /download/i }).click(),
  ]);
  assert.equal(event.suggestedFilename(), verwacht.name);
  assert.deepEqual(await readFile(await event.path()), verwacht.buffer);
}

test('AC-1 t/m AC-6: toevoegen, herladen, weigeren en status behouden', async () => {
  const context = await browser.newContext({ acceptDownloads: true });
  const page = await context.newPage();
  await page.goto(base);
  await voeg(page, 'Declaratie A');
  await voeg(page, 'Declaratie B');
  await upload(page, 'Declaratie A', pdf);
  await rij(page, 'Declaratie A').getByText('bon.pdf').waitFor();
  assert.equal(await rij(page, 'Declaratie B').getByText('bon.pdf').count(), 0);
  await page.reload();
  await download(page, 'Declaratie A', pdf);
  await upload(page, 'Declaratie B', png);
  await rij(page, 'Declaratie B').getByText('bon.png').waitFor();
  await page.reload();
  await download(page, 'Declaratie B', png);
  for (const [file, patroon] of [[exe, /PDF|JPG|PNG/], [groot, /5 MiB/], [null, /Selecteer/]]) {
    await upload(page, 'Declaratie A', file);
    await rij(page, 'Declaratie A').locator('.fout').getByText(patroon).waitFor();
    assert.equal(await rij(page, 'Declaratie A').getByText('bon.pdf').count(), 1);
    await rij(page, 'Declaratie A').locator('input[type=file]').setInputFiles([]);
  }
  page.once('dialog', (dialog) => dialog.accept());
  await upload(page, 'Declaratie A', jpg);
  await rij(page, 'Declaratie A').getByText('bon.jpg').waitFor();
  await rij(page, 'Declaratie A').getByRole('button', { name: 'Indienen' }).click();
  await rij(page, 'Declaratie A').getByText('Ingediend').waitFor();
  await page.reload();
  await download(page, 'Declaratie A', jpg);
  await rij(page, 'Declaratie B').getByRole('button', { name: 'Verwijderen' }).click();
  await rij(page, 'Declaratie B').waitFor({ state: 'detached' });
  const remaining = await page.evaluate(async () => {
    const { maakDeclaratieOpslag } = await import('/js/declaraties.js');
    const opslag = maakDeclaratieOpslag(localStorage);
    return (await opslag.alle()).map((d) => d.omschrijving);
  });
  assert.deepEqual(remaining, ['Declaratie A']);
  const orphanCount = await page.evaluate(async () => {
    const db = await new Promise((resolve) => {
      const request = indexedDB.open('mijn-declaratie');
      request.onsuccess = () => resolve(request.result);
    });
    const count = await new Promise((resolve) => {
      const request = db.transaction('bijlagen').objectStore('bijlagen').count();
      request.onsuccess = () => resolve(request.result);
    });
    db.close();
    return count;
  });
  assert.equal(orphanCount, 1);
  await context.close();
});

test('migratie bewaart records, is herhaalbaar en weigert corrupte bron', async () => {
  const context = await browser.newContext();
  const page = await context.newPage();
  const records = [{ id: 'oud', omschrijving: 'Oud', bedrag: 7, datum: '2026-01-01', categorie: 'Overig', status: 'Ingediend', aangemaakt: '2026-01-01T00:00:00.000Z', extra: 'bewaard' }];
  await page.addInitScript((data) => localStorage.setItem('mijn-declaratie.declaraties', JSON.stringify(data)), records);
  await page.goto(base);
  await rij(page, 'Oud').waitFor();
  await page.reload();
  assert.equal(await rij(page, 'Oud').count(), 1);
  const gemigreerd = await page.evaluate(async () => {
    const { maakDeclaratieOpslag } = await import('/js/declaraties.js');
    return (await maakDeclaratieOpslag(localStorage).alle())[0];
  });
  for (const [key, value] of Object.entries(records[0])) assert.equal(gemigreerd[key], value);
  assert.deepEqual(JSON.parse(await page.evaluate(() => localStorage.getItem('mijn-declaratie.declaraties'))), records);
  await context.close();
  const c2 = await browser.newContext();
  const p2 = await c2.newPage();
  await p2.addInitScript(() => localStorage.setItem('mijn-declaratie.declaraties', '{stuk'));
  await p2.goto(base);
  await p2.getByText(/migratie|opslagfout/i).first().waitFor();
  assert.equal(await p2.evaluate(() => localStorage.getItem('mijn-declaratie.declaraties')), '{stuk');
  await c2.close();
});

test('transactie-abort behoudt oude bijlage en geselecteerd bestand', async () => {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto(base);
  await voeg(page, 'Abort');
  await upload(page, 'Abort', pdf);
  await rij(page, 'Abort').getByText('bon.pdf').waitFor();
  await page.evaluate(() => {
    const origineel = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (...args) {
      const request = origineel.apply(this, args);
      if (this.name === 'bijlagen') this.transaction.abort();
      return request;
    };
  });
  page.once('dialog', (dialog) => dialog.accept());
  await upload(page, 'Abort', jpg);
  await rij(page, 'Abort').getByText(/opslag|opslaan/i).last().waitFor();
  assert.equal(await rij(page, 'Abort').getByText('bon.pdf').count(), 1);
  assert.equal(await rij(page, 'Abort').locator('input[type=file]').evaluate((el) => el.files[0].name), 'bon.jpg');
  await page.reload();
  await download(page, 'Abort', pdf);
  page.once('dialog', (dialog) => dialog.accept());
  await upload(page, 'Abort', jpg);
  await rij(page, 'Abort').getByText('bon.jpg').waitFor();
  await download(page, 'Abort', jpg);
  await context.close();
});

test('opslag weigert toevoegen aan ontbrekende of ingediende declaratie', async () => {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto(base);
  const result = await page.evaluate(async () => {
    const { maakDeclaratieOpslag } = await import('/js/declaraties.js');
    const opslag = maakDeclaratieOpslag(localStorage);
    const d = await opslag.voegToe({ omschrijving: 'Test', bedrag: 1, datum: '2026-01-01', categorie: 'Overig' });
    await opslag.dienIn(d.id);
    const bestand = new File([new Uint8Array([37, 80, 68, 70, 45])], 'bon.pdf', { type: 'application/pdf' });
    const fouten = [];
    for (const id of [d.id, 'ontbreekt']) {
      try { await opslag.voegBijlageToe(id, bestand); } catch (e) { fouten.push(e.message); }
    }
    await opslag.verwijder(d.id);
    return { fouten, records: await opslag.alle(), bijlage: await opslag.bijlage(d.id) };
  });
  assert.equal(result.fouten.length, 2);
  assert.equal(result.records.length, 1);
  assert.equal(result.records[0].status, 'Ingediend');
  assert.equal(result.bijlage, undefined);
  await context.close();
});

test('afgebroken migratie bewaart bron en kan bij herstart opnieuw worden uitgevoerd', async () => {
  const context = await browser.newContext();
  const page = await context.newPage();
  const records = [{ id: 'migratie', omschrijving: 'Herstel', bedrag: 10, datum: '2026-01-01', categorie: 'Overig', status: 'Concept', aangemaakt: '2026-01-01T00:00:00.000Z' }];
  await page.addInitScript((data) => {
    localStorage.setItem('mijn-declaratie.declaraties', JSON.stringify(data));
    if (!sessionStorage.getItem('eenmaal')) {
      sessionStorage.setItem('eenmaal', 'ja');
      const add = IDBObjectStore.prototype.add;
      IDBObjectStore.prototype.add = function (...args) {
        const request = add.apply(this, args);
        if (this.name === 'declaraties') this.transaction.abort();
        return request;
      };
    }
  }, records);
  await page.goto(base);
  await page.getByText(/opslagfout/i).first().waitFor();
  assert.deepEqual(JSON.parse(await page.evaluate(() => localStorage.getItem('mijn-declaratie.declaraties'))), records);
  await page.reload();
  await rij(page, 'Herstel').waitFor();
  assert.equal(await rij(page, 'Herstel').count(), 1);
  await context.close();
});

test('geblokkeerde localStorage geeft een zichtbare migratiefout', async () => {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', { get() { throw new Error('geblokkeerd'); } });
  });
  await page.goto(base);
  await page.getByText(/migratie|opslagfout/i).first().waitFor();
  await context.close();
});

test('een verouderd tabblad vervangt geen bijlage zonder bevestiging', async () => {
  const context = await browser.newContext();
  const first = await context.newPage();
  await first.goto(base);
  await voeg(first, 'Gelijktijdig');
  const second = await context.newPage();
  await second.goto(base);
  await rij(second, 'Gelijktijdig').waitFor();
  await upload(first, 'Gelijktijdig', pdf);
  await rij(first, 'Gelijktijdig').getByText('bon.pdf').waitFor();
  await upload(second, 'Gelijktijdig', jpg);
  await rij(second, 'Gelijktijdig').locator('.fout').getByText(/gewijzigd/i).waitFor();
  assert.equal(await rij(second, 'Gelijktijdig').locator('input[type=file]').evaluate((el) => el.files[0].name), 'bon.jpg');
  await second.reload();
  await download(second, 'Gelijktijdig', pdf);
  await context.close();
});

test('geblokkeerde IndexedDB geeft een zichtbare opslagfout', async () => {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.addInitScript(() => {
    Object.defineProperty(window, 'indexedDB', { get() { throw new Error('geblokkeerd'); } });
  });
  await page.goto(base);
  await page.getByText(/opslagfout/i).first().waitFor();
  await context.close();
});

test('afgebroken verwijdertransactie behoudt declaratie en bijlage', async () => {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto(base);
  await voeg(page, 'Verwijderabort');
  await upload(page, 'Verwijderabort', jpg);
  await rij(page, 'Verwijderabort').getByText('bon.jpg').waitFor();
  await page.evaluate(() => {
    const origineel = IDBObjectStore.prototype.delete;
    IDBObjectStore.prototype.delete = function (...args) {
      const request = origineel.apply(this, args);
      if (this.name === 'bijlagen') this.transaction.abort();
      return request;
    };
  });
  await rij(page, 'Verwijderabort').getByRole('button', { name: 'Verwijderen' }).click();
  await page.getByText(/opslagfout/i).first().waitFor();
  await page.reload();
  await rij(page, 'Verwijderabort').waitFor();
  await download(page, 'Verwijderabort', jpg);
  await context.close();
});
