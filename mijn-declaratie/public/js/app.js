// Startpunt: koppelt formulier, validatie, opslag en weergave aan elkaar.

import { CATEGORIEEN } from './config.js';
import { valideerDeclaratie } from './validatie.js';
import { maakDeclaratieOpslag } from './declaraties.js';
import { toonDeclaraties, toonFouten, wisFormulier } from './ui.js';

const formulier = document.querySelector('#declaratie-formulier');
const lijst = document.querySelector('#declaratie-lijst');
const totaal = document.querySelector('#totaal');
const melding = document.querySelector('#melding');

const opslag = maakDeclaratieOpslag(window.localStorage);

function vulCategorieen() {
  const select = formulier.elements.categorie;
  for (const categorie of CATEGORIEEN) {
    select.add(new Option(categorie, categorie));
  }
}

function zetMaxDatum() {
  const nu = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  formulier.elements.datum.max = `${nu.getFullYear()}-${pad(nu.getMonth() + 1)}-${pad(nu.getDate())}`;
}

function vernieuw() {
  toonDeclaraties(lijst, totaal, opslag.alle());
}

function toonMelding(tekst) {
  melding.textContent = tekst;
  melding.hidden = false;
  clearTimeout(toonMelding.timer);
  toonMelding.timer = setTimeout(() => { melding.hidden = true; }, 3000);
}

formulier.addEventListener('submit', (event) => {
  event.preventDefault();
  const invoer = Object.fromEntries(new FormData(formulier));
  const { geldig, fouten } = valideerDeclaratie(invoer);

  toonFouten(formulier, fouten);
  if (!geldig) return;

  opslag.voegToe(invoer);
  wisFormulier(formulier);
  vernieuw();
  toonMelding('Declaratie opgeslagen als concept.');
});

lijst.addEventListener('click', (event) => {
  const knop = event.target.closest('button[data-actie]');
  if (!knop) return;
  const id = knop.closest('[data-id]').dataset.id;

  if (knop.dataset.actie === 'dien-in') {
    opslag.dienIn(id);
    toonMelding('Declaratie ingediend.');
  } else if (knop.dataset.actie === 'verwijder') {
    opslag.verwijder(id);
    toonMelding('Concept verwijderd.');
  }
  vernieuw();
});

vulCategorieen();
zetMaxDatum();
vernieuw();
