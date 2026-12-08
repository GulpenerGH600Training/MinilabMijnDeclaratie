import { test } from 'node:test';
import assert from 'node:assert/strict';
import { maakDeclaratieOpslag } from '../public/js/declaraties.js';

test('onleesbare migratiebron geeft een fout en laat het origineel ongemoeid', async () => {
  const bron = '{stuk';
  const local = { getItem: () => bron, setItem: () => assert.fail('bron mag niet worden gewijzigd') };
  const indexedDB = { open() {
    const request = {};
    queueMicrotask(() => {
      request.result = {
        close() {},
        transaction() {
          const tx = {
            objectStore() { return { get() {
              const vraag = {};
              queueMicrotask(() => vraag.onsuccess());
              return vraag;
            } }; },
            abort() { queueMicrotask(() => tx.onabort()); },
          };
          return tx;
        },
      };
      request.onsuccess();
    });
    return request;
  } };
  const opslag = maakDeclaratieOpslag(local, indexedDB);
  await assert.rejects(opslag.alle(), /migratie|lezen/i);
  assert.equal(local.getItem(), bron);
});

test('ontbrekende IndexedDB geeft een expliciete opslagfout', async () => {
  const opslag = maakDeclaratieOpslag({ getItem: () => null }, null);
  await assert.rejects(opslag.alle(), /opslag|IndexedDB/i);
});
