// Gegevenslaag: aanmaken, ophalen, indienen en verwijderen van declaraties.
// Bewaart in localStorage. Geen DOM-code hier.

import { OPSLAG_SLEUTEL, STATUS } from './config.js';

/**
 * @typedef {Object} Declaratie
 * @property {string} id
 * @property {string} omschrijving
 * @property {number} bedrag
 * @property {string} datum       Datum van de uitgave, JJJJ-MM-DD
 * @property {string} categorie
 * @property {string} status      Zie STATUS in config.js
 * @property {string} aangemaakt  ISO-tijdstempel
 */

function lees(opslag) {
  try {
    const ruw = opslag.getItem(OPSLAG_SLEUTEL);
    const lijst = ruw ? JSON.parse(ruw) : [];
    return Array.isArray(lijst) ? lijst : [];
  } catch {
    return [];
  }
}

function schrijf(opslag, lijst) {
  opslag.setItem(OPSLAG_SLEUTEL, JSON.stringify(lijst));
}

function nieuwId() {
  return globalThis.crypto?.randomUUID?.() ?? `d-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

/**
 * Maakt een opslag voor declaraties.
 * @param {Storage} opslag localStorage in de browser, of een nep-opslag in tests.
 */
export function maakDeclaratieOpslag(opslag) {
  return {
    /** @returns {Declaratie[]} nieuwste eerst */
    alle() {
      return lees(opslag).sort((a, b) => b.aangemaakt.localeCompare(a.aangemaakt));
    },

    /** Gaat ervan uit dat de invoer al gevalideerd is. @returns {Declaratie} */
    voegToe({ omschrijving, bedrag, datum, categorie }) {
      const declaratie = {
        id: nieuwId(),
        omschrijving: omschrijving.trim(),
        bedrag: Number(bedrag),
        datum,
        categorie,
        status: STATUS.CONCEPT,
        aangemaakt: new Date().toISOString(),
      };
      schrijf(opslag, [...lees(opslag), declaratie]);
      return declaratie;
    },

    dienIn(id) {
      schrijf(opslag, lees(opslag).map((d) =>
        d.id === id && d.status === STATUS.CONCEPT ? { ...d, status: STATUS.INGEDIEND } : d,
      ));
    },

    verwijder(id) {
      schrijf(opslag, lees(opslag).filter((d) => !(d.id === id && d.status === STATUS.CONCEPT)));
    },
  };
}
