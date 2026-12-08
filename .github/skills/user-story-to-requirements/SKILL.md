---
name: user-story-to-requirements
description: Vertaalt een Azure DevOps User Story naar technische requirements en testbare acceptatiecriteria. Gebruik dit wanneer een gebruiker vraagt een user story of work item te analyseren, uit te werken of om te zetten naar requirements.
---

# User Story naar requirements

1. Vraag om het work-item-ID als dit niet bekend is. Haal het work item op met de Azure DevOps MCP-tool `wit_work_item`, met `action: get` en het ID. Gebruik de titel, beschrijving en het veld Acceptance Criteria als bron. Als ophalen mislukt, meld de fout en vraag de gebruiker om de benodigde informatie; verzin geen inhoud.
2. Lever de uitkomst in deze vaste opbouw:
   - **Samenvatting**: één zin, in gewone taal.
   - **Functionele requirements**: genummerd FR-1, FR-2, ...
   - **Niet-functionele requirements**: genummerd NFR-1, NFR-2, ...; beoordeel beveiliging, prestaties en toegankelijkheid, maar neem alleen onderbouwde eisen op.
   - **Acceptatiecriteria**: één scenario per criterium, in Given / When / Then, inclusief onderbouwde foutscenario's.
   - **Traceerbaarheid**: een tabel met elk oorspronkelijk acceptatiecriterium en de FR/NFR die het dekt.
   - **Open vragen**: alles wat de story niet beslist, inclusief aannames en ontbrekende informatie.
3. Verzin geen eisen die niet uit de story volgen. Benoem ontbrekende velden en vermeld expliciet wanneer een onderdeel geen onderbouwde inhoud heeft. Markeer oorspronkelijke criteria zonder bijbehorende FR/NFR als niet gedekt. Plaats mogelijke foutscenario's of niet-functionele eisen die niet uit de story volgen bij Open vragen, niet als vaststaande eisen.
4. Schrijf in het Nederlands, tenzij de story in het Engels is.
