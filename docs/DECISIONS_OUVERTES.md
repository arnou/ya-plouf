# Décisions ouvertes

## Décisions prises pour le MVP adhérents

- [x] Liste contrôlée des niveaux et qualifications FFESSM proposées par
  l'application.
- [x] Les compétences RIFAP/ANTEOR et Nitrox/Nitrox confirmé sont exclusives
  par groupe ; un seul niveau d'enseignement parmi Initiateur, MF1 et MF2 peut
  être sélectionné. Les prérogatives E1/E2 d'un Initiateur sont déduites du
  niveau de plongée détenu (N2/N3 → E1, N4-GP/N5-DP → E2).
- [x] Les coordonnées du MVP sont l'adresse électronique et le téléphone.
- [x] Les fiches archivées sont conservées et réactivables ; aucune suppression
  définitive n'est proposée dans le MVP.

## Registre des arbitrages

Conserver chaque identifiant, y compris après décision. Lors de l’analyse
d’un ticket, préciser la question, le critère concerné et qui peut trancher.
Un blocage concerne uniquement le travail qui dépend de la réponse.

| ID | Périmètre | Sujet | État | Bloquant pour | Responsable et suivi |
| --- | --- | --- | --- | --- | --- |
| ARB-001 | MVP | Format d'affichage et validation détaillée de l'adresse électronique. | À qualifier | À évaluer | À préciser |
| ARB-002 | Après le MVP | Permissions fines par rôle (organisateur, DP, formation, trésorerie). | À qualifier | À évaluer | À préciser |
| ARB-003 | Après le MVP | Règles de validité du CACI selon le contexte applicable. | À qualifier | À évaluer | À préciser |
| ARB-004 | Après le MVP | Sorties, inscriptions et intégration de la feuille de sécurité prototype. | À qualifier | À évaluer | À préciser |
| ARB-005 | Après le MVP | Mode hors ligne réservé au DP. | À qualifier | À évaluer | À préciser |
| ARB-006 | Après le MVP | Formations, crédits et finances. | À qualifier | À évaluer | À préciser |
| ARB-007 | Après le MVP | Courriels et agenda partagé. | À qualifier | À évaluer | À préciser |

Pour une question précise, ajouter une ligne avec le prochain numéro libre.
Passer de **À qualifier** à **Ouvert** après analyse. Pour **Tranché**, lier
la [fiche de décision](decisions/MODELE.md) complétée ou la réponse datée.
Pour **Reporté**, indiquer le motif, le responsable et le ticket de reprise
ou une échéance de réexamen. Voir le [processus](PROCESS_DEVELOPPEMENT.md).

## Décisions prises pour repartir simplement

- [x] Le premier objectif est le référentiel des adhérents.
- [x] Better Auth gère les sessions ; Google OAuth est configurable et les
  liens magiques attendent le choix d'un fournisseur d'e-mail.
- [x] Un compte n'accède aux données qu'après rattachement explicite par
  invitation à usage unique, sans déduire le membre depuis l'e-mail seul.
- [x] Les previews PR peuvent utiliser un compte de démonstration public sur
  une base fictive isolée et réinitialisée automatiquement.
- [x] Les fiches archivées sont conservées et réactivables.
- [x] Le niveau détenu est distinct d'un niveau en préparation.
- [x] La date du CACI est obligatoire ; sa fin de validité est préremplie à un
  an moins un jour, sans conclure automatiquement à l'aptitude.
