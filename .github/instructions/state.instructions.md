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
- Mislukt een fase, verhoog dan `retryCount`. Stop na 3 pogingen en meld het.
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
