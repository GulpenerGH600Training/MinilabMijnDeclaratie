# User Story 4: Bijlagen toevoegen aan declaratie

Bron: Azure DevOps User Story 4, aangevuld met de acceptatietests die voor deze uitwerking zijn aangeleverd.

## Samenvatting

Een medewerker kan een PDF-, JPG- of PNG-bonnetje aan een declaratie toevoegen, zolang het bestand maximaal 5 MiB groot is; ontbrekende, te grote of niet-ondersteunde bestanden worden geweigerd.

## Functionele requirements

- **FR-1:** Een medewerker kan een bonnetje aan een declaratie toevoegen.
- **FR-2:** PDF-, JPG- en PNG-bestanden worden ondersteund.
- **FR-3:** De maximale bestandsgrootte is 5 MiB (5 × 1024 × 1024 = 5.242.880 bytes), inclusief de grenswaarde.
- **FR-4:** Niet-ondersteunde of ongeldige bestanden, waaronder een EXE-bestand, worden geweigerd.
- **FR-5:** Een upload zonder geselecteerd bestand wordt geweigerd.
- **FR-6:** Bij een geweigerde upload ontvangt de gebruiker een duidelijke foutmelding.

## Niet-functionele requirements

De story en aangeleverde tests onderbouwen geen afzonderlijke eisen voor beveiliging, prestaties of toegankelijkheid. De limiet is als functionele eis vastgelegd in FR-3.

## Acceptatiecriteria

### AC-1: PDF van 2 MiB accepteren

**Given** een medewerker een declaratie en een PDF-bestand van 2 × 1024 × 1024 bytes heeft  
**When** de medewerker het bestand toevoegt  
**Then** wordt het bestand geaccepteerd en aan de declaratie toegevoegd.

### AC-2: PNG van precies 5 MiB accepteren

**Given** een medewerker een declaratie en een PNG-bestand van precies 5 × 1024 × 1024 bytes heeft  
**When** de medewerker het bestand toevoegt  
**Then** wordt het bestand geaccepteerd en aan de declaratie toegevoegd.

### AC-3: JPG ondersteunen

**Given** een medewerker een declaratie en een geldig JPG-bestand van maximaal 5 MiB heeft  
**When** de medewerker het bestand toevoegt  
**Then** wordt het bestand geaccepteerd en aan de declaratie toegevoegd.

### AC-4: EXE-bestand weigeren

**Given** een medewerker een EXE-bestand van 1 MiB heeft  
**When** de medewerker het bestand aan een declaratie probeert toe te voegen  
**Then** wordt het bestand geweigerd en ontvangt de medewerker een duidelijke foutmelding.

### AC-5: PDF groter dan 5 MiB weigeren

**Given** een medewerker een PDF-bestand van 6 MiB heeft  
**When** de medewerker het bestand aan een declaratie probeert toe te voegen  
**Then** wordt het bestand geweigerd en ontvangt de medewerker een duidelijke foutmelding.

### AC-6: Upload zonder bestand weigeren

**Given** een medewerker een declaratie wil indienen zonder een bestand te selecteren  
**When** de medewerker de bijlage probeert toe te voegen  
**Then** wordt er geen bestand toegevoegd en ontvangt de medewerker een duidelijke foutmelding.

## Traceerbaarheid

| Oorspronkelijk criterium of aangeleverde testcase | Dekkende requirements | Uitgewerkt scenario |
|---|---|---|
| PDF van 2 MB: geaccepteerd | FR-1, FR-2, FR-3 | AC-1 |
| PNG van 5 MB: geaccepteerd | FR-1, FR-2, FR-3 | AC-2 |
| JPG wordt ondersteund (oorspronkelijk work-itemcriterium) | FR-1, FR-2, FR-3 | AC-3 |
| EXE van 1 MB: geweigerd | FR-4, FR-6 | AC-4 |
| PDF van 6 MB: geweigerd | FR-3, FR-6 | AC-5 |
| Geen bestand: geweigerd | FR-5, FR-6 | AC-6 |

## Open vragen

- De tests leggen vast dat een EXE wordt geweigerd, maar niet hoe geldigheid wordt gecontroleerd (extensie, MIME-type, bestandsinhoud of een combinatie).
- De precieze minimale inhoud van een “duidelijke foutmelding” is niet gespecificeerd.
- De story specificeert niet of een declaratie meerdere bonnetjes mag bevatten.
- Andere foutscenario's, zoals een mislukte upload of een beschadigd bestand, zijn niet gespecificeerd.
