# Mijn Declaratie

Starter-app voor de GH-600 agent-labs. Medewerkers leggen onkosten vast als concept en dienen ze in.
Vanilla HTML, CSS en JavaScript (ES-modules), zonder frameworks en zonder dependencies.

> Deze app kan nog **geen bijlagen** (bonnetjes) toevoegen. Dat is precies wat je in de labs gaat bouwen.

## Starten

Vereist: Node.js 20 of hoger.

```bash
npm start      # app op http://localhost:3000
npm test       # alle tests, met de ingebouwde test runner van Node
```

`npm install` is niet nodig: er zijn geen packages.

## Structuur

```
public/
  index.html          Pagina en formulier
  css/styles.css      Opmaak
  js/
    app.js            Startpunt: koppelt formulier, validatie, opslag en weergave
    config.js         Bedrijfsregels en instellingen (categorieën, limieten)
    validatie.js      Pure validatiefuncties, zonder DOM
    declaraties.js    Gegevenslaag: opslaan in localStorage
    ui.js             Weergave: alles wat de DOM aanraakt
tests/
  validatie.test.js
  declaraties.test.js
server.js             Kleine statische webserver (ES-modules laden niet via file://)
```

## Afspraken in de code

- **Bedrijfsregels staan in `config.js`.** Limieten en keuzelijsten staan nergens anders hard in de code.
- **Validatie is puur.** Functies in `validatie.js` geven `{ geldig, fouten }` terug, met per veld een Nederlandstalige foutmelding. Ze raken de DOM niet en zijn daardoor los te testen.
- **Lagen zijn gescheiden.** `declaraties.js` kent geen DOM, `ui.js` kent geen bedrijfsregels, `app.js` verbindt ze.
- **Elke regel heeft een test.** Tests gebruiken een vaste datum voor "vandaag" en een nep-opslag in plaats van `localStorage`.
- **Toegankelijk formulier.** Elk veld heeft een label, foutmeldingen staan in een element met `aria-live` en het veld krijgt `aria-invalid`.

## Bedrijfsregels voor declaraties

| Regel | Waarde |
|---|---|
| Omschrijving | Verplicht, maximaal 200 tekens |
| Bedrag | Groter dan € 0, maximaal € 2500, maximaal twee decimalen |
| Datum | Niet in de toekomst, maximaal 90 dagen oud |
| Categorie | Reiskosten, Maaltijd, Kantoorartikelen, Opleiding of Overig |
| Status | Nieuw is Concept; alleen een concept kan worden ingediend of verwijderd |
| Bijlagelimiet | 5 MiB per bestand; de bijlagefunctie wordt in Lab 4 toegevoegd |
