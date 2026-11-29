# Modèle de données du MVP

Ce document décrit le modèle minimal du référentiel adhérents. Il ne constitue
pas encore un schéma SQL définitif.

## Adhérent

L'entité `member` contient :

- `id` : identifiant stable généré par l'application ;
- `firstName` et `lastName` : identité obligatoire ;
- `email` et `phone` : coordonnées facultatives ;
- `heldLevel` : niveau détenu, facultatif ;
- `qualifications` : liste de qualifications complémentaires ;
- `lastCaci` : date du dernier CACI, facultative ;
- `photoData` : photo facultative encodée par l'application ;
- `status` : `active` ou `archived` ;
- `createdAt` et `updatedAt` : dates techniques.

Les qualifications en préparation ne sont pas stockées dans `heldLevel`. Elles
relèveront d'un futur modèle de formation.

## Contraintes

- `firstName` et `lastName` ne peuvent pas être vides ;
- les chaînes sont normalisées avant validation et affichage ;
- `lastCaci`, lorsqu'elle est présente, est une date valide ;
- `photoData`, lorsqu'elle est présente, est une image limitée à 5 Mo côté
  interface ;
- l'archivage est réversible ;
- aucune suppression physique n'est nécessaire pour le MVP ;
- les listes et recherches excluent les archivés par défaut.

## Évolutions prévues

Les sorties, inscriptions, utilisateurs, permissions, audit, formations,
feuilles de sécurité et comptes financiers seront ajoutés dans des modèles
séparés. Ils pourront référencer `member.id` sans recopier l'identité comme
source de vérité.
