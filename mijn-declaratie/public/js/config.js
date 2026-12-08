// Centrale instellingen. Bedrijfsregels staan hier, niet verspreid door de code.

export const CATEGORIEEN = Object.freeze([
  'Reiskosten',
  'Maaltijd',
  'Kantoorartikelen',
  'Opleiding',
  'Overig',
]);

/** Hoogste bedrag dat in één declaratie mag, in euro's. */
export const MAX_BEDRAG = 2500;

/** Maximale lengte van de omschrijving, in tekens. */
export const MAX_OMSCHRIJVING = 200;

/** Hoe oud een uitgave maximaal mag zijn, in dagen. */
export const MAX_OUDERDOM_DAGEN = 90;

/** Maximale grootte van één bijlage, in MiB. */
export const MAX_BIJLAGE_MB = 5;

/** Sleutel waaronder declaraties in localStorage worden bewaard. */
export const OPSLAG_SLEUTEL = 'mijn-declaratie.declaraties';

export const STATUS = Object.freeze({
  CONCEPT: 'Concept',
  INGEDIEND: 'Ingediend',
});
