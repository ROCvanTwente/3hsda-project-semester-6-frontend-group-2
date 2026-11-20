# Taak 1: Testprotocol & Testdocumentatie
**Project:** StudyCord  
**Sprint:** 1  
**Auteur/Tester:** Fadi (Fadi-branch)  
**Onderdeel:** Serveraanmaak Interface & ASP.NET Model Validation Tags  
**Datum:** 19 november 2026  

---

## 1. Samenvatting Testuitvoering
In het kader van het Kwalificatiedossier (KD) werkproces *De applicatie testen* is het testprotocol doorlopen voor de serveraanmaakfunctionaliteit. Hierbij is conform de richtlijn minimaal één positieve test (happy flow) en één negatieve test (fouttest op ongeldige invoer) uitgevoerd en vastgelegd met visueel bewijsmateriaal.

---

## 2. Testrapport (Volgens School Testsjabloon)

### Testgeval 1: Negatieve test (Ongeldige servernaam)

| Onderdeel | Waarde |
| :--- | :--- |
| **Functionaliteit** | Server aanmaken - Validatie servernaam |
| **Test ID** | `TEST-SRV-01-NEG` |
| **Actie** | De gebruiker opent het formulier *"Maak je server aan"*, vult een te korte servernaam in (`"A"`) en klikt op de knop *"Server Aanmaken"*. |
| **Scenario** | Negatief scenario: testen of ASP.NET Model Validation tags ongeldige invoer (minder dan 3 tekens) blokkeren en een duidelijke foutmelding tonen. |
| **Verwacht resultaat** | Het formulier wordt niet verstuurd. Het invoerveld krijgt een rode rand en de ASP.NET validatietag toont direct in rode tekst: *"De servernaam moet tussen de 3 en 100 tekens zijn."* |
| **Werkelijk resultaat** | **Geslaagd (Passed)**. Het veld kleurt rood en de validatiefoutmelding *"De servernaam moet tussen de 3 en 100 tekens zijn."* wordt direct onder het veld weergegeven. |
| **Aanpassingen** | Geen aanpassingen nodig, validatie werkt volgens de specificaties. |
| **Uitvoering** | **Uren:** 0.5 &nbsp;|&nbsp; **Prioriteit:** Hoog &nbsp;|&nbsp; **Door:** Fadi |

#### Bewijslast Test 1 (Screenshot):
![Negatieve test - Ongeldige servernaam](screenshots/test_1_ongeldige_servernaam.png)

---

### Testgeval 2: Positieve test (Geldige serveraanmaak)

| Onderdeel | Waarde |
| :--- | :--- |
| **Functionaliteit** | Server aanmaken - Succesvolle aanmaak & persistente opslag |
| **Test ID** | `TEST-SRV-02-POS` |
| **Actie** | De gebruiker vult een geldige servernaam in (`"Examentraining Nederlands"`) met omschrijving (`"Voorbereiding op het centraal examen en tekstbegrip"`) en klikt op *"Server Aanmaken"*. |
| **Scenario** | Positief scenario: testen of een geldige server correct wordt gevalideerd, opgeslagen via de ASP.NET Core backend in de SQL database, en de gebruiker wordt doorverwezen naar het dashboard. |
| **Verwacht resultaat** | Het formulier valideert succesvol. De server wordt opgeslagen in `StudyCordDb`, het standaardkanaal `#algemeen` wordt gekoppeld, de gebruiker wordt geredirect naar de hoofdpagina en een groene succesbanner bevestigt de aanmaak. |
| **Werkelijk resultaat** | **Geslaagd (Passed)**. De browser redirect naar het dashboard met `Actieve server: Examentraining Nederlands` en de melding *"Gelukt! Server 'Examentraining Nederlands' is succesvol aangemaakt!"*. |
| **Aanpassingen** | In de backend is de JSON ReferenceHandler ingesteld op `IgnoreCycles` om circulaire EF Core navigatierelaties netjes te serialiseren. |
| **Uitvoering** | **Uren:** 0.5 &nbsp;|&nbsp; **Prioriteit:** Hoog &nbsp;|&nbsp; **Door:** Fadi |

#### Bewijslast Test 2 (Screenshot):
![Positieve test - Geslaagde serveraanmaak](screenshots/test_2_geslaagde_serveraanmaak.png)

---

## 3. Conclusie
Beide tests zijn met succes doorlopen. Hiermee is aangetoond dat:
1. De ASP.NET model validation tags ongeldige data betrouwbaar afvangen en feedback geven aan de gebruiker.
2. Geldige servers succesvol worden verwerkt door de backend API en SQL database (`StudyCordDb`), waarna de UI direct up-to-date wordt getoond.
