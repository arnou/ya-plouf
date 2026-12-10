# Feuille de route

## Étape 1 — MVP : référentiel adhérents

- [x] Modèle de données des adhérents.
- [x] API de lecture, création et modification.
- [x] Archivage et réactivation.
- [x] Interface de liste, recherche et fiche.
- [x] Tests du domaine, de l'API et du parcours principal.
- [x] Données de démonstration exclusivement fictives.
- [x] Commissions et rattachement des adhérents avec rôle facultatif.

L'authentification Better Auth utilise Google OAuth lorsqu'il est configuré.
Le lien magique e-mail et son adaptateur de livraison restent à brancher.

## Étape 2 — Accès et qualité du référentiel

- [x] Comptes Better Auth, sessions et rattachement explicite par invitation.
- [x] Rôles administrateur/adhérent avec protection des écritures de gestion.
- [ ] Permissions fines par rôle métier.
- [ ] Journal des modifications sensibles.
- [ ] Politique de conservation et d'effacement.
- [ ] Validation métier détaillée des qualifications et du CACI.

## Étape 3 — Sorties et inscriptions

- [x] Création, consultation, modification et suppression protégée des sorties.
- [ ] Inscriptions et listes d'attente.
- [ ] Notifications et agenda partagé.
- [ ] Réutilisation du référentiel adhérents.

Un prototype technique de feuille de sécurité existe déjà, mais il sera
rebranché sur cette étape après la création de l'API et de l'interface des
sorties.

## Étape 4 — Sécurité, hors ligne et finances

- [ ] Feuille de sécurité et palanquées.
- [ ] Mode hors ligne réservé au DP.
- [ ] Formations, crédits et comptes financiers.
