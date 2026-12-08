# Plan User Story 4: bijlagen bij declaraties

## Doel en uitgangspunten

Voeg een PDF-, JPG- of PNG-bon blijvend toe aan de juiste declaratie, met een inclusieve grens van **5.242.880 bytes (5 MiB)**. Weiger ontbrekende, te grote en niet-ondersteunde bestanden met een herkenbare melding. Behoud bestaande declaraties en hun gedrag.

Bronnen: `state/requirements.md` (FR-1 t/m FR-6 en AC-1 t/m AC-6), de door de gebruiker aangeleverde onderzoeksbevindingen en de applicatiecode. `state/acceptance-tests.md` ontbreekt; de scenario's staan wel in `requirements.md`. Er is geen afzonderlijk onderzoeksdocument in `state`.

Huidige situatie: `valideerBijlage` controleert aanwezigheid, extensie, passend MIME-type indien aanwezig en grootte; er is nog geen bestandsveld, koppeling, duurzame bestandsopslag of weergave. Declaraties staan als JSON in localStorage; de server is uitsluitend statisch. Het bestaande plan en de README zijn op dit punt verouderd.

## Voorgestelde keuzes

- **Interactie:** behoud het bestaande formulier voor declaraties zonder verplichte bijlage. Voeg bij iedere conceptdeclaratie een afzonderlijke actie toe om één bestand te selecteren en toe te voegen. De actie zonder selectie geeft een fout (AC-6); gewoon een declaratie zonder bijlage opslaan blijft mogelijk. Eén bijlage per declaratie en vervanging na expliciete bevestiging zijn voorstellen, geen story-eisen.
- **Opslag:** migreer declaraties naar IndexedDB en bewaar bestanden daar als `Blob`/`File`, gekoppeld op declaratie-ID; sla geen base64 in localStorage op. Zet declaratie en bijlage in afzonderlijke object stores binnen dezelfde database, zodat wijzigen en verwijderen transactioneel kunnen gebeuren. IndexedDB is lokaal per browserprofiel en origin, niet gedeeld tussen apparaten en kan door browserbeleid, wissen van sitegegevens of quota verdwijnen; dit is geen serverback-up.
- **Migratie:** lees de bestaande localStorage-sleutel zonder die te wissen of te overschrijven. Kopieer alle bestaande records met ID, status en overige velden ongewijzigd in één IndexedDB-transactie samen met een migratiemarkering; pas na succesvolle commit gebruikt de nieuwe versie IndexedDB. Een ontbrekend bijlageveld betekent geen bijlage. Bij onleesbare bron, mislukte opening of transactie: zichtbare fout, geen lege lijst als schijnbare succesvolle migratie en origineel intact; herstart mag veilig opnieuw proberen zonder duplicaten. Bewaar localStorage als herstelkopie, niet als tweede actuele bron. Regel gelijktijdige migratie met de markering in dezelfde transactie; beoordeel oude nog open tabbladen expliciet als uitrolrisico.
- **Validatie:** hergebruik de pure bestaande validator voor extensie (`.pdf`, `.jpg`/`.jpeg`, `.png`), MIME indien opgegeven en `size <= 5.242.880`. Voeg vóór opslag een asynchrone controle van PDF-, JPEG- en PNG-bestandssignaturen toe, passend bij de extensie; leeg MIME blijft volgens bestaand gedrag toegestaan. `accept` in het bestandsveld is slechts een selectiehulp, geen validatie. Een handtekeningcontrole bewijst niet dat de volledige inhoud geldig of veilig is; strengere parsing is een open beslissing, geen bestaande eis.
- **Fouten:** toon veldspecifiek een Nederlandstalige melding met reden en toegestane typen of grens; behandel lees-, IndexedDB-, quota- en transactiefouten afzonderlijk als opslagfout. Meld alleen succes na transactiecommit; behoud selectie en eerdere bijlage bij fout en toon geen niet-opgeslagen bestand.

## Stappen

