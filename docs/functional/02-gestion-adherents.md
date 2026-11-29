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

Le prénom et le nom sont obligatoires. Les autres champs sont facultatifs :

- adresse électronique ;
- téléphone ;
- niveau détenu ;
- qualifications complémentaires ;
- date du dernier CACI.

La fiche peut également contenir une photo facultative. Le MVP accepte les
formats JPEG, PNG, WebP et GIF, avec une limite de 5 Mo côté interface.

Le niveau détenu est choisi parmi les niveaux et aptitudes FFESSM proposés par
le club : Débutant, N1, PE40, N2, PE60, N3, N4-GP et N5-DP. Les compétences
complémentaires proposées sont :

- RIFAP ;
- ANTEOR ;
- Nitrox ;
- Nitrox confirmé ;
- E1 ;
- E2 ;
- MF1 ;
- MF2 ;
- permis BE ;
- permis côtier.

RIFAP et ANTEOR sont exclusifs. Nitrox et Nitrox confirmé sont également
exclusifs. Une seule compétence d'encadrement parmi E1, E2, MF1 et MF2 peut
être sélectionnée.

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
- Une date de CACI est stockée comme information déclarée ; le MVP ne conclut
  pas qu'un adhérent est apte à plonger et ne calcule pas de date d'expiration.
  La date doit toutefois être une date calendaire réelle.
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

L'API ne comporte pas encore de contrôle d'authentification. Cette absence est
temporaire et doit être visible dans la documentation de déploiement.
