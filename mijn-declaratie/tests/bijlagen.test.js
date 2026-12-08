import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MAX_BIJLAGE_MB } from '../public/js/config.js';
import { valideerBijlage, valideerBijlageInhoud } from '../public/js/validatie.js';

const MIB = 1024 * 1024;
const bestand = (naam, grootte, type) => ({ name: naam, size: grootte, type });

test('accepteert een PDF van 2 MiB', () => {
  const resultaat = valideerBijlage(bestand('bon.pdf', 2 * MIB, 'application/pdf'));
  assert.equal(resultaat.geldig, true);
  assert.deepEqual(resultaat.fouten, {});
});

test('accepteert een PNG van precies MAX_BIJLAGE_MB MiB', () => {
  const resultaat = valideerBijlage(
    bestand('bon.png', MAX_BIJLAGE_MB * MIB, 'image/png'),
  );
  assert.equal(resultaat.geldig, true);
  assert.deepEqual(resultaat.fouten, {});
});

test('accepteert een JPG van maximaal MAX_BIJLAGE_MB MiB', () => {
  const resultaat = valideerBijlage(
    bestand('bon.jpg', MAX_BIJLAGE_MB * MIB, 'image/jpeg'),
  );
  assert.equal(resultaat.geldig, true);
  assert.deepEqual(resultaat.fouten, {});
});

test('weigert een EXE-bestand met een duidelijke foutmelding', () => {
  const resultaat = valideerBijlage(
    bestand('bon.exe', 1 * MIB, 'application/x-msdownload'),
  );
  assert.equal(resultaat.geldig, false);
  assert.ok(resultaat.fouten.bijlage);
});

test('weigert een PDF groter dan MAX_BIJLAGE_MB MiB met een duidelijke foutmelding', () => {
  const resultaat = valideerBijlage(
    bestand('bon.pdf', (MAX_BIJLAGE_MB + 1) * MIB, 'application/pdf'),
  );
  assert.equal(resultaat.geldig, false);
  assert.ok(resultaat.fouten.bijlage);
});

test('weigert een upload zonder geselecteerd bestand met een duidelijke foutmelding', () => {
  const resultaat = valideerBijlage(null);
  assert.equal(resultaat.geldig, false);
  assert.ok(resultaat.fouten.bijlage);
});

test('absolute grens en alle ondersteunde signaturen', async () => {
  const gevallen = [
    ['bon.pdf', 'application/pdf', [37, 80, 68, 70, 45], 2097152],
    ['bon.png', 'image/png', [137, 80, 78, 71, 13, 10, 26, 10], 5242880],
    ['bon.jpg', 'image/jpeg', [255, 216, 255], 12],
    ['bon.jpeg', '', [255, 216, 255], 12],
  ];
  for (const [naam, type, header, size] of gevallen) {
    const bytes = new Uint8Array(size);
    bytes.set(header);
    const file = new File([bytes], naam, { type });
    assert.equal(valideerBijlage(file).geldig, true, naam);
    assert.equal((await valideerBijlageInhoud(file)).geldig, true, naam);
  }
  assert.equal(valideerBijlage(bestand('bon.png', 5242881, 'image/png')).geldig, false);
  assert.match(valideerBijlage(bestand('bon.pdf', 6291456, 'application/pdf')).fouten.bijlage, /5 MiB/);
  assert.equal(valideerBijlage(bestand('bon.pdf', 2, 'image/png')).geldig, false);
});

test('weigert misleidende of ontbrekende signatuur en meldt leesfouten', async () => {
  for (const bytes of [[77, 90], []]) {
    const file = new File([new Uint8Array(bytes)], 'bon.pdf', { type: 'application/pdf' });
    assert.match((await valideerBijlageInhoud(file)).fouten.bijlage, /bestand|inhoud/i);
  }
  const stuk = { name: 'bon.pdf', slice() { throw new Error('leesfout'); } };
  assert.match((await valideerBijlageInhoud(stuk)).fouten.bijlage, /lezen/i);
});
