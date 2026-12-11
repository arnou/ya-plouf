# Gestion des adhérents

## Objectif

Fournir un référentiel simple et fiable des personnes adhérentes au club. Les
autres fonctionnalités de l'application pourront réutiliser ces fiches sans
dupliquer les informations.

## Parcours du MVP

### Consulter la liste

La liste affiche les adhérents actifs par défaut. Elle permet :

- de rechercher par nom, prénom ou adresse électronique ;
- d'inclure les adhérents archivés ;
- d'ouvrir une fiche complète ;
- de créer un nouvel adhérent.

La recherche est insensible à la casse et ignore les espaces superflus.

### Créer et modifier une fiche

Le prénom, le nom et le niveau de plongée sont obligatoires. Les autres champs
sont facultatifs :

- adresse électronique ;
- téléphone ;
- niveau de plongée détenu, obligatoire ;
- niveau d'enseignement, parmi Initiateur, MF1 et MF2 ;
- qualifications complémentaires ;
- date du dernier CACI, obligatoire ;
- date de fin de validité du CACI, calculée par défaut à un an moins un jour ;
- observations CACI facultatives.

Une pièce jointe CACI facultative peut être ajoutée au format PDF, JPEG, PNG,
WebP ou GIF, dans la limite de 5 Mo, afin de permettre une validation
ultérieure par un DP.

La fiche peut également contenir une photo facultative. Le MVP accepte les
formats JPEG, PNG, WebP et GIF, avec une limite de 5 Mo côté interface.

Le niveau détenu est obligatoire et choisi parmi les niveaux et aptitudes FFESSM proposés par
le club : Débutant, N1, PE40, PA20, N2, PE60, PA40, N3, N4-GP et N5-DP. Les compétences
complémentaires proposées sont :

- RIFAP ;
- ANTEOR ;
- Nitrox ;
- Nitrox confirmé ;
- permis BE ;
- permis côtier.
- permis hauturier ;

RIFAP et ANTEOR sont exclusifs. Nitrox et Nitrox confirmé sont également
exclusifs. Un seul niveau d'enseignement parmi Initiateur, MF1 et MF2 peut être
sélectionné. Pour un Initiateur, l'application calcule automatiquement E1
avec un niveau de plongée N2 ou N3, et E2 avec N4-GP ou N5-DP. En dehors de
ces niveaux, aucune prérogative E1/E2 n'est affichée.

La date du CACI est obligatoire. La date de fin de validité est préremplie par
défaut mais peut être corrigée. Les observations sont facultatives.

La liste des adhérents peut être triée par date de fin de validité du CACI.
Les CACI expirés sont affichés en rouge et ceux qui expirent dans les 30 jours
en orange. Un DP peut valider explicitement un CACI ; la validation est
horodatée et affichée dans la fiche.

La fiche peut être modifiée sans changer son identifiant. Une modification ne
doit pas créer un doublon.

### Archiver et réactiver

Archiver masque l'adhérent de la liste active, sans supprimer sa fiche ni son
identifiant. Une fiche archivée peut être réactivée.

La suppression définitive n'est pas proposée dans le MVP. La politique de
conservation et d'effacement des données sera définie avec l'authentification
et la conformité.

## Règles métier

- Le niveau enregistré est le niveau détenu, jamais un niveau simplement
  préparé.
- Une qualification complémentaire ne remplace pas le niveau détenu.
- La date de CACI est stockée comme information déclarée ; une fin de validité
  est proposée par défaut à un an moins un jour et reste corrigeable. Le MVP ne
  conclut pas qu'un adhérent est apte à plonger. Les dates doivent être des
  dates calendaires réelles.
- Le niveau détenu doit appartenir à la liste proposée par l'application.
- La photo est facultative et ne doit pas être utilisée pour déduire l'identité
  sans vérification humaine.
- Les données personnelles réelles ne doivent pas être ajoutées aux fixtures,
  exemples ou commits.

## API minimale indicative

- `GET /api/members` — liste et recherche ;
- `POST /api/members` — création ;
- `GET /api/members/:id` — consultation ;
- `PATCH /api/members/:id` — modification ;
- `POST /api/members/:id/archive` — archivage ;
- `POST /api/members/:id/restore` — réactivation.

L'API utilise Better Auth et des cookies de session HttpOnly. Un compte doit
être rattaché explicitement à une fiche adhérent avant d'accéder aux données.
Le lien se fait par invitation temporaire à usage unique et l'adresse du
compte doit être vérifiée. Plusieurs fiches d'une même famille peuvent être
rattachées au même compte.

La première attribution administrateur exige une session avec adresse
vérifiée et un jeton d'initialisation configuré par l'exploitant. Les
modifications du référentiel sont réservées au rôle administrateur.
