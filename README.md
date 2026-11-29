# Y'a plouf !

[Dépôt GitHub](https://github.com/arnou/ya-plouf)

Application open source **AGPL-3.0-only** de gestion de clubs de plongée. Le
premier objectif est un référentiel simple pour gérer la liste des adhérents.

## Périmètre actuel

Le MVP couvre la création, la consultation, la recherche, la modification,
l'archivage et la réactivation des fiches adhérents. L'authentification est
reportée : l'application ne doit donc être utilisée que localement ou sur un
réseau de confiance.

Les sorties, la feuille de sécurité, le mode hors ligne, les formations et les
finances sont documentés comme évolutions futures.

## Essayer le parcours avec des données fictives

Avec Docker Compose, créer un fichier `.env` local. Générer une valeur différente pour chaque variable avec `openssl rand -hex 32`, puis renseigner `POSTGRES_PASSWORD` et `SAFETY_SIGNING_KEY`. Garder la clé de signature stable entre deux démarrages.

```sh
docker compose up --build -d
docker compose exec app npm run demo
```

Le parcours de démonstration de la feuille de sécurité existant dans le dépôt
est conservé comme prototype technique. Il ne représente pas le MVP actuel et
ne doit pas être pris comme le parcours produit de référence.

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
- [Architecture cible](docs/architecture/README.md)
- [Previews Cloudflare par pull request](docs/deployment/cloudflare-preview.md)
- [Parcours de préparation de la feuille de sécurité](docs/functional/03-securite-hors-ligne.md)
- [Décisions ouvertes](docs/DECISIONS_OUVERTES.md)
- [Feuille de route](docs/ROADMAP.md)
- [Licence AGPL-3.0-only](LICENSE)
