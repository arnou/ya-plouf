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

## À préciser dans le MVP

- [ ] Format d'affichage et validation détaillée de l'adresse électronique.

## Après le MVP

- [ ] Permissions fines par rôle (organisateur, DP, formation, trésorerie).
- [ ] Règles de validité du CACI selon le contexte applicable.
- [ ] Sorties, inscriptions et intégration de la feuille de sécurité prototype.
- [ ] Mode hors ligne réservé au DP.
- [ ] Formations, crédits et finances.
- [ ] Courriels et agenda partagé.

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
