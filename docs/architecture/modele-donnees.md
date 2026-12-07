# Modèle de données du MVP

Ce document décrit le modèle actuellement utilisé par le référentiel
adhérents et les commissions. Les modèles de sorties et d'inscriptions sont
encore des fondations techniques du prototype de feuille de sécurité.

## Adhérent

L'entité `member` contient :

- `id` : identifiant stable généré par l'application ;
- `firstName` et `lastName` : identité obligatoire ;
- `email` et `phone` : coordonnées facultatives ;
- `heldLevel` : niveau de plongée détenu, obligatoire lors de la saisie ;
- `teachingLevel` : niveau d'enseignement E1, E2, MF1 ou MF2, facultatif ;
- `qualifications` : liste de qualifications complémentaires ;
- `lastCaci` : date du dernier CACI, obligatoire lors de la saisie ;
- `caciValidUntil` : date de fin de validité, préremplie par défaut à un an
  moins un jour après le CACI ;
- `caciObservations` : observations facultatives ;
- `caciAttachmentData` et `caciAttachmentName` : pièce jointe CACI facultative
  et son nom d'origine ;
- `caciValidatedAt` et `caciValidatedBy` : validation explicite par un DP et
  son horodatage ; l'identité détaillée sera reliée à l'authentification future ;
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

Les sorties et inscriptions doivent être ajoutées comme modèles métier
complets, en réutilisant `member.id` sans recopier l'identité comme source de
vérité. Les utilisateurs, permissions, audit, formations et comptes financiers
resteront des modèles séparés.

Le schéma contient déjà des tables techniques pour `outing`,
`outing_registration`, `safety_sheet`, `safety_participant` et les snapshots.
Elles servent au prototype de feuille de sécurité et ne constituent pas
encore l'API de gestion des sorties.
