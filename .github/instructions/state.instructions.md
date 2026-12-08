---
description: Afspraken voor procesvoortgang (state) bij het uitwerken van User Stories
applyTo: "**"
---

# Execution state

Houd de voortgang van elk issue bij in `state/execution.json`.

## Regels
- Bestaat `state/execution.json` niet, maak het dan aan met het schema hieronder.
  Vul `issueId` met het ID van de User Story uit Azure DevOps.
- Lees bij de start van elke sessie eerst `state/execution.json`
  en de bestanden in `artifacts`.
- Werk na elke afgeronde fase de state bij: zet de fase in `completed`,
  haal hem uit `pending`, zet `phase` op de eerste fase in `pending`
  en voeg nieuwe bestanden toe aan `artifacts`.
- Plaats direct na iedere wijziging van `state/execution.json` een comment
  op de User Story in Azure DevOps, met `issueId` als work-item-ID. Beschrijf
  daarin de gewijzigde state, bijvoorbeeld de faseovergang, retry of nieuwe
  artifacts. Dit geldt ook voor het aanmaken van het bestand.
- Als het plaatsen van de comment mislukt, meld dit expliciet en probeer de
  comment opnieuw te plaatsen; beschouw de state-update niet als volledig
  afgerond zolang de comment ontbreekt. Draai de state-update niet stilzwijgend
  terug.
- Mislukt een fase, verhoog dan `retryCount`; reset deze teller niet.
- Stop na 3 mislukte pogingen, meld de oorzaak en vraag de gebruiker expliciet
  om akkoord voor precies één extra poging voor het betreffende issue en de
  huidige fase. Zonder expliciet akkoord, bij weigering of bij afbreken blijft
  het proces gestopt.
- Leg het akkoord vóór de extra poging vast als comment op de User Story. Lukt
  dat niet, meld dit en probeer de comment opnieuw; start de poging niet zolang
  de comment ontbreekt.
- Leg de uitkomst van de extra poging vast in de comment bij de bijbehorende
  statewijziging. Mislukt die poging, verhoog dan `retryCount`, stop opnieuw en
  vraag voor iedere volgende poging opnieuw expliciet akkoord.
- Voeg geen velden toe en verwijder geen velden.
- Sla resultaten van een fase op in `state/`, bijvoorbeeld
  `state/requirements.md` of `state/plan.md`.

## Schema
```json
{
  "issueId": 0,
  "source": "azure-devops",
  "phase": "research",
  "completed": [],
  "pending": ["research", "planning", "implementation", "testing", "review"],
  "artifacts": [],
  "retryCount": 0
}
```
