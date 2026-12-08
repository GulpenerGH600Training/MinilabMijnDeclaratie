# Plan: bijlagen toevoegen aan declaratie

## Doel en scope

Implementeer de requirements uit [requirements.md](./requirements.md): medewerkers kunnen een bonnetje aan een declaratie toevoegen; PDF, JPG en PNG worden ondersteund; bestanden groter dan 5 MiB en ongeldige bestanden worden geweigerd; bij een weigering krijgt de gebruiker een duidelijke foutmelding.

## Uitvoeringsstappen

1. **Project en bestaande patronen lokaliseren.** Bepaal bij de start van implementatie waar de applicatiecode staat en hoe declaraties, uploads, bestandsopslag en foutmeldingen daarin zijn ingericht. De huidige workspace bevat geen applicatiebroncode of projectbestand.
2. **Upload aan declaratie koppelen.** Volg de bestaande domein- en opslagpatronen; behoud de relatie tussen het bonnetje en de juiste declaratie.
3. **Bestanden valideren.** Accepteer PDF, JPG en PNG tot en met 5 MiB (5.242.880 bytes); weiger grotere bestanden, niet-ondersteunde bestanden en uploads zonder bestand.
4. **Gebruikersfeedback afhandelen.** Toon bij iedere geweigerde upload een duidelijke foutmelding en voorkom dat een geweigerd bestand aan de declaratie wordt gekoppeld.
5. **Gericht testen.** Verifieer de cases uit [requirements.md](./requirements.md): PDF van 2 MiB, PNG van precies 5 MiB, EXE van 1 MiB, PDF van 6 MiB en geen bestand. Verifieer ook JPG-ondersteuning en foutmeldingen bij weigering.
6. **Controleren en documenteren.** Voer de relevante projecttests en controles uit en werk direct gerelateerde documentatie bij.

## Randvoorwaarden en open beslissingen

- De huidige workspace bevat alleen `.github`, `.vscode` en `state`; de applicatiecode en het doelproject zijn hier niet aanwezig. Voor uitvoering moet de juiste codebase beschikbaar zijn.
- De aangeleverde tests leggen vast dat 5 MiB inclusief grens is toegestaan en definiëren 1 MB als 1024 × 1024 bytes.
- De tests leggen vast dat een EXE wordt geweigerd, maar niet hoe bestandsgeldigheid wordt vastgesteld (extensie, inhoud, MIME-type of combinatie).
- Meerdere bonnetjes per declaratie en de minimale toetsbare inhoud van de foutmelding zijn niet gespecificeerd.
- Voeg geen aanvullende beveiligings-, prestatie- of toegankelijkheidseisen toe zonder onderbouwing. Beoordeel de bestaande architectuur hierop bij implementatie en leg noodzakelijke keuzes vast.

## Afrondingscriteria

- De scenario's AC-1 t/m AC-6 uit de requirements zijn geïmplementeerd en getest.
- Geweigerde bestanden worden niet gekoppeld en de gebruiker ziet daarbij een duidelijke foutmelding.
- De binaire grootte-eenheid en inclusieve grens zijn expliciet: maximaal 5.242.880 bytes.
- De validatiemethode is expliciet gemaakt zodra de codebase/productbeslissingen dit toelaten.
