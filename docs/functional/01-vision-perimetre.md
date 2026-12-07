# Vision et périmètre actuel

## Objectif

Y'a plouf ! commence par un besoin simple : tenir à jour le référentiel des
adhérents d'un club de plongée. Cette base servira ensuite aux sorties, aux
inscriptions et à la préparation des feuilles de sécurité.

Le premier livrable doit rester petit, compréhensible et utilisable seul. Il
couvre aujourd'hui le référentiel des adhérents et les commissions, sans
encore gérer le cycle de vie d'une sortie.

## MVP — gestion des adhérents

L'application permet de :

- afficher la liste des adhérents ;
- rechercher un adhérent par son nom, son prénom ou son adresse électronique ;
- créer une fiche adhérent ;
- modifier une fiche adhérent ;
- archiver un adhérent qui n'est plus actif ;
- réactiver un adhérent archivé ;
- distinguer les adhérents actifs des adhérents archivés.

## Commissions

Le MVP permet également de :

- créer et modifier une commission ;
- consulter ses membres ;
- rattacher un adhérent une seule fois à une commission ;
- lui attribuer le rôle par défaut `Membre` ou un rôle libre propre à la
  commission ;
- retirer un adhérent sans supprimer sa fiche.

Une fiche contient les informations utiles au référentiel :

- prénom et nom ;
- adresse électronique et téléphone, facultatifs ;
- niveau de plongée actuellement détenu, facultatif ;
- qualifications complémentaires, facultatives ;
- date du dernier CACI, obligatoire ;
- date de fin de validité et observations CACI facultatives ;
- statut actif ou archivé.

Le niveau détenu est le niveau déjà obtenu. Un niveau préparé dans le cadre
d'une future formation ne doit pas être enregistré comme niveau détenu.

## Accès provisoire

L'interface demande l'adresse e-mail d'un adhérent actif. Une adresse inconnue
ou une session déconnectée n'autorise aucun accès aux adhérents, commissions ou
sorties. Cette connexion sans mot de passe est uniquement adaptée au
développement ou à une installation locale de confiance.

Lorsque la base ne contient aucun adhérent, un parcours d'initialisation permet
de créer le premier adhérent puis ouvre automatiquement sa session. Ce parcours
est refusé dès qu'une fiche existe.

Les rôles, permissions et une authentification robuste seront traités dans une
étape dédiée, avant toute exposition publique de l'application.

## Prochaine étape : sorties et inscriptions

La prochaine étape consiste à gérer les sorties et leurs inscriptions. Elle
réutilisera les fiches adhérents et devra ensuite alimenter la feuille de
sécurité.

## Hors périmètre actuel

Les fonctionnalités suivantes sont reportées :

- gestion des sorties, inscriptions et listes d'attente ;
- palanquées et mode hors ligne ;
- formations et crédits ;
- tarifs, feuilles de frais et comptes financiers ;
- courriels et agenda partagé ;
- rôles, permissions et authentification robuste.

Une feuille de sécurité technique est déjà disponible sur `/securite`. Elle
reste un prototype dépendant de sorties et d'inscriptions préparées en base ou
par le script de démonstration.

## Glossaire minimal

- **Adhérent** : personne enregistrée dans le référentiel du club.
- **Niveau détenu** : niveau de plongée acquis et actuellement enregistré.
- **Qualification complémentaire** : aptitude ou qualification en plus du niveau
  détenu, par exemple une qualification d'encadrant.
- **CACI** : certificat médical d'absence de contre-indication. Le MVP exige
  sa date, propose une fin de validité par défaut et ne conclut pas à
  l'aptitude à plonger.
