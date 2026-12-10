# Y'a plouf !

[Dépôt GitHub](https://github.com/arnou/ya-plouf)

Application open source **AGPL-3.0-only** de gestion de clubs de plongée. Le
premier objectif est un référentiel simple pour gérer la liste des adhérents
et leurs commissions.

## Périmètre actuel

Le MVP couvre la création, la consultation, la recherche, la modification,
l'archivage et la réactivation des fiches adhérents, ainsi que la création des
commissions et le rattachement des adhérents avec un rôle facultatif. Better
Auth gère les sessions. Google OAuth est configurable ; l'envoi des liens
magiques attend le choix d'un fournisseur e-mail. L'accès applicatif nécessite
un rattachement explicite par invitation à une fiche adhérent.

La gestion des sorties, les formulaires d’inscription et une première feuille
de sécurité sont également disponibles. Le mode hors ligne, les formations et
les finances restent à construire.

## Essayer le parcours avec des données fictives

Pour lancer l’image avec Podman, définir une clé de signature d’au moins 32 caractères, construire l’image et créer un volume persistant :

```sh
export SAFETY_SIGNING_KEY="$(openssl rand -hex 32)"
podman build -t ya-plouf .
podman volume create ya-plouf-data
podman run -d --name ya-plouf \
  -p 3000:3000 \
  -e HOST=0.0.0.0 \
  -e SAFETY_SIGNING_KEY \
  -e DATABASE_PATH=/app/data/ya-plouf.db \
  -v ya-plouf-data:/app/data \
  ya-plouf
```

L’application est ensuite disponible sur <http://localhost:3000>. Garder la
même valeur de `SAFETY_SIGNING_KEY` lors des redémarrages. Le volume conserve
la base quand le conteneur est supprimé. Pour charger des données fictives,
lancer `podman exec ya-plouf npm run demo`.

Docker Compose reste une option équivalente, mais aucun service PostgreSQL
n’est nécessaire.

## Développer

Avec Node.js 22.19 ou supérieur, définir `SAFETY_SIGNING_KEY` et, facultativement, `DATABASE_PATH` (par défaut `./data/ya-plouf.db`). Le serveur crée et migre automatiquement la base SQLite au démarrage.

Pour activer Google OAuth, définir `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`,
`BETTER_AUTH_SECRET` (au moins 32 caractères), `BETTER_AUTH_URL` et `WEB_ORIGIN`.
L'URL de rappel Google est `<BETTER_AUTH_URL>/api/auth/callback/google`.
La première attribution administrateur nécessite aussi
`BOOTSTRAP_ADMIN_TOKEN`. Ne pas activer `PREVIEW_AUTH_MODE` hors des previews
éphémères prévues par le workflow GitHub.

```sh
npm ci
npm run build
npm start
```

Pendant le développement, `npm run dev:web` démarre Vite avec un proxy vers l’API locale. `npm test` lance les tests unitaires et les tests SQLite en mémoire. Pour utiliser un fichier dédié, définir `DATABASE_PATH` avant `npm start`.

## Architecture et documentation

Le domaine TypeScript contient les règles métier. Les cas d’usage s’appuient sur des ports. Hono fournit l’entrée HTTP, SQLite le stockage local et D1 l’adaptateur Worker. React et Vite fournissent l’interface.

- [Cahier des charges](docs/README.md)
- [Gestion des adhérents](docs/functional/02-gestion-adherents.md)
- [Commissions](docs/functional/03-commissions.md)
- [Architecture cible](docs/architecture/README.md)
- [Previews Cloudflare par pull request](docs/deployment/cloudflare-preview.md)
- [Migration PostgreSQL, sauvegarde et restauration SQLite](docs/deployment/sqlite.md)
- [Parcours de préparation de la feuille de sécurité](docs/functional/03-securite-hors-ligne.md)
- [Décisions ouvertes](docs/DECISIONS_OUVERTES.md)
- [Feuille de route](docs/ROADMAP.md)
- [Licence AGPL-3.0-only](LICENSE)
