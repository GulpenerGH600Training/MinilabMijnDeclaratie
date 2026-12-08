import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MAX_BIJLAGE_MB } from '../public/js/config.js';
import { valideerBijlage } from '../public/js/validatie.js';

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
