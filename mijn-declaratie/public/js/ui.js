// Weergave: alles wat de DOM aanraakt. Geen bedrijfsregels hier.

import { STATUS } from './config.js';

const euro = new Intl.NumberFormat('nl-NL', { style: 'currency', currency: 'EUR' });
const datumFormaat = new Intl.DateTimeFormat('nl-NL', { day: 'numeric', month: 'short', year: 'numeric' });

function formatDatum(iso) {
  const [j, m, d] = iso.split('-').map(Number);
  return datumFormaat.format(new Date(j, m - 1, d));
}

/** Toont foutmeldingen bij de velden van het formulier. */
export function toonFouten(formulier, fouten) {
  for (const veld of formulier.querySelectorAll('[data-veld]')) {
    const naam = veld.dataset.veld;
    const melding = formulier.querySelector(`#fout-${naam}`);
    const input = formulier.elements[naam];
    const tekst = fouten[naam] ?? '';
    melding.textContent = tekst;
    input.setAttribute('aria-invalid', tekst ? 'true' : 'false');
  }
  const eerste = Object.keys(fouten)[0];
  if (eerste) formulier.elements[eerste].focus();
}

export function wisFormulier(formulier) {
  formulier.reset();
  toonFouten(formulier, {});
}

/** Tekent de lijst met declaraties en het totaal. */
export function toonDeclaraties(lijstElement, totaalElement, declaraties) {
  const oudeRijen = new Map([...lijstElement.children].map((rij) => [rij.dataset.id, rij]));
  const rijen = declaraties.map((declaratie) => {
    const rij = maakRij(declaratie);
    const oude = oudeRijen.get(declaratie.id);
    const input = oude?.querySelector('input[type=file]');
    const nieuwInput = rij.querySelector('input[type=file]');
    if (input && nieuwInput) {
      nieuwInput.replaceWith(input);
      rij.querySelector('.fout').textContent = oude.querySelector('.fout').textContent;
    }
    return rij;
  });
  lijstElement.replaceChildren(...rijen);
  lijstElement.closest('section').classList.toggle('is-leeg', declaraties.length === 0);

  const open = declaraties.filter((d) => d.status === STATUS.CONCEPT);
  const somOpen = open.reduce((som, d) => som + d.bedrag, 0);
  totaalElement.textContent = `${open.length} in concept · ${euro.format(somOpen)}`;
}

function maakRij(d) {
  const li = document.createElement('li');
  li.className = 'declaratie';
  li.dataset.id = d.id;
  if (d.bijlageversie) li.dataset.bijlageversie = d.bijlageversie;

  const info = document.createElement('div');
  info.className = 'declaratie__info';
  const titel = document.createElement('strong');
  titel.textContent = d.omschrijving;
  const meta = document.createElement('span');
  meta.className = 'declaratie__meta';
  meta.textContent = `${d.categorie} · ${formatDatum(d.datum)}`;
  info.append(titel, meta);

  const bedrag = document.createElement('span');
  bedrag.className = 'declaratie__bedrag';
  bedrag.textContent = euro.format(d.bedrag);

  const status = document.createElement('span');
  status.className = `status status--${d.status === STATUS.CONCEPT ? 'concept' : 'ingediend'}`;
  status.textContent = d.status;

  const acties = document.createElement('div');
  acties.className = 'declaratie__acties';
  if (d.status === STATUS.CONCEPT) {
    acties.append(
      knop('Indienen', 'dien-in', 'knop knop--klein'),
      knop('Verwijderen', 'verwijder', 'knop knop--klein knop--stil'),
    );
  }

  const bijlage = document.createElement('div');
  bijlage.className = 'declaratie__bijlage';
  if (d.bijlagenaam) {
    const naam = document.createElement('span');
    naam.textContent = d.bijlagenaam;
    bijlage.append(naam, knop('Download bijlage', 'download', 'knop knop--klein knop--stil'));
  }
  if (d.status === STATUS.CONCEPT) {
    const label = document.createElement('label');
    const input = document.createElement('input');
    const fout = document.createElement('p');
    const veldId = `bijlage-${d.id}`;
    label.htmlFor = veldId;
    label.textContent = 'Bonnetje (PDF, JPG of PNG)';
    input.id = veldId;
    input.type = 'file';
    input.accept = '.pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png';
    input.setAttribute('aria-describedby', `${veldId}-fout`);
    fout.id = `${veldId}-fout`;
    fout.className = 'fout';
    fout.setAttribute('aria-live', 'polite');
    bijlage.append(label, input, fout, knop('Bijlage toevoegen', 'bijlage', 'knop knop--klein'));
  }
  li.append(info, bedrag, status, acties, bijlage);
  return li;
}

function knop(tekst, actie, klasse) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = klasse;
  b.dataset.actie = actie;
  b.textContent = tekst;
  return b;
}
