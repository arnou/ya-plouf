# Y'a plouf !

[Dépôt GitHub](https://github.com/arnou/ya-plouf)

Application open source **AGPL-3.0-only** de gestion de clubs de plongée. Le
premier objectif est un référentiel simple pour gérer la liste des adhérents.

## Périmètre actuel

Le MVP couvre la création, la consultation, la recherche, la modification,
l'archivage et la réactivation des fiches adhérents. Better Auth gère les
sessions. Google OAuth est configurable ; l'envoi des liens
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

En local, le mode de démonstration active un bouton de connexion administrateur
sans fournisseur OAuth : `PREVIEW_AUTH_MODE=true`. Il est réservé aux essais
sur une instance privée ou éphémère. Pour l’authentification réelle, définir
`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`,
`BETTER_AUTH_SECRET` (au moins 32 caractères), `BETTER_AUTH_URL` et `WEB_ORIGIN`.
L'URL de rappel Google est `<BETTER_AUTH_URL>/api/auth/callback/google`.
La première attribution administrateur nécessite aussi
`BOOTSTRAP_ADMIN_TOKEN` pour attribuer le premier rôle administrateur.

```sh
npm ci
npm run build
PREVIEW_AUTH_MODE=true SAFETY_SIGNING_KEY="$(openssl rand -hex 32)" npm start
```

L’application est ensuite disponible sur <http://localhost:3000>. En mode
démonstration, la page de connexion propose un accès administrateur direct.
Pour travailler avec Vite, démarrer l’API dans un terminal puis `npm run dev:web`
dans un autre ; le frontend est disponible sur <http://localhost:5173>.
`npm test` lance les tests unitaires et les tests SQLite en mémoire. Pour
utiliser un fichier dédié, définir `DATABASE_PATH` avant `npm start`.

## Publier et lancer l’image GHCR

Le workflow vérifie les PR et construit l’image sans la déployer. Les pushes sur
`main` et les tags `v*` publient l’image sur GitHub Container Registry :
`ghcr.io/arnou/ya-plouf`. Pour la lancer, fournir au minimum
`SAFETY_SIGNING_KEY`, `BETTER_AUTH_SECRET` et `BETTER_AUTH_URL`, monter un
volume sur `/app/data`, et configurer `WEB_ORIGIN`. Google OAuth est activé avec
`GOOGLE_CLIENT_ID` et `GOOGLE_CLIENT_SECRET`. Pour une démonstration isolée,
utiliser `PREVIEW_AUTH_MODE=true` à la place du fournisseur OAuth.

## Architecture et documentation

Le domaine TypeScript contient les règles métier et les cas d’usage s’appuient
sur des ports. Le déploiement autonome recommandé utilise l’API Hono avec
SQLite. Des adaptateurs facultatifs permettent aussi d’exécuter l’API sur
Cloudflare Workers avec D1 ; aucun compte ni service Cloudflare n’est requis.
React et Vite fournissent l’interface.

- [Cahier des charges](docs/README.md)
- [Personas et droits d’accès](docs/functional/07-personas-acces.md)
- [Gestion des adhérents](docs/functional/02-gestion-adherents.md)
- [Architecture cible](docs/architecture/README.md)
- [Image Docker publiée sur GHCR](docs/deployment/container-image.md)
- [Migration PostgreSQL, sauvegarde et restauration SQLite](docs/deployment/sqlite.md)
- [Parcours de préparation de la feuille de sécurité](docs/functional/03-securite-hors-ligne.md)
- [Décisions ouvertes](docs/DECISIONS_OUVERTES.md)
- [Feuille de route](docs/ROADMAP.md)
- [Licence AGPL-3.0-only](LICENSE)
