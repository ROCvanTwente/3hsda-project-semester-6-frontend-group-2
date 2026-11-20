# Taak 4: UML Ontwerp (Use Case & Class Diagram) & ERD
**Project:** StudyCord  
**Sprint:** 1  
**Auteur:** Fadi (Fadi-branch)  
**Onderwerp:** UML Use Case Diagram, UML Class Diagram en ERD voor StudyCord

---

## 1. Doel & Context
Ter voorbereiding op **Taak 3** (C# modellen, DbContext en Entity Framework Core migratie) en **Taak 2** (Serveraanmaak interface) zijn hier het **UML Use Case Diagram**, het **Entity Relationship Diagram (ERD)** en het **UML Class Diagram** uitgewerkt. Hiermee wordt voldaan aan alle KD-eisen voor softwareontwerp, gebruikersprocessen en datamodellering.

---

## 2. UML Use Case Diagram (Gebruikersgevallendiagram)

Het UML Use Case Diagram toont de interactie tussen de actoren (gebruiker en externe/backend services) en de use cases binnen het systeem **StudyCord**.

![UML Use Case Diagram StudyCord](diagrams/uml-usecase-studycord.png)

### 2.1 Toelichting Actoren & Use Cases:
* **Primaire Actor (Links):**
  * **`Student / Gebruiker`**: De eindgebruiker die inlogt, studieruimtes aanmaakt, berichten stuurt en leert met behulp van StudyCord.
* **Ondersteunende / Secundaire Actoren (Rechts):**
  * **`<<service>> Authenticatie`**: Zorgt voor veilige verificatie van inloggegevens en registratie van accounts.
  * **`<<database>> SQL Server (EF Core) (StudyCordDb)`**: De relationele database waarin accounts, studieruimtes, kanalen en berichten persistent worden opgeslagen.
  * **`<<service>> Study Coach (AI)`**: De ingebouwde AI-assistent die studievragen beantwoordt en helpt bij projectplanning.
* **Belangrijke Relaties (`<<include>>`):**
  * **`Studieruimte (Server) aanmaken`** bevat (`<<include>>`) altijd **`Servernaam valideren`**: de servernaam moet voldoen aan de validatieregels (minimaal 3 tekens).
  * **`Servernaam valideren`** bevat (`<<include>>`) vervolgens **`Kanaal #algemeen aanmaken`**: bij het succesvol aanmaken van een server wordt automatisch het standaard tekstkanaal `#algemeen` gegenereerd.

---

## 3. Entity Relationship Diagram (ERD)

Het ERD toont de tabellen, primaire sleutels (PK), vreemde sleutels (FK), datatypes en kardinaliteiten in de relationele database (SQL Server / MSSQLLocalDB).

```mermaid
erDiagram
    USER ||--o{ SERVER : "owns / creates"
    USER ||--o{ SERVER_MEMBER : "participates in"
    SERVER ||--|{ SERVER_MEMBER : "has members"
    SERVER ||--|{ CHANNEL : "contains"

    USER {
        int Id PK "IDENTITY(1,1)"
        string Username "NVARCHAR(50), UNIQUE"
        string Email "NVARCHAR(256), UNIQUE"
        string PasswordHash "NVARCHAR(MAX)"
        datetime CreatedAt "DATETIME2, DEFAULT GETUTCDATE()"
    }

    SERVER {
        int Id PK "IDENTITY(1,1)"
        string Name "NVARCHAR(100)"
        string Description "NVARCHAR(255), NULL"
        int OwnerId FK "NVARCHAR -> USER.Id"
        datetime CreatedAt "DATETIME2, DEFAULT GETUTCDATE()"
    }

    SERVER_MEMBER {
        int Id PK "IDENTITY(1,1)"
        int ServerId FK "INT -> SERVER.Id"
        int UserId FK "INT -> USER.Id"
        string Role "NVARCHAR(50), e.g. Owner, Admin, Member"
        datetime JoinedAt "DATETIME2, DEFAULT GETUTCDATE()"
    }

    CHANNEL {
        int Id PK "IDENTITY(1,1)"
        string Name "NVARCHAR(100)"
        string Type "NVARCHAR(20), e.g. Text, Voice"
        int ServerId FK "INT -> SERVER.Id"
        datetime CreatedAt "DATETIME2, DEFAULT GETUTCDATE()"
    }
```

---

## 3. UML Class Diagram

Het UML Class Diagram toont de objectgeoriënteerde C# klassen, attributen, datatypes, navigatie-eigenschappen (navigation properties) en methoden ter implementatie in **Entity Framework Core**.

```mermaid
classDiagram
    class User {
        +int Id
        +string Username
        +string Email
        +string PasswordHash
        +DateTime CreatedAt
        +ICollection~Server~ OwnedServers
        +ICollection~ServerMember~ Memberships
    }

    class Server {
        +int Id
        +string Name
        +string? Description
        +int OwnerId
        +DateTime CreatedAt
        +User Owner
        +ICollection~ServerMember~ Members
        +ICollection~Channel~ Channels
    }

    class ServerMember {
        +int Id
        +int ServerId
        +int UserId
        +string Role
        +DateTime JoinedAt
        +Server Server
        +User User
    }

    class Channel {
        +int Id
        +string Name
        +string Type
        +int ServerId
        +DateTime CreatedAt
        +Server Server
    }

    User "1" --> "0..*" Server : owns
    User "1" --> "0..*" ServerMember : has
    Server "1" --> "0..*" ServerMember : has
    Server "1" --> "1..*" Channel : contains
```

---

## 4. Specificatie per Entiteit

### 4.1 Entiteit `User`
Representeert een geregistreerde student of docent in StudyCord.
* `Id` (`int`, PK): Unieke numerieke identificatie (auto-increment).
* `Username` (`string`, max 50): Unieke gebruikersnaam voor weergave in chats en ledenlijsten.
* `Email` (`string`, max 256): Uniek en gevalideerd e-mailadres voor inloggen en accountherstel.
* `PasswordHash` (`string`): Veilig gehashte representatie van het wachtwoord (bijv. via ASP.NET Core PasswordHasher / BCrypt).
* `CreatedAt` (`DateTime`): Registratiedatum en -tijdstip (UTC).

### 4.2 Entiteit `Server`
Representeert een studiegroep, vakgroep of community (Discord-server concept).
* `Id` (`int`, PK): Unieke identificatie van de server.
* `Name` (`string`, min 3, max 100): Naam van de studieruimte/server (ondersteunt validatieregels voor Taak 2).
* `Description` (`string?`, max 255): Optionele toelichting of vakomschrijving.
* `OwnerId` (`int`, FK naar `User.Id`): De gebruiker die de server heeft aangemaakt en beheert.
* `CreatedAt` (`DateTime`): Tijdstip van aanmaken.

### 4.3 Entiteit `ServerMember` (Koppeltabel / Junction)
Ondersteunt de veel-op-veel (N:M) relatie tussen `User` en `Server`, met extra metadata.
* `Id` (`int`, PK): Unieke identificator van het lidmaatschap.
* `ServerId` (`int`, FK naar `Server.Id`): De desbetreffende server.
* `UserId` (`int`, FK naar `User.Id`): De desbetreffende gebruiker.
* `Role` (`string`, bijv. `"Owner"`, `"Admin"`, `"Member"`, `"StudyCoach"`): Rol van de gebruiker binnen deze server.
* `JoinedAt` (`DateTime`): Datum en tijdstip waarop de gebruiker lid is geworden.
* *Unieke constraint:* De combinatie `(ServerId, UserId)` is uniek (een gebruiker kan niet twee keer lid zijn van dezelfde server).

### 4.4 Entiteit `Channel`
Representeert een tekst- of spraakkanaal binnen een specifieke server.
* `Id` (`int`, PK): Unieke identificatie van het kanaal.
* `Name` (`string`, max 100): Naam van het kanaal (bijv. `"algemeen"`, `"wiskunde-vragen"`, `"huiswerkhulp"`).
* `Type` (`string` of `enum`): Type kanaal (`"Text"`, `"Voice"`, `"StudyCoach"`).
* `ServerId` (`int`, FK naar `Server.Id`): De server waartoe dit kanaal behoort (Cascade Delete bij verwijdering van de server).
* `CreatedAt` (`DateTime`): Tijdstip van aanmaken.

---

## 5. Onderlinge Relaties & Integriteitsregels

1. **User (1) ── (0..*) Server (Eigenaarschap):**
   * Een gebruiker kan 0, 1 of meerdere servers bezitten.
   * Elke server heeft exact 1 eigenaar (`OwnerId`).
2. **User (1) ── (0..*) ServerMember (0..*) ── (1) Server (Veel-op-Veel):**
   * Een gebruiker kan lid zijn van meerdere servers.
   * Een server heeft meerdere leden.
   * De maker van de server wordt bij creatie automatisch toegevoegd als eerste `ServerMember` met de rol `"Owner"`.
3. **Server (1) ── (1..*) Channel (Compositie / 1-op-Veel):**
   * Een server heeft minimaal 1 kanaal (bij aanmaken wordt standaard `#algemeen` aangemaakt).
   * Verwijdering van een server verwijdert automatisch alle bijbehorende kanalen (`ON DELETE CASCADE`).

---

## 6. Vertaling naar Entity Framework Core (Vooruitblik Taak 3)
In Taak 3 worden deze entiteiten geconfigureerd in `StudyCordDbContext`:
* `DbSet<User> Users`
* `DbSet<Server> Servers`
* `DbSet<ServerMember> ServerMembers`
* `DbSet<Channel> Channels`
* Fluent API configuratie voor de samengestelde unieke index op `(ServerId, UserId)` en de relaties tussen `Owner` en `Server`.
