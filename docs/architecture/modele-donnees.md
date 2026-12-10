# Modèle de données existant

Ce document décrit les tables métier portées par le schéma SQLite partagé avec
D1. Les anciennes migrations PostgreSQL `001` à `015` sont conservées comme
source pour l’import des installations existantes. Le document reflète le schéma présent dans le dépôt, sans présenter les modèles
fonctionnels encore futurs comme s’ils existaient déjà en base.

## Vue d’ensemble

```mermaid
erDiagram
  MEMBER {
    uuid id PK
    text first_name
    text last_name
    text email
    text held_level
    text teaching_level
    text_array qualifications
    date last_caci
    date caci_valid_until
    text status
  }
  COMMISSION {
    uuid id PK
    text name
    text description
  }
  COMMISSION_MEMBER {
    uuid id PK
    uuid commission_id FK
    uuid member_id FK
    text role
    timestamptz joined_at
  }
  APP_USER {
    uuid id PK
    text email
  }
  APP_SESSION {
    text token_digest PK
    uuid user_id FK
    timestamptz expires_at
  }
  OUTING {
    uuid id PK
    uuid director_id FK
    text location
    date starts_on
    integer capacity "NULL means unlimited"
    text status
    text registration_token UK
  }
  OUTING_REGISTRATION_FORM {
    uuid outing_id PK, FK
    jsonb configuration
  }
  OUTING_MEMBER_REGISTRATION {
    uuid id PK
    uuid outing_id FK
    uuid member_id FK
    text status
    jsonb answers
  }
  OUTING_REGISTRATION {
    uuid id PK
    uuid outing_id FK
    uuid member_id FK
    text status
  }
  SAFETY_SHEET {
    uuid outing_id PK, FK
    integer revision
  }
  SAFETY_PARTICIPANT {
    uuid id PK
    uuid outing_id FK
    uuid member_id FK
    uuid registration_id FK
    text origin
    boolean present
    boolean removed
  }
  SAFETY_SNAPSHOT {
    uuid participant_id PK, FK
    integer number PK
    jsonb contents
  }
  SAFETY_MUTATION {
    uuid outing_id PK, FK
    integer revision PK
    uuid actor_id FK
    uuid idempotency_key
    text action
  }
  APP_SETTING {
    text key PK
    text value
    timestamptz updated_at
  }
  MEMBER ||--o{ COMMISSION_MEMBER : participe
  COMMISSION ||--o{ COMMISSION_MEMBER : regroupe
  APP_USER ||--o{ APP_SESSION : ouvre
  APP_USER ||--o{ OUTING : dirige_techniquement
  OUTING ||--o| OUTING_REGISTRATION_FORM : configure
  OUTING ||--o{ OUTING_MEMBER_REGISTRATION : reçoit
  MEMBER ||--o{ OUTING_MEMBER_REGISTRATION : s_inscrit
  OUTING ||--o{ OUTING_REGISTRATION : alimente_securite
  MEMBER ||--o{ OUTING_REGISTRATION : référence
  OUTING ||--o| SAFETY_SHEET : possède
  SAFETY_SHEET ||--o{ SAFETY_PARTICIPANT : contient
  MEMBER o|--o{ SAFETY_PARTICIPANT : identifie
  OUTING_REGISTRATION o|--o{ SAFETY_PARTICIPANT : source_inscription
  SAFETY_PARTICIPANT ||--o{ SAFETY_SNAPSHOT : historise
  SAFETY_SHEET ||--o{ SAFETY_MUTATION : audite
  APP_USER ||--o{ SAFETY_MUTATION : auteur
```

`APP_SETTING` est une table de clés/valeurs sans relation avec ces entités.
Le diagramme montre les relations réellement déclarées ; les particularités
de la gestion des inscriptions sont précisées plus bas.

## Adhérents et commissions

### `member`

Référentiel des adhérents.

| Colonne | Type / règle | Rôle |
| --- | --- | --- |
| `id` | UUID, clé primaire | Identifiant stable |
| `first_name`, `last_name` | texte non nul | Prénom et nom |
| `email`, `phone` | texte nullable | Coordonnées ; aucunicité de l’e-mail non imposée ici |
| `held_level` | texte nullable en base | Niveau de plongée détenu, rendu obligatoire par l’application |
| `teaching_level` | texte nullable | Niveau d’enseignement (E1, E2, MF1, MF2) |
| `qualifications` | tableau de texte, défaut vide | Compétences complémentaires |
| `last_caci` | date nullable en base | Date du dernier CACI, rendue obligatoire à la saisie |
| `caci_valid_until` | date nullable | Date de fin de validité renseignée/calculée par l’application |
| `caci_observations` | texte nullable | Observations relatives au CACI |
| `caci_attachment_data` | texte nullable | Pièce jointe encodée en data URL |
| `caci_attachment_name` | texte nullable | Nom d’origine de la pièce jointe |
| `caci_validated_at` | horodatage nullable | Date de validation par un DP |
| `caci_validated_by` | texte nullable | Nom de l’adhérent connecté ayant validé |
| `photo_data` | texte nullable | Photo encodée en data URL |
| `status` | texte, `active` ou `archived` | Archivage réversible |
| `created_at`, `updated_at` | horodatages | Dates techniques |

