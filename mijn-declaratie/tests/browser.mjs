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
  const page = await browser.newPage();
  const images = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 2;
    canvas.getContext('2d').fillRect(0, 0, 2, 2);
    return ['image/png', 'image/jpeg'].map((type) => canvas.toDataURL(type).split(',')[1]);
  });
  const pngBytes = Buffer.from(images[0], 'base64');
  pngLengte = pngBytes.length;
  png = payload('bon.png', 'image/png', 5242880, pngBytes);
  const jpeg = Buffer.from(images[1], 'base64');
  jpg = payload('bon.jpg', 'image/jpeg', jpeg.length, jpeg);
  await page.close();
});
after(async () => { if (browser) await browser.close(); if (server) await new Promise((r) => server.close(r)); });

const payload = (name, mimeType, size, content) => {
  const buffer = Buffer.alloc(size, mimeType === 'application/pdf' ? 32 : 0);
  Buffer.from(content).copy(buffer);
  return { name, mimeType, buffer };
};
function maakPdf() {
  const delen = ['%PDF-1.4\n'];
  const offsets = [0];
  for (const object of [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 100 100] >>',
  ]) {
    offsets.push(Buffer.byteLength(delen.join('')));
    delen.push(`${offsets.length - 1} 0 obj\n${object}\nendobj\n`);
  }
  const xref = Buffer.byteLength(delen.join(''));
  delen.push(`xref\n0 4\n0000000000 65535 f \n${offsets.slice(1).map((n) => `${String(n).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size 4 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return Buffer.from(delen.join(''));
}
const pdf = payload('bon.pdf', 'application/pdf', 2097152, maakPdf());
let png, jpg, pngLengte;
const exe = payload('bon.exe', 'application/x-msdownload', 1048576, [77, 90]);
const groot = payload('groot.pdf', 'application/pdf', 6291456, maakPdf());
const vermomd = payload('vermomd.pdf', 'application/pdf', 32, [77, 90]);
const rij = (page, titel) => page.locator('li.declaratie').filter({ hasText: titel });

for (const leesfout of [false, true]) {
  test(`onafhankelijke acties krijgen feedback tijdens upload en werken daarna (${leesfout ? 'leesfout' : 'succes'})`, async () => {
    const context = await browser.newContext({ acceptDownloads: true });
    const page = await context.newPage();
    const pageErrors = [];
    page.on('pageerror', (fout) => pageErrors.push(fout.message));
    try {
      await page.goto(base);
      await voeg(page, 'Upload loopt');
      await voeg(page, 'Andere rij');
      await voeg(page, 'Te verwijderen');
      await upload(page, 'Andere rij', jpg);
      await rij(page, 'Andere rij').getByText('bon.jpg').waitFor();
      await page.evaluate((moetFalen) => {
        const origineel = Blob.prototype.arrayBuffer;
        let eerst = true;
        Blob.prototype.arrayBuffer = async function (...args) {
          if (eerst) {
            eerst = false;
            window.lezenGestart = true;
            await new Promise((resolve) => { window.hervatLezen = resolve; });
            if (moetFalen) throw new Error('Bewuste leesfout');
          }
          return origineel.apply(this, args);
        };
      }, leesfout);
      await upload(page, 'Upload loopt', pdf);
      await page.waitForFunction(() => window.lezenGestart);
      const datum = new Date().toISOString().slice(0, 10);
      await page.locator('#omschrijving').fill('Tweede declaratie');
      await page.locator('#bedrag').fill('18.50');
      await page.locator('#datum').fill(datum);
      await page.locator('#categorie').selectOption('Overig');
      const formulierInvoer = () => page.locator('#declaratie-formulier').evaluate(
        (el) => Object.fromEntries(new FormData(el)));
      const verwacht = await formulierInvoer();
      const snapshot = () => page.evaluate(async () => {
        const { maakDeclaratieOpslag } = await import('/js/declaraties.js');
        return maakDeclaratieOpslag(localStorage).alle();
      });
      const voor = await snapshot();
      let downloads = 0;
      page.on('download', () => { downloads++; });
      const geblokkeerd = async (knop) => {
        // Wis eerdere feedback: iedere afzonderlijke klik moet zelf feedback geven.
        await page.locator('#melding').evaluate((el) => { el.hidden = true; el.textContent = ''; });
        assert.equal(await knop.isEnabled(), true);
        await knop.click();
        await page.locator('#melding').getByText(/actie niet uitgevoerd.*wacht.*probeer opnieuw/i)
          .waitFor({ timeout: 2000 });
        assert.equal(await page.locator('#melding').isVisible(), true);
        assert.doesNotMatch(await page.locator('#melding').textContent(), /opgeslagen|ingediend|verwijderd/i);
        assert.deepEqual(await formulierInvoer(), verwacht);
        assert.deepEqual(await snapshot(), voor);
        assert.equal(await rij(page, 'Tweede declaratie').count(), 0);
        assert.equal(await rij(page, 'Upload loopt').getByText('bon.pdf').count(), 0);
        assert.equal(downloads, 0);
      };
      await geblokkeerd(page.getByRole('button', { name: 'Opslaan als concept' }));
      await page.evaluate(async () => {
        const { toonDeclaraties } = await import('/js/ui.js');
        const { maakDeclaratieOpslag } = await import('/js/declaraties.js');
        toonDeclaraties(document.querySelector('#declaratie-lijst'), document.querySelector('#totaal'),
          await maakDeclaratieOpslag(localStorage).alle());
      });
      for (const [titel, naam] of [
        ['Andere rij', 'Indienen'], ['Te verwijderen', 'Verwijderen'],
        ['Andere rij', 'Download bijlage'], ['Upload loopt', 'Bijlage toevoegen'],
      ]) await geblokkeerd(rij(page, titel).getByRole('button', { name: naam }));
      assert.equal(await rij(page, 'Upload loopt').locator('input[type=file]').isDisabled(), true);
      await page.evaluate(() => window.hervatLezen());
      if (leesfout) {
        await rij(page, 'Upload loopt').locator('.fout').getByText(/gelezen/i).waitFor();
        assert.equal(await rij(page, 'Upload loopt').locator('input[type=file]')
          .evaluate((el) => el.files[0].name), 'bon.pdf');
      } else {
        await rij(page, 'Upload loopt').getByText('bon.pdf').waitFor();
      }
      assert.deepEqual(await formulierInvoer(), verwacht);
      assert.equal(await rij(page, 'Tweede declaratie').count(), 0);
      assert.equal(await rij(page, 'Upload loopt').locator('input[type=file]').isEnabled(), true);
      await page.getByRole('button', { name: 'Opslaan als concept' }).click();
      await rij(page, 'Tweede declaratie').waitFor();
      assert.equal(await page.locator('#omschrijving').inputValue(), '');
      if (leesfout) {
        await upload(page, 'Upload loopt', null);
        await rij(page, 'Upload loopt').getByText('bon.pdf').waitFor();
      }
      await download(page, 'Upload loopt', pdf);
      await download(page, 'Andere rij', jpg);
      await rij(page, 'Andere rij').getByRole('button', { name: 'Indienen' }).click();
      await rij(page, 'Andere rij').getByText('Ingediend').waitFor();
      await rij(page, 'Te verwijderen').getByRole('button', { name: 'Verwijderen' }).click();
      await rij(page, 'Te verwijderen').waitFor({ state: 'detached' });
      await page.reload();
      await rij(page, 'Tweede declaratie').waitFor();
      assert.equal(await rij(page, 'Tweede declaratie').count(), 1);
      assert.equal(await rij(page, 'Te verwijderen').count(), 0);
      await rij(page, 'Andere rij').getByText('Ingediend').waitFor();
      await download(page, 'Upload loopt', pdf);
      assert.deepEqual(pageErrors, []);
    } finally { await context.close(); }
  });
}

test('bestandsselectie blijft geblokkeerd tijdens lezen en hertekenen en is daarna weer bruikbaar', async () => {
  const context = await browser.newContext({ acceptDownloads: true });
  const page = await context.newPage();
  try {
    await page.goto(base);
    await voeg(page, 'Leesrace');
    const first = { ...pdf, name: 'first.pdf' };
    const second = { ...pdf, name: 'second.pdf' };
    await rij(page, 'Leesrace').locator('input[type=file]').setInputFiles(first);
    await page.evaluate(() => {
      const origineel = Blob.prototype.arrayBuffer;
      let eerst = true;
      window.lezenGestart = false;
      Blob.prototype.arrayBuffer = async function (...args) {
        if (eerst) {
          eerst = false;
          window.lezenGestart = true;
          await new Promise((resolve) => { window.hervatLezen = resolve; });
        }
        return origineel.apply(this, args);
      };
    });
    await rij(page, 'Leesrace').getByRole('button', { name: 'Bijlage toevoegen' }).click();
    await page.waitForFunction(() => window.lezenGestart);
    assert.equal(await rij(page, 'Leesrace').locator('input[type=file]').isDisabled(), true);
    await page.evaluate(async () => {
      const { toonDeclaraties } = await import('/js/ui.js');
      const { maakDeclaratieOpslag } = await import('/js/declaraties.js');
      toonDeclaraties(document.querySelector('#declaratie-lijst'), document.querySelector('#totaal'),
        await maakDeclaratieOpslag(localStorage).alle());
    });
    assert.equal(await rij(page, 'Leesrace').locator('input[type=file]').isDisabled(), true);
    await page.evaluate(() => window.hervatLezen());
    await rij(page, 'Leesrace').getByText('first.pdf').waitFor();
    assert.equal(await rij(page, 'Leesrace').locator('input[type=file]').isEnabled(), true);
    await download(page, 'Leesrace', first);
    await rij(page, 'Leesrace').locator('input[type=file]').setInputFiles(second);
    assert.equal(await rij(page, 'Leesrace').locator('input[type=file]').evaluate((el) => el.files[0].name), 'second.pdf');
  } finally { await context.close(); }
});

test('leesfout ontgrendelt bestandsselectie en bewaart de selectie voor een nieuwe poging', async () => {
  const context = await browser.newContext();
  const page = await context.newPage();
  try {
    await page.goto(base);
    await voeg(page, 'Leesfout');
    await page.evaluate(() => {
      const origineel = Blob.prototype.arrayBuffer;
      let eerst = true;
      Blob.prototype.arrayBuffer = function (...args) {
        if (eerst) { eerst = false; return Promise.reject(new Error('leesfout')); }
        return origineel.apply(this, args);
      };
    });
    await upload(page, 'Leesfout', pdf);
    await rij(page, 'Leesfout').locator('.fout').getByText(/gelezen/i).waitFor();
    const input = rij(page, 'Leesfout').locator('input[type=file]');
    assert.equal(await input.isEnabled(), true);
    assert.equal(await input.evaluate((el) => el.files[0].name), 'bon.pdf');
    await upload(page, 'Leesfout', null);
    await rij(page, 'Leesfout').getByText('bon.pdf').waitFor();
  } finally { await context.close(); }
});

test('formulier is tijdens een geblokkeerde IndexedDB-commit niet bewerkbaar en daarna weer bruikbaar', async () => {
  const context = await browser.newContext();
  const page = await context.newPage();
  try {
    await page.goto(base);
    await page.locator('#omschrijving').fill('Eerste');
    await page.locator('#bedrag').fill('12');
    await page.locator('#datum').fill(new Date().toISOString().slice(0, 10));
    await page.locator('#categorie').selectOption('Maaltijd');
    await page.evaluate(async () => {
      const db = await new Promise((resolve, reject) => {
        const request = indexedDB.open('mijn-declaratie');
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      const tx = db.transaction('declaraties', 'readwrite');
      const store = tx.objectStore('declaraties');
      window.laatCommitDoor = false;
      await new Promise((resolve) => {
        const herhaal = () => {
          const request = store.get('__blokkade__');
          request.onsuccess = () => {
            resolve();
            if (!window.laatCommitDoor) herhaal();
          };
        };
        herhaal();
      });
      tx.oncomplete = () => db.close();
    });
    await page.getByRole('button', { name: 'Opslaan als concept' }).click();
    assert.deepEqual(await page.locator('#declaratie-formulier input, #declaratie-formulier select, #declaratie-formulier button')
      .evaluateAll((els) => els.map((el) => el.disabled)), [true, true, true, true, true, true]);
    assert.equal(await page.locator('#omschrijving').inputValue(), 'Eerste');
    assert.equal(await rij(page, 'Eerste').count(), 0);
    await page.evaluate(() => { window.laatCommitDoor = true; });
    await rij(page, 'Eerste').waitFor();
    assert.equal(await page.locator('#omschrijving').isEnabled(), true);
    await page.locator('#omschrijving').fill('Tweede');
    assert.equal(await page.locator('#omschrijving').inputValue(), 'Tweede');
  } finally { await context.close(); }
});

test('opslagfout ontgrendelt formulier en behoudt alle invoer voor een nieuwe poging', async () => {
  const context = await browser.newContext();
  const page = await context.newPage();
  try {
    await page.goto(base);
    await page.locator('#omschrijving').fill('Herprobeer');
    await page.locator('#bedrag').fill('12');
    await page.locator('#datum').fill(new Date().toISOString().slice(0, 10));
    await page.locator('#categorie').selectOption('Maaltijd');
    await page.evaluate(() => {
      const origineel = IDBObjectStore.prototype.add;
      let eerst = true;
      IDBObjectStore.prototype.add = function (...args) {
        const request = origineel.apply(this, args);
        if (eerst && this.name === 'declaraties') { eerst = false; this.transaction.abort(); }
        return request;
      };
    });
    await page.getByRole('button', { name: 'Opslaan als concept' }).click();
    await page.locator('#melding').getByText(/opslagfout/i).waitFor();
    assert.equal(await page.locator('#omschrijving').isEnabled(), true);
    assert.equal(await page.locator('#omschrijving').inputValue(), 'Herprobeer');
    assert.equal(await page.locator('#bedrag').inputValue(), '12');
    assert.equal(await page.locator('#categorie').inputValue(), 'Maaltijd');
    assert.equal(await rij(page, 'Herprobeer').count(), 0);
    await page.getByRole('button', { name: 'Opslaan als concept' }).click();
    await rij(page, 'Herprobeer').waitFor();
  } finally { await context.close(); }
});

test('representatieve afbeeldingen worden door Chromium gedecodeerd', async () => {
  const page = await browser.newPage();
  for (const bestand of [png, jpg]) {
    const afmetingen = await page.evaluate(async ({ bytes, type }) => {
      const afbeelding = await createImageBitmap(new Blob([new Uint8Array(bytes)], { type }));
      return [afbeelding.width, afbeelding.height];
    }, { bytes: [...bestand.buffer.subarray(0, bestand === png ? pngLengte : bestand.buffer.length)], type: bestand.mimeType });
    assert.deepEqual(afmetingen, [2, 2]);
  }
  await page.close();
});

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
  await voeg(page, 'Declaratie C');
  await upload(page, 'Declaratie A', pdf);
  await rij(page, 'Declaratie A').getByText('bon.pdf').waitFor();
  assert.equal(await rij(page, 'Declaratie B').getByText('bon.pdf').count(), 0);
  await page.reload();
  await download(page, 'Declaratie A', pdf);
  await upload(page, 'Declaratie B', png);
  await rij(page, 'Declaratie B').getByText('bon.png').waitFor();
  await page.reload();
  await download(page, 'Declaratie B', png);
  for (const [file, patroon] of [[exe, /PDF|JPG|PNG/], [vermomd, /bestand|inhoud/i], [groot, /5 MiB/], [null, /Selecteer/]]) {
    await upload(page, 'Declaratie A', file);
    await rij(page, 'Declaratie A').locator('.fout').getByText(patroon).waitFor();
    assert.equal(await rij(page, 'Declaratie A').getByText('bon.pdf').count(), 1);
    assert.ok(await page.locator('#melding').isHidden() || !/bijlage opgeslagen/i.test(await page.locator('#melding').textContent()));
    await download(page, 'Declaratie A', pdf);
    await rij(page, 'Declaratie A').locator('input[type=file]').setInputFiles([]);
    await upload(page, 'Declaratie C', file);
    await rij(page, 'Declaratie C').locator('.fout').getByText(patroon).waitFor();
    assert.ok(await page.locator('#melding').isHidden() || !/bijlage opgeslagen/i.test(await page.locator('#melding').textContent()));
    assert.equal(await rij(page, 'Declaratie C').getByRole('button', { name: /download/i }).count(), 0);
    const geenBijlage = await page.evaluate(async (id) => {
      const { maakDeclaratieOpslag } = await import('/js/declaraties.js');
      return (await maakDeclaratieOpslag(localStorage).bijlage(id)) === undefined;
    }, await rij(page, 'Declaratie C').getAttribute('data-id'));
    assert.equal(geenBijlage, true);
    await rij(page, 'Declaratie C').locator('input[type=file]').setInputFiles([]);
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
  await rij(page, 'Declaratie C').getByRole('button', { name: 'Verwijderen' }).click();
  await rij(page, 'Declaratie C').waitFor({ state: 'detached' });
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

  test('nieuwe declaratie bewaart opgeschoonde omschrijving en numeriek bedrag', async () => {
    const context = await browser.newContext();
    const page = await context.newPage();
    await page.goto(base);
    const d = await page.evaluate(async () => {
      const { maakDeclaratieOpslag } = await import('/js/declaraties.js');
      const opslag = maakDeclaratieOpslag(localStorage);
      const gemaakt = await opslag.voegToe({ omschrijving: ' Lunch training ', bedrag: '18.50', datum: '2026-01-01', categorie: 'Maaltijd' });
      return { gemaakt, records: await opslag.alle() };
    });
    assert.equal(d.gemaakt.omschrijving, 'Lunch training');
    assert.equal(d.gemaakt.bedrag, 18.5);
    assert.equal(d.gemaakt.status, 'Concept');
    assert.equal(d.records.length, 1);
    assert.equal(d.records[0].omschrijving, 'Lunch training');
    assert.equal(d.records[0].bedrag, 18.5);
    await context.close();
  });

  for (const actie of ['Indienen', 'Verwijderen']) {
    test(`verouderd tabblad meldt geen succes bij ${actie.toLowerCase()}`, async () => {
      const context = await browser.newContext();
      const first = await context.newPage();
      await first.goto(base);
      await voeg(first, 'Verouderd');
      const second = await context.newPage();
      await second.goto(base);
      await rij(second, 'Verouderd').waitFor();
      await rij(first, 'Verouderd').getByRole('button', { name: 'Indienen' }).click();
      await rij(first, 'Verouderd').getByText('Ingediend').waitFor();
      await rij(second, 'Verouderd').getByRole('button', { name: actie }).click();
      await second.locator('#melding').getByText(/niet|gewijzigd|ingediend/i).waitFor();
      assert.doesNotMatch(await second.locator('#melding').textContent(), /^(Declaratie ingediend|Concept verwijderd)\./);
      await second.reload();
      await rij(second, 'Verouderd').getByText('Ingediend').waitFor();
      await context.close();
    });
  }

  test('transactieresultaat onderscheidt succesvolle en niet-uitgevoerde acties', async () => {
    const context = await browser.newContext();
    const page = await context.newPage();
    await page.goto(base);
    const resultaten = await page.evaluate(async () => {
      const { maakDeclaratieOpslag } = await import('/js/declaraties.js');
      const s = maakDeclaratieOpslag(localStorage);
      const invoer = { omschrijving: 'Test', bedrag: 1, datum: '2026-01-01', categorie: 'Overig' };
      const a = await s.voegToe(invoer);
      const b = await s.voegToe(invoer);
      return [await s.dienIn(a.id), await s.dienIn(a.id), await s.verwijder(a.id),
        await s.verwijder(b.id), await s.verwijder(b.id), await s.dienIn('ontbreekt')];
    });
    assert.deepEqual(resultaten, [true, false, false, true, false, false]);
    await context.close();
  });

  test('mislukte lijstrefresh na commit meldt opgeslagen en voorkomt dubbele invoer', async () => {
    const context = await browser.newContext();
    const page = await context.newPage();
    await page.goto(base);
    await page.locator('#omschrijving').fill('Vernieuwfout');
    await page.locator('#bedrag').fill('12');
    await page.locator('#datum').fill(new Date().toISOString().slice(0, 10));
    await page.locator('#categorie').selectOption('Maaltijd');
    await page.evaluate(() => {
      const originele = IDBObjectStore.prototype.getAll;
      let eenmaal = true;
      IDBObjectStore.prototype.getAll = function (...args) {
        if (eenmaal && this.name === 'declaraties') { eenmaal = false; throw new Error('refresh mislukt'); }
        return originele.apply(this, args);
      };
    });
    await page.getByRole('button', { name: 'Opslaan als concept' }).click();
    await page.locator('#melding').getByText(/opgeslagen.*(lijst|vernieuw)/i).waitFor();
    assert.equal(await page.locator('#omschrijving').inputValue(), '');
    const opgeslagen = await page.evaluate(async () => {
      const { maakDeclaratieOpslag } = await import('/js/declaraties.js');
      return (await maakDeclaratieOpslag(localStorage).alle()).filter((d) => d.omschrijving === 'Vernieuwfout').length;
    });
    assert.equal(opgeslagen, 1);
    await page.reload();
    await rij(page, 'Vernieuwfout').waitFor();
    await context.close();
  });

  test('selectie blijft behouden bij render door andere rij en nieuwe declaratie', async () => {
    const context = await browser.newContext();
    const page = await context.newPage();
    await page.goto(base);
    await voeg(page, 'Selectie A');
    await voeg(page, 'Selectie B');
    await rij(page, 'Selectie A').locator('input[type=file]').setInputFiles(pdf);
    await upload(page, 'Selectie B', jpg);
    await rij(page, 'Selectie B').getByText('bon.jpg').waitFor();
    assert.equal(await rij(page, 'Selectie A').locator('input[type=file]').evaluate((el) => el.files[0]?.name), 'bon.pdf');
    await voeg(page, 'Selectie C');
    assert.equal(await rij(page, 'Selectie A').locator('input[type=file]').evaluate((el) => el.files[0]?.name), 'bon.pdf');
    await upload(page, 'Selectie A', null);
    await rij(page, 'Selectie A').getByText('bon.pdf').waitFor();
    assert.equal(await rij(page, 'Selectie A').locator('input[type=file]').evaluate((el) => el.files.length), 0);
    await download(page, 'Selectie A', pdf);
    await context.close();
  });
test('nieuwe bijlagepoging met selectiefout wist eerdere succesmelding', async () => {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto(base);
  await voeg(page, 'Melding A');
  await voeg(page, 'Melding B');
  await upload(page, 'Melding A', jpg);
  await page.locator('#melding').getByText('Bijlage opgeslagen.').waitFor();
  await upload(page, 'Melding B', null);
  await rij(page, 'Melding B').locator('.fout').getByText(/selecteer/i).waitFor();
  assert.ok(await page.locator('#melding').isHidden() || !/bijlage opgeslagen/i.test(await page.locator('#melding').textContent()));
  await download(page, 'Melding A', jpg);
  assert.equal(await rij(page, 'Melding B').getByRole('button', { name: /download/i }).count(), 0);
  await context.close();
});

for (const actie of ['bijlage', 'dien-in', 'verwijder']) {
  test(`mislukte lijstrefresh na ${actie} maakt onderscheid met commit`, async () => {
    const context = await browser.newContext();
    const page = await context.newPage();
    await page.goto(base);
    await voeg(page, 'Refresh actie');
    if (actie === 'bijlage') await rij(page, 'Refresh actie').locator('input[type=file]').setInputFiles(jpg);
    await page.evaluate(() => {
      const originele = IDBObjectStore.prototype.getAll;
      let eenmaal = true;
      IDBObjectStore.prototype.getAll = function (...args) {
        if (eenmaal && this.name === 'declaraties') { eenmaal = false; throw new Error('refresh mislukt'); }
        return originele.apply(this, args);
      };
    });
    await rij(page, 'Refresh actie').locator(`button[data-actie="${actie}"]`).click();
    await page.locator('#melding').getByText(/(opgeslagen|ingediend|verwijderd).*(lijst|vernieuw)/i).waitFor();
    if (actie === 'bijlage') assert.equal(await rij(page, 'Refresh actie').locator('input[type=file]').evaluate((el) => el.files.length), 0);
    await page.reload();
    if (actie === 'bijlage') await download(page, 'Refresh actie', jpg);
    if (actie === 'dien-in') await rij(page, 'Refresh actie').getByText('Ingediend').waitFor();
    if (actie === 'verwijder') assert.equal(await rij(page, 'Refresh actie').count(), 0);
    await context.close();
  });
}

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
