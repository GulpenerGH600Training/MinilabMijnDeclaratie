import { test } from 'node:test';
import assert from 'node:assert/strict';
import { valideerDeclaratie } from '../public/js/validatie.js';

// Vaste "vandaag", zodat de tests elke dag hetzelfde resultaat geven.
const VANDAAG = new Date(2026, 11, 8); // 8 december 2026

const geldig = {
  omschrijving: 'Treinkaartje klantbezoek',
  bedrag: '24.60',
  datum: '2026-12-01',
  categorie: 'Reiskosten',
};

test('accepteert een volledig ingevulde declaratie', () => {
  const resultaat = valideerDeclaratie(geldig, VANDAAG);
  assert.equal(resultaat.geldig, true);
  assert.deepEqual(resultaat.fouten, {});
});

test('weigert een lege omschrijving', () => {
  const { geldig: ok, fouten } = valideerDeclaratie({ ...geldig, omschrijving: '   ' }, VANDAAG);
  assert.equal(ok, false);
  assert.ok(fouten.omschrijving);
});

test('weigert een bedrag van nul of lager', () => {
  assert.ok(valideerDeclaratie({ ...geldig, bedrag: '0' }, VANDAAG).fouten.bedrag);
  assert.ok(valideerDeclaratie({ ...geldig, bedrag: '-5' }, VANDAAG).fouten.bedrag);
});

test('accepteert het maximale bedrag en weigert daarboven', () => {
  assert.equal(valideerDeclaratie({ ...geldig, bedrag: '2500' }, VANDAAG).geldig, true);
  assert.ok(valideerDeclaratie({ ...geldig, bedrag: '2500.01' }, VANDAAG).fouten.bedrag);
});

test('weigert meer dan twee decimalen', () => {
  assert.ok(valideerDeclaratie({ ...geldig, bedrag: '10.005' }, VANDAAG).fouten.bedrag);
});

test('weigert een datum in de toekomst', () => {
  assert.ok(valideerDeclaratie({ ...geldig, datum: '2026-12-09' }, VANDAAG).fouten.datum);
});

test('weigert een uitgave ouder dan 90 dagen', () => {
  assert.equal(valideerDeclaratie({ ...geldig, datum: '2026-09-09' }, VANDAAG).geldig, true);
  assert.ok(valideerDeclaratie({ ...geldig, datum: '2026-09-08' }, VANDAAG).fouten.datum);
});

test('weigert een onbekende categorie', () => {
  assert.ok(valideerDeclaratie({ ...geldig, categorie: 'Vakantie' }, VANDAAG).fouten.categorie);
});