Les niveaux, compétences, règles d’exclusivité, formats de photo et de pièce
jointe sont principalement validés dans le domaine et les contrats HTTP ; ils
ne sont pas tous protégés par des contraintes SQL.

### `commission` et `commission_member`

`commission` contient un identifiant UUID, un nom, une description et les dates
de création et de mise à jour. `commission_member` associe un adhérent à une
commission, avec un rôle et une date d’adhésion. La paire
`(commission_id, member_id)` est unique. Supprimer une commission supprime ses
associations (`ON DELETE CASCADE`), mais ne supprime pas les adhérents.

## Comptes de connexion

### Comptes Better Auth et rattachements

`app_user` décrit le compte applicatif et son rôle global (`admin` ou
`member`). Better Auth stocke les identités externes, sessions et jetons
temporaires dans `auth_account`, `auth_session` et `auth_verification`.
`member_account` relie explicitement un compte à une ou plusieurs fiches. Le
rattachement n'est jamais déduit de l'adresse e-mail seule.

`member_invitation` conserve uniquement le condensat du jeton, la fiche
ciblée, l'adresse e-mail attendue, les dates de validité et les informations
d'usage. La validité est de 24 heures et le rattachement exige un compte dont
l'adresse est vérifiée. Les profils d'une même famille peuvent partager un
compte en utilisant une invitation distincte pour chaque fiche.

## Sorties et inscriptions

### `outing`

Contient le lieu, la description, l’organisateur, le DP affiché, les dates et
heures, l’état, la capacité et le jeton du lien d’inscription. `director_id`
référence un `app_user` et sert à l’autorisation technique de la feuille de
sécurité ; `diving_director` est le nom libre affiché aux adhérents. Une
capacité SQL `NULL` signifie inscriptions illimitées.

### `outing_registration_form`

Configuration JSONB des blocs et options du formulaire, avec une ligne au plus
par sortie. En l’absence de ligne, l’application fournit ses options par
défaut. `enabled`, la liste des blocs et leurs options sont contenus dans le
JSONB plutôt que dans des tables dédiées.

### `outing_member_registration`

Inscription du formulaire applicatif : sortie, adhérent, statut
(`confirmed`, `waitlisted`, `cancelled`), réponses JSONB et dates techniques.
La paire `(outing_id, member_id)` est unique.

### `outing_registration`

Inscription référencée par la feuille de sécurité. Cette table coexiste avec
`outing_member_registration`. Le parcours actuel écrit dans les deux tables
pour maintenir le lien avec la feuille de sécurité. C’est une duplication à
connaître : toute évolution de statut doit préserver leur cohérence.

## Feuille de sécurité

- `safety_sheet` : une feuille par sortie, identifiée par `outing_id`, avec
  un numéro de révision.
- `safety_participant` : participant opérationnel, adhérent ou invité, avec
  inscription source éventuelle, origine, présence et indicateur de retrait.
- `safety_snapshot` : versions JSONB successives du profil observé, indexées
  par participant et numéro de snapshot.
- `safety_mutation` : journal des commandes, avec auteur, révision, action,
  participants touchés, clé d’idempotence et empreinte de commande.

La fiche est créée explicitement par le DP. Les snapshots conservent les
informations utilisées à la préparation ; ils ne remplacent pas le référentiel
adhérent.

## Paramètres

`app_setting` est un stockage générique par clé : `key` est la clé primaire,
`value` est du texte nullable, `updated_at` indique la dernière modification.
L’application y stocke actuellement l’icône encodée et les deux adresses
e-mail de configuration. Ces valeurs ne sont pas encore reliées à un service
d’envoi effectif.

## Données non modélisées en tables dédiées

Les compétences et niveaux sont des chaînes dans `member`, sans table de
référence. Les réponses d’inscription et la configuration du formulaire sont
des documents JSONB. Les photos, pièces jointes CACI et icône sont stockées
comme chaînes encodées. Les formations, plongées détaillées, palanquées,
comptes financiers, journal générique d’audit, rôles et permissions ne sont
pas encore représentés par des tables dans les migrations actuelles.