1. **Contract en regressiebasis vastleggen — AC-1 t/m AC-6.** Bevestig de aparte bijlageactie, één bijlage en voorgestelde validatie met productverantwoordelijke. Leg toetsbaar vast dat bestaande declaraties zonder bijlage blijven werken en dat een bestand ook na herladen bij dezelfde declaratie terug te vinden en te downloaden is. Neem de absolute grenzen in tests op, onafhankelijk van de productieconstante.
2. **Validatie aanscherpen — AC-1 t/m AC-6.** Behoud de bestaande pure metadatavalidator en voeg een afzonderlijk testbare asynchrone signatuurcontrole toe. Combineer de resultaten vóór elke opslagpoging; definieer duidelijke fouten voor ontbrekend bestand, type/signatuur, grootte en mislukte bestandslezing. Test ook 5.242.881 bytes en een EXE met misleidende extensie.
3. **Duurzame gegevenslaag en migratie realiseren — AC-1 t/m AC-3; AC-4 t/m AC-6 voor geen mutatie.** Migreer volgens bovenstaande keuze; maak bestaande opslagmethoden asynchroon en voeg transacties voor koppelen, ophalen en verwijderen toe. Valideer dat de declaratie bestaat en concept is binnen de transactie. Bij vervanging oude en nieuwe bijlage atomair wisselen; bij verwijderen van een concept declaratie én bijlage atomair verwijderen. Ingediende declaraties en hun bijlagen blijven behouden. Foutinjectie moet aantonen dat quota/abort geen gedeeltelijke wijziging of succesmelding veroorzaakt.
4. **Formulier en lijst verbinden — AC-1 t/m AC-6.** Voeg per concept een gelabelde bestandskeuze en expliciete toevoegactie toe; lees `input.files[0]`, niet uitsluitend `FormData`. Toon fouten bij het juiste veld met bestaande `aria-live`/`aria-invalid`-conventies. Wacht op validatie en commit, voorkom dubbele submits en behoud invoer bij fouten. Toon per declaratie de opgeslagen bestandsnaam en een download/open-actie voor concept én ingediend; maak en revoke tijdelijke object-URL's. Zet bestandsnamen als tekst, niet als HTML. Behoud bestaande status-, totaal-, reset-, indien- en verwijderacties.
5. **Gerichte tests uitvoeren — AC-1 t/m AC-6.** Breid unit-, opslag- en browsertests uit volgens de matrix hieronder. Gebruik echte IndexedDB en echte browserbestanden voor de end-to-end-controle; test tevens bestaande localStorage-data, herladen, twee declaraties, statusovergang, verwijderen en opslagfouten. Voer de bestaande regressies mee uit.
6. **Documentatie en afronding — AC-1 t/m AC-6.** Werk de onjuiste README-uitspraak en opslag-/start-/testinstructies bij, inclusief lokale opslag, quota, migratie en herstelbeperking. Controleer alle matrixresultaten, open beslissingen en regressies voordat het werk als gereed wordt aangemerkt.

## Te wijzigen bestaande bestanden bij uitvoering

- `mijn-declaratie/public/js/config.js`: centrale instellingen waar nodig; behoud de 5-MiB-regel.
- `mijn-declaratie/public/js/validatie.js`: hergebruik metadataregels en voeg toetsbare inhoudscontrole toe.
- `mijn-declaratie/public/js/declaraties.js`: IndexedDB, migratie, transacties en bestandsrelatie.
- `mijn-declaratie/public/js/app.js`: asynchrone orkestratie, foutafhandeling en acties.
- `mijn-declaratie/public/js/ui.js`, `public/index.html`, `public/css/styles.css`: selectie, meldingen, weergave en bediening.
- `mijn-declaratie/tests/bijlagen.test.js`, `tests/declaraties.test.js`, zo nodig `tests/validatie.test.js`: unit-, integratie- en browsertests in bestaande testbestanden.
- `mijn-declaratie/README.md`: actuele werking en testinstructies. `package.json` alleen indien een expliciet browserscript nodig blijkt; Playwright staat al als dependency vermeld.

Geen serverupload of wijziging van `server.js` voorzien. Dit plan zelf wijzigt uitsluitend `state/plan.md`.

## Tests per acceptatiecriterium

Gebruik vaste byteaantallen en representatieve bestanden met passende signatuur; maak fixtures programmatisch in de bestaande tests. Controleer bij succesvolle browsergevallen de teruggelezen bytes, grootte en naam én de declaratie-ID na herladen, niet alleen de validatoruitkomst. Controleer bij weigering de zichtbare reden, geen nieuwe koppeling en behoud van een eventuele bestaande bijlage.

