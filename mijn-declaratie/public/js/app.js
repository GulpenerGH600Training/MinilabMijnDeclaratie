// Startpunt: koppelt formulier, validatie, opslag en weergave.
import { CATEGORIEEN } from './config.js';
import { valideerDeclaratie, valideerBijlage, valideerBijlageInhoud } from './validatie.js';
import { maakDeclaratieOpslag } from './declaraties.js';
import { toonDeclaraties, toonFouten, wisFormulier } from './ui.js';

const formulier = document.querySelector('#declaratie-formulier');
const lijst = document.querySelector('#declaratie-lijst');
const totaal = document.querySelector('#totaal');
const melding = document.querySelector('#melding');
// De getter zelf kan door browserbeleid falen; lees hem pas binnen de migratie.
const opslag = maakDeclaratieOpslag(
  { getItem: (sleutel) => window.localStorage.getItem(sleutel) },
  { open: (...args) => window.indexedDB.open(...args) },
);
let bezig = false;

for (const categorie of CATEGORIEEN) formulier.elements.categorie.add(new Option(categorie, categorie));
const nu = new Date();
const pad = (n) => String(n).padStart(2, '0');
formulier.elements.datum.max = `${nu.getFullYear()}-${pad(nu.getMonth() + 1)}-${pad(nu.getDate())}`;

async function vernieuw() {
  toonDeclaraties(lijst, totaal, await opslag.alle());
}
function toonMelding(tekst, blijvend = false) {
  melding.textContent = tekst;
  melding.hidden = false;
  clearTimeout(toonMelding.timer);
  if (!blijvend) toonMelding.timer = setTimeout(() => { melding.hidden = true; }, 3000);
}
function wisMelding() {
  clearTimeout(toonMelding.timer);
  melding.hidden = true;
  melding.textContent = '';
}
async function vernieuwNaCommit(succes) {
  try {
    await vernieuw();
    toonMelding(succes);
  } catch {
    toonMelding(`${succes} De lijst kon niet worden vernieuwd. Herlaad de pagina; voer de gegevens niet opnieuw in.`, true);
  }
}
function veldfout(input, tekst) {
  input.closest('[data-id]').querySelector('.fout').textContent = tekst;
  input.setAttribute('aria-invalid', tekst ? 'true' : 'false');
  if (tekst) input.focus();
}
async function uitvoer(actie) {
  if (bezig) {
    toonMelding('Actie niet uitgevoerd: er loopt nog een andere actie. Wacht tot deze klaar is en probeer opnieuw.', true);
    return;
  }
  bezig = true;
  try { await actie(); } finally { bezig = false; }
}

formulier.addEventListener('submit', (event) => {
  event.preventDefault();
  uitvoer(async () => {
    const invoer = Object.fromEntries(new FormData(formulier));
    const { geldig, fouten } = valideerDeclaratie(invoer);
    toonFouten(formulier, fouten);
    if (!geldig) return;
    const velden = [...formulier.elements].map((veld) => [veld, veld.disabled]);
    for (const [veld] of velden) veld.disabled = true;
    try {
      await opslag.voegToe(invoer);
      wisFormulier(formulier);
      await vernieuwNaCommit('Declaratie opgeslagen als concept.');
    } catch (fout) { toonMelding(`Opslagfout: ${fout.message}`, true); }
    finally { for (const [veld, disabled] of velden) veld.disabled = disabled; }
  });
});

lijst.addEventListener('click', (event) => {
  const knop = event.target.closest('button[data-actie]');
  if (!knop) return;
  uitvoer(async () => {
    const rij = knop.closest('[data-id]');
    const id = rij.dataset.id;
    const actie = knop.dataset.actie;
    try {
      if (actie === 'bijlage') {
        wisMelding();
        const input = rij.querySelector('input[type=file]');
        const bestand = input.files[0];
        const eerderUitgeschakeld = input.disabled;
        input.disabled = true;
        try {
          const meta = valideerBijlage(bestand);
          const resultaat = meta.geldig ? await valideerBijlageInhoud(bestand) : meta;
          veldfout(input, resultaat.fouten.bijlage || '');
          if (!resultaat.geldig) return;
          if (rij.querySelector('[data-actie=download]') && !window.confirm('Bestaande bijlage vervangen?')) return;
          try { await opslag.voegBijlageToe(id, bestand, rij.dataset.bijlageversie || null); }
          catch (fout) { veldfout(input, `Opslagfout: ${fout.message}`); return; }
          input.value = '';
          await vernieuwNaCommit('Bijlage opgeslagen.');
        } finally {
          input.disabled = eerderUitgeschakeld;
          if (input.getAttribute('aria-invalid') === 'true') input.focus();
        }
      } else if (actie === 'download') {
        const bijlage = await opslag.bijlage(id);
        if (!bijlage) throw new Error('Bijlage niet gevonden.');
        const url = URL.createObjectURL(bijlage.bestand);
        const link = document.createElement('a');
        link.href = url;
        link.download = bijlage.naam;
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      } else {
        const uitgevoerd = actie === 'dien-in' ? await opslag.dienIn(id) : await opslag.verwijder(id);
        if (!uitgevoerd) {
          try { await vernieuw(); } catch {}
          toonMelding('Actie niet uitgevoerd: de declaratie bestaat niet meer of is geen concept. Herlaad de pagina.', true);
          return;
        }
        await vernieuwNaCommit(actie === 'dien-in' ? 'Declaratie ingediend.' : 'Concept verwijderd.');
      }
    } catch (fout) { toonMelding(`Opslagfout: ${fout.message}`, true); }
  });
});

vernieuw().catch((fout) => toonMelding(`Opslagfout: ${fout.message}`, true));
