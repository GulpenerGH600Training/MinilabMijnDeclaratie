// Asynchrone, lokale gegevenslaag. Declaraties en bijlagen delen transacties.
import { DATABASE_NAAM, OPSLAG_SLEUTEL, STATUS } from './config.js';
import { valideerBijlage, valideerBijlageInhoud } from './validatie.js';

function nieuwId() {
  return globalThis.crypto?.randomUUID?.() ?? `d-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function transactie(db, stores, mode, actie) {
  return new Promise((resolve, reject) => {
    let tx, resultaat, reden;
    try {
      tx = db.transaction(stores, mode);
      tx.oncomplete = () => resolve(resultaat);
      tx.onabort = () => reject(reden || new Error('Opslagfout: transactie afgebroken.', { cause: tx.error }));
      tx.onerror = () => {};
      actie(tx, (waarde) => { resultaat = waarde; }, (fout) => {
        reden = fout;
        tx.abort();
      });
    } catch (fout) {
      if (tx) { try { tx.abort(); } catch {} }
      reject(new Error('Opslagfout: transactie kon niet worden uitgevoerd.', { cause: fout }));
    }
  });
}

function openDatabase(indexedDB) {
  return new Promise((resolve, reject) => {
    if (!indexedDB) return reject(new Error('Opslagfout: IndexedDB is niet beschikbaar.'));
    let request, geblokkeerd = false;
    try { request = indexedDB.open(DATABASE_NAAM, 1); }
    catch (fout) { reject(new Error('Opslagfout: IndexedDB kon niet openen.', { cause: fout })); return; }
    request.onupgradeneeded = () => {
      const db = request.result;
      db.createObjectStore('declaraties', { keyPath: 'id' });
      db.createObjectStore('bijlagen', { keyPath: 'id' });
      db.createObjectStore('meta');
    };
    request.onerror = () => reject(new Error('Opslagfout: IndexedDB kon niet openen.', { cause: request.error }));
    request.onblocked = () => {
      geblokkeerd = true;
      reject(new Error('Opslagfout: IndexedDB is geblokkeerd door een ander tabblad.'));
    };
    request.onsuccess = () => {
      if (geblokkeerd) { request.result.close(); return; }
      request.result.onversionchange = () => request.result.close();
      resolve(request.result);
    };
  });
}

export function maakDeclaratieOpslag(local, indexedDB = globalThis.indexedDB) {
  let klaar;
  async function database() {
    if (!klaar) {
      klaar = (async () => {
        const db = await openDatabase(indexedDB);
        try {
          await transactie(db, ['meta', 'declaraties'], 'readwrite', (tx, klaar, faal) => {
            const meta = tx.objectStore('meta');
            const vraag = meta.get('migratie');
            vraag.onsuccess = () => {
              if (vraag.result) return;
              try {
                const ruw = local.getItem(OPSLAG_SLEUTEL);
                const records = ruw === null ? [] : JSON.parse(ruw);
                if (!Array.isArray(records) || records.some((d) => !d || typeof d.id !== 'string') ||
                    new Set(records.map((d) => d.id)).size !== records.length) throw new Error('Ongeldige bron');
                for (const record of records) tx.objectStore('declaraties').add(record);
                meta.put(true, 'migratie');
              } catch (fout) {
                faal(new Error('Migratiefout: bestaande declaraties konden niet worden gelezen.', { cause: fout }));
              }
            };
          });
          return db;
        } catch (fout) { db.close(); throw fout; }
      })().catch((fout) => { klaar = undefined; throw fout; });
    }
    return klaar;
  }
  async function voer(stores, mode, actie) {
    return transactie(await database(), stores, mode, actie);
  }
  return {
    async alle() {
      return voer(['declaraties', 'bijlagen'], 'readonly', (tx, zet) => {
        const ds = tx.objectStore('declaraties').getAll();
        const bs = tx.objectStore('bijlagen').getAll();
        bs.onsuccess = () => {
          const bijlagen = new Map(bs.result.map((b) => [b.id, b]));
          zet(ds.result.map((d) => ({ ...d, bijlagenaam: bijlagen.get(d.id)?.naam, bijlageversie: bijlagen.get(d.id)?.versie }))
            .sort((a, b) => b.aangemaakt.localeCompare(a.aangemaakt)));
        };
        // getAll requests in een transactie worden in volgorde uitgevoerd.
      });
    },
    async voegToe({ omschrijving, bedrag, datum, categorie }) {
      const d = { id: nieuwId(), omschrijving: omschrijving.trim(), bedrag: Number(bedrag), datum, categorie, status: STATUS.CONCEPT, aangemaakt: new Date().toISOString() };
      return voer(['declaraties'], 'readwrite', (tx, zet) => { tx.objectStore('declaraties').add(d); zet(d); });
    },
    async dienIn(id) {
      return voer(['declaraties'], 'readwrite', (tx, zet) => {
        const store = tx.objectStore('declaraties');
        const q = store.get(id);
        q.onsuccess = () => {
          const concept = q.result?.status === STATUS.CONCEPT;
          if (concept) store.put({ ...q.result, status: STATUS.INGEDIEND });
          zet(concept);
        };
      });
    },
    async verwijder(id) {
      return voer(['declaraties', 'bijlagen'], 'readwrite', (tx, zet) => {
        const store = tx.objectStore('declaraties');
        const q = store.get(id);
        q.onsuccess = () => {
          const concept = q.result?.status === STATUS.CONCEPT;
          if (concept) {
            store.delete(id);
            tx.objectStore('bijlagen').delete(id);
          }
          zet(concept);
        };
      });
    },
    async voegBijlageToe(id, bestand, verwachteVersie = null) {
      const meta = valideerBijlage(bestand);
      if (!meta.geldig) throw new Error(meta.fouten.bijlage);
      const inhoud = await valideerBijlageInhoud(bestand);
      if (!inhoud.geldig) throw new Error(inhoud.fouten.bijlage);
      return voer(['declaraties', 'bijlagen'], 'readwrite', (tx, zet, faal) => {
        const q = tx.objectStore('declaraties').get(id);
        q.onsuccess = () => {
          if (!q.result || q.result.status !== STATUS.CONCEPT) {
            faal(new Error('Bijlage kan alleen aan een bestaande conceptdeclaratie worden toegevoegd.'));
            return;
          }
          const store = tx.objectStore('bijlagen');
          const bestaande = store.get(id);
          bestaande.onsuccess = () => {
            if ((bestaande.result?.versie ?? null) !== verwachteVersie) {
              faal(new Error('De bijlage is in een ander tabblad gewijzigd; herlaad en probeer opnieuw.'));
              return;
            }
            store.put({ id, naam: bestand.name, bestand, versie: nieuwId() });
          };
        };
      });
    },
    async bijlage(id) {
      return voer(['bijlagen'], 'readonly', (tx, zet) => {
        const q = tx.objectStore('bijlagen').get(id);
        q.onsuccess = () => zet(q.result);
      });
    },
  };
}
