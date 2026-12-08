import { test } from 'node:test';
import assert from 'node:assert/strict';
import { maakDeclaratieOpslag } from '../public/js/declaraties.js';
import { STATUS } from '../public/js/config.js';

// Eenvoudige vervanger voor localStorage.
function nepOpslag() {
  const data = new Map();
  return {
    getItem: (k) => (data.has(k) ? data.get(k) : null),
    setItem: (k, v) => data.set(k, String(v)),
  };
}

const invoer = { omschrijving: ' Lunch training ', bedrag: '18.50', datum: '2026-12-01', categorie: 'Maaltijd' };

test('nieuwe declaratie krijgt status Concept en een opgeschoonde omschrijving', () => {
  const opslag = maakDeclaratieOpslag(nepOpslag());
  const d = opslag.voegToe(invoer);
  assert.equal(d.status, STATUS.CONCEPT);
  assert.equal(d.omschrijving, 'Lunch training');
  assert.equal(d.bedrag, 18.5);
  assert.equal(opslag.alle().length, 1);
});

test('indienen zet de status op Ingediend', () => {
  const opslag = maakDeclaratieOpslag(nepOpslag());
  const d = opslag.voegToe(invoer);
  opslag.dienIn(d.id);
  assert.equal(opslag.alle()[0].status, STATUS.INGEDIEND);
});

test('een ingediende declaratie kan niet meer verwijderd worden', () => {
  const opslag = maakDeclaratieOpslag(nepOpslag());
  const d = opslag.voegToe(invoer);
  opslag.dienIn(d.id);
  opslag.verwijder(d.id);
  assert.equal(opslag.alle().length, 1);
});

test('een concept kan wel verwijderd worden', () => {
  const opslag = maakDeclaratieOpslag(nepOpslag());
  const d = opslag.voegToe(invoer);
  opslag.verwijder(d.id);
  assert.equal(opslag.alle().length, 0);
});
