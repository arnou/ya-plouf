# Du ticket à la recette

Le contributeur suit chaque demande jusqu’à sa vérification ou son report explicite.
Le mainteneur examine la PR et décide de sa fusion. Les étapes ci-dessous
s’appliquent aussi aux petites corrections, avec une seule ligne de suivi si elle suffit.

## 1. Qualifier la demande

Partir du modèle [évolution](../.github/ISSUE_TEMPLATE/evolution.md) ou
[anomalie](../.github/ISSUE_TEMPLATE/anomalie.md). Lire le ticket, les commentaires,
les tickets liés et le code. Comparer le comportement observé au résultat attendu.
Conserver les identifiants des critères existants. Attribuer un identifiant local
aux exigences nouvelles, y compris celles apparues en commentaire.

## 2. Arbitrer au moment utile

Consulter le [registre](DECISIONS_OUVERTES.md) avant de poser une question.
Pour chaque choix ouvert, présenter les options, une recommandation motivée et
les conséquences pour les utilisateurs. Indiquer qui peut décider et avant quelle étape.

| Question | Quand la traiter ? |
| --- | --- |
| Règle métier, rôle autorisé, conservation des données | Avant de coder le comportement concerné |
| Interaction ou message ambigu | Pendant la conception de l’écran, avant sa validation |
| Choix technique interne réversible | Pendant le développement, avec justification dans la PR |
| Amélioration hors périmètre | Avant la revue, convenir du report et de sa reprise |

Continuer les tâches indépendantes. Une proposition reste ouverte jusqu’à une
réponse explicite. Pour un choix durable, copier le [modèle](decisions/MODELE.md)
dans `docs/decisions/ARB-NNN-sujet.md`. Reporter la décision dans le registre,
la spécification et les critères concernés. Conserver le lien vers la réponse.
Si une modification du ticket attend une autorisation, consigner le changement dans la PR.

## 3. Vérifier que le travail peut commencer (Definition of Ready)

- [ ] Objectif, périmètre, profils et droits identifiés.
- [ ] Critères observables, limites et refus attendus décrits.
- [ ] Dépendances et impacts sur les données existantes évalués.
- [ ] Arbitrages bloquants résolus pour le périmètre retenu et documentation cohérente.

## 4. Développer et suivre les critères

Suivre [AGENTS.md](../AGENTS.md) pour la branche dédiée et les commits.
Relier chaque critère à la modification, au test et à la recette dans la PR.
Exemple fictif pour un compte adhérent classique, avec deux fiches de test.

| Critère | Modification prévue | Vérification automatisée | Recette et état |
| --- | --- | --- | --- |
| C1 · Organisateur imposé | Formulaire et contrôle serveur | Refus d’une autre identité | Créer une sortie et vérifier le nom en lecture seule. À tester. |

## 5. Vérifier avant la revue

Relire les derniers commentaires et comparer le périmètre au diff. Pour le code,
exécuter les contrôles pertinents du projet (`npm run lint`, `npm run check`,
`npm test`, `npm run build`). Tester les droits côté serveur, les erreurs, les
migrations et les écrans sur mobile et ordinateur selon le changement.
Pour une PR documentaire, vérifier les liens, le rendu des tableaux et la cohérence
des références. Indiquer les contrôles omis et leur raison.

## 6. Faire la recette et clôturer (Definition of Done)

Utiliser le [modèle de PR](../.github/PULL_REQUEST_TEMPLATE.md). Donner les
prérequis, les actions et les résultats attendus avec des données fictives.
La personne qui réalise la recette indique le résultat observé et signale tout écart.

- [ ] Chaque critère retenu est satisfait et associé à une preuve.
- [ ] Chaque commentaire et arbitrage a une réponse ou un suivi explicite.
- [ ] Tests, documentation et recette sont à jour. Les limites sont visibles.
- [ ] La PR est relue, validée et fusionnée par une personne habilitée.

Un critère non satisfait maintient le ticket ouvert sauf révision explicite du
périmètre. Un report précise le motif, le responsable et le lien de reprise.
Employer `Refs #123` pour une contribution partielle et `Closes #123` uniquement
si la fusion résout entièrement le ticket. Après fusion, vérifier les liens et
les éléments encore ouverts du ticket parent. Ces listes sont des aides de revue
manuelle. Elles ne configurent aucune automatisation GitHub.
