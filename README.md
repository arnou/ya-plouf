# Y'a plouf !

[Dépôt GitHub](https://github.com/arnou/ya-plouf)

Application open source **AGPL-3.0-only** de gestion de clubs de plongée. Le
premier objectif est un référentiel simple pour gérer la liste des adhérents
et leurs commissions.

## Périmètre actuel

Le MVP couvre la création, la consultation, la recherche, la modification,
l'archivage et la réactivation des fiches adhérents, ainsi que la création des
commissions et le rattachement des adhérents avec un rôle facultatif. Une
connexion simple par adresse e-mail protège maintenant ces fonctions ; elle ne
constitue pas encore une authentification adaptée à la production.

Une première gestion des sorties est disponible sur `/sorties` : création,
consultation, modification et suppression protégée. Les inscriptions restent
à construire. Une feuille de sécurité existe comme prototype technique
accessible sur `/securite`, mais elle n'est pas encore reliée à une gestion
complète des sorties. Le mode hors ligne, les formations et les finances
restent à construire.

## Essayer le parcours avec des données fictives

Avec Docker Compose, créer un fichier `.env` local. Générer une valeur différente pour chaque variable avec `openssl rand -hex 32`, puis renseigner `POSTGRES_PASSWORD` et `SAFETY_SIGNING_KEY`. Garder la clé de signature stable entre deux démarrages.

```sh
docker compose up --build -d
docker compose exec app npm run demo
```

Le parcours de démonstration de la feuille de sécurité existant dans le dépôt
est conservé comme prototype technique. Il nécessite des sorties et des
inscriptions préalablement créées et ne représente pas encore le parcours
produit de gestion des sorties.

Utiliser uniquement des données fictives avec ce socle local.

## Développer

Avec Node.js 22.19 ou supérieur et PostgreSQL, définir `DATABASE_URL` et `SAFETY_SIGNING_KEY` dans l’environnement du serveur.

```sh
npm ci
npm run migrate
npm run build
npm start
```

Pendant le développement, `npm run dev:web` démarre Vite avec un proxy vers l’API locale. `npm test` lance les tests unitaires. Définir `TEST_DATABASE_URL` vers une base de test et relancer `npm test` pour vérifier aussi le parcours HTTP avec PostgreSQL. Le test crée un schéma temporaire.

## Architecture et documentation

Le domaine TypeScript contient les règles métier. Les cas d’usage s’appuient sur des ports. Hono fournit l’entrée HTTP et PostgreSQL fournit le stockage transactionnel. React et Vite fournissent l’interface DP.

- [Cahier des charges](docs/README.md)
- [Gestion des adhérents](docs/functional/02-gestion-adherents.md)
- [Commissions](docs/functional/03-commissions.md)
- [Architecture cible](docs/architecture/README.md)
- [Previews Cloudflare par pull request](docs/deployment/cloudflare-preview.md)
- [Parcours de préparation de la feuille de sécurité](docs/functional/03-securite-hors-ligne.md)
- [Décisions ouvertes](docs/DECISIONS_OUVERTES.md)
- [Feuille de route](docs/ROADMAP.md)
- [Licence AGPL-3.0-only](LICENSE)
