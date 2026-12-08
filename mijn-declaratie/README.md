# Mijn Declaratie

Starter-app voor de GH-600 agent-labs. Medewerkers leggen onkosten vast als concept en dienen ze in.
Vanilla HTML, CSS en JavaScript (ES-modules), zonder frontend-framework.

## Starten

Vereist: Node.js 20 of hoger.

```bash
npm start      # app op http://localhost:3000
npm test       # Node-unit- en regressietests
```

De app zelf heeft geen runtime-packages nodig. Voor de browsertests is Playwright
nodig (vermeld in `package.json`) en een Chromium-browser:

```bash
npm install
npx playwright install chromium
node --test tests/browser.mjs
```

De browsertests starten en stoppen zelf een statische server op een vrije poort.
Ze gebruiken echte browserbestanden en IndexedDB; `npm test` voert deze afzonderlijke
browsertests niet uit.

## Bijlagen en opslag

Maak eerst een conceptdeclaratie en selecteer daarna per concept één PDF, JPG,
JPEG of PNG van maximaal **5.242.880 bytes (5 MiB)**. Klik op 'Bijlage toevoegen'.
Vervanging vraagt bevestiging; ingediende declaraties behouden hun bijlage maar
kunnen niet worden gewijzigd. De naam en downloadactie blijven na herladen
zichtbaar. Extensie, eventueel MIME-type en bestandssignatuur worden gecontroleerd;
de signatuurcontrole bewijst niet dat het hele bestand geldig of veilig is.

Declaraties en bestanden staan in IndexedDB, lokaal voor dezelfde browser, hetzelfde
profiel en dezelfde origin. Ze worden niet naar een server geüpload of tussen
apparaten gesynchroniseerd. Browserquota, privégebruik of het wissen van sitegegevens
kunnen de opslag beperken of verwijderen; dit is geen back-up.

Bij de eerste start worden bestaande declaraties uit localStorage transactioneel
gekopieerd; de oorspronkelijke sleutel blijft intact als herstelkopie. Bij een
migratie- of opslagfout verschijnt een melding en kan na het oplossen van de
oorzaak opnieuw worden geprobeerd. Wis de sitegegevens niet als herstelpoging:
daarmee kunnen ook nieuwe gegevens verloren gaan. De oude localStorage-kopie
wordt na migratie niet bijgewerkt en bevat geen nieuwe declaraties of bijlagen;
herstel daaruit kan dus latere wijzigingen verliezen. Sluit oude tabbladen vóór
uitrol: oudere versies kunnen nog naar localStorage schrijven en die wijzigingen
worden niet automatisch overgenomen.

## Structuur

```
public/
  index.html          Pagina en formulier
  css/styles.css      Opmaak
  js/
    app.js            Startpunt: koppelt formulier, validatie, opslag en weergave
    config.js         Bedrijfsregels en instellingen (categorieën, limieten)
    validatie.js      Pure validatiefuncties, zonder DOM
    declaraties.js    Gegevenslaag: IndexedDB en migratie uit localStorage
    ui.js             Weergave: alles wat de DOM aanraakt
tests/
  validatie.test.js
  declaraties.test.js
  bijlagen.test.js
  browser.mjs         Afzonderlijke Playwright-browsertests
server.js             Kleine statische webserver (ES-modules laden niet via file://)
```

## Afspraken in de code

- **Bedrijfsregels staan in `config.js`.** Limieten en keuzelijsten staan nergens anders hard in de code.
- **Validatie is puur.** Functies in `validatie.js` geven `{ geldig, fouten }` terug, met per veld een Nederlandstalige foutmelding. Ze raken de DOM niet en zijn daardoor los te testen.
- **Lagen zijn gescheiden.** `declaraties.js` kent geen DOM, `ui.js` kent geen bedrijfsregels, `app.js` verbindt ze.
- **Elke regel heeft een test.** Unit-tests gebruiken waar nodig een vaste datum of nep-opslag; browsertests gebruiken echte IndexedDB.
- **Toegankelijk formulier.** Elk veld heeft een label, foutmeldingen staan in een element met `aria-live` en het veld krijgt `aria-invalid`.

## Bedrijfsregels voor declaraties

| Regel | Waarde |
|---|---|
| Omschrijving | Verplicht, maximaal 200 tekens |
| Bedrag | Groter dan € 0, maximaal € 2500, maximaal twee decimalen |
| Datum | Niet in de toekomst, maximaal 90 dagen oud |
| Categorie | Reiskosten, Maaltijd, Kantoorartikelen, Opleiding of Overig |
| Status | Nieuw is Concept; alleen een concept kan worden ingediend of verwijderd |
| Bijlagelimiet | 5 MiB per bestand; één bijlage per concept |