| Criterium | Focused unit-test | Integratie/browser-test |
|---|---|---|
| AC-1 PDF | PDF, **2.097.152 bytes**, accepteer metadata en signatuur. | Voeg toe aan concept A; herlaad en download: bytes gelijk, alleen bij A. |
| AC-2 PNG | PNG, **5.242.880 bytes**, accepteer inclusief grens; **5.242.881 bytes** weigeren. | Voeg exact 5.242.880 bytes toe; herlaad en vergelijk download. |
| AC-3 JPG | Geldige JPG binnen grens accepteren; test ook `.jpeg` als bestaand ondersteunde extensie. | Voeg JPG toe, dien concept in, herlaad en vind dezelfde inhoud terug. |
| AC-4 EXE | EXE, **1.048.576 bytes**, weigeren met typefout; ook EXE-signatuur met `.pdf` weigeren. | Probeer EXE; toon typefout, geen nieuwe koppeling of succesmelding. |
| AC-5 te groot | PDF, **6.291.456 bytes**, weigeren met limietmelding. | Probeer PDF van 6.291.456 bytes; toon 5-MiB-melding en laat opslag ongewijzigd. |
| AC-6 geen bestand | `null` weigeren met selectiemelding. | Activeer toevoegen zonder selectie; toon melding en voeg niets toe. Maak afzonderlijk zonder bijlage een declaratie om bestaand gedrag te bewaken. |

Aanvullend: test ontbrekend/leeg MIME, afwijkend MIME, verkeerde of ontbrekende signatuur en leesfout volgens de gekozen methode. Test met nep-opslag de migratielogica en bestaande statusregels; gebruik een browser met echte IndexedDB voor commit, reload, migratie van bestaande localStorage-records, herhaalde start zonder duplicatie, isolatie tussen twee declaraties en transactioneel verwijderen. Injecteer deterministisch een transactie-abort/quota-achtige fout via een testbare opslagadapter; controleer melding, behoud van formulier en oude gegevens, geen succes en veilig opnieuw proberen. Test ook mislukte migratie en onleesbare bron zonder dat bestaande data worden overschreven.

Voer vanuit `mijn-declaratie` `npm test` uit voor bestaande en nieuwe Node-tests. Gebruik voor browsergevallen de reeds vermelde Playwright-dependency met geïnstalleerde Chromium en een door de test opgestarte/afgesloten statische server op een vrije poort; maak browsertests expliciet selecteerbaar en documenteer het exacte commando. Als dependency of browserbinary ontbreekt, eerst installeren volgens projectinstructies en anders als blokkade rapporteren; geen geslaagde browserdekking claimen zonder uitvoering.

## Risico's en open vragen

- **Productbeslissing:** mag een declaratie meerdere bijlagen hebben, mag een bijlage bij een ingediende declaratie worden toegevoegd of vervangen, en is bevestiging bij vervangen gewenst? Bovenstaande keuzes zijn voorlopig.
- **Validiteit:** zijn extensie, optioneel MIME en bestandssignatuur voldoende, of is volledige bestandsvalidatie vereist? Signaturen detecteren niet alle beschadigde of misleidende bestanden; aangescherpte controle kan eerder aanvaarde bestanden weigeren.
- **Opslag en quota:** IndexedDB-quota verschilt per browser en beschikbare ruimte; zelfs een bestand binnen 5 MiB kan mislukken. Lokale opslag is niet synchronisatie of gegarandeerde permanente back-up. Is serveropslag of organisatiebreed terugvinden vereist?
- **Migratie/uitrol:** een oudere nog geopende versie kan na migratie opnieuw naar localStorage schrijven; die wijzigingen komen niet automatisch in IndexedDB terecht. Stem tabsluiting/versiebeleid en herstelprocedure af vóór uitrol. Test ook geblokkeerde IndexedDB en private browsing waar ondersteund.
- **Meldingen en grenzen:** exacte formulering is niet voorgeschreven; de voorgestelde meldingen noemen reden en herstelactie. Nul-bytebestanden en verdere inhoudseisen zijn niet afzonderlijk gespecificeerd.
- **Bronlacune:** `state/acceptance-tests.md` ontbreekt; vraag zo nodig de oorspronkelijke tests op en controleer eventuele afwijkingen voordat uitvoering wordt afgerond.
