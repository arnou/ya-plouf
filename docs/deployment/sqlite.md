# Base SQLite : migration, sauvegarde et restauration

## Tests d’intégration

`npm test` exécute les parcours HTTP de feuille de sécurité sur SQLite, ainsi
que les contrôles d’isolation, de persistance et de réapplication des migrations.
Ces tests utilisent exclusivement des données fictives et des bases en mémoire
ou des fichiers temporaires ; aucun service PostgreSQL ni `TEST_DATABASE_URL`
n’est nécessaire. Une migration en échec doit annuler ses écritures. Les
requêtes simultanées d’une même commande de sécurité doivent rester idempotentes.
Les transactions asynchrones du stockage de sécurité sont sérialisées par
connexion SQLite, y compris si plusieurs instances de cet adaptateur la partagent.

L’ancien test de provisionnement de schémas de preview PostgreSQL est remplacé
par la vérification des fichiers SQLite isolés ; cela ne met pas en place un
nouveau service de préproduction. L’outil d’import depuis PostgreSQL est conservé.

## Migration depuis PostgreSQL

La migration copie les données vers un nouveau fichier SQLite et ne modifie
jamais la base PostgreSQL source. Arrêter les écritures sur la source pendant
l’export logique, puis lancer l’import avec une base cible vierge :

```sh
DATABASE_URL='postgresql://…' \
DATABASE_PATH='./data/ya-plouf-migration.db' \
npm run import:postgres
```

Le script lit les tables connues dans une transaction PostgreSQL cohérente,
applique le schéma SQLite et copie les colonnes compatibles en conservant les
identifiants. Il refuse une cible contenant déjà des données. Vérifier le
fichier avec `PRAGMA integrity_check`, ouvrir l’application sur une copie de
ce fichier et contrôler les adhérents, sorties, inscriptions et feuilles de
sécurité avant de basculer le service. Conserver la sauvegarde PostgreSQL
jusqu’à cette validation.

## Sauvegarde

Pour une sauvegarde simple, arrêter le conteneur afin de figer les écritures,
puis copier le fichier SQLite depuis le volume persistant :

```sh
podman stop ya-plouf
podman cp ya-plouf:/app/data/ya-plouf.db ./ya-plouf-backup.db
podman start ya-plouf
```

Conserver la sauvegarde hors du serveur applicatif, avec des droits d’accès
restreints. Chiffrer le support de sauvegarde selon les pratiques de
l’installation : la base contient des données personnelles et des pièces
jointes CACI.

## Restauration

Arrêter l’application et conserver le fichier actuel avant de le remplacer :

```sh
podman stop ya-plouf
podman cp ya-plouf:/app/data/ya-plouf.db ./ya-plouf-before-restore.db
podman cp ./ya-plouf-backup.db ya-plouf:/app/data/ya-plouf.db
podman start ya-plouf
```

Contrôler la santé de l’API, l’accès à plusieurs fiches adhérent, une sortie,
ses inscriptions et, si elle existe, sa feuille de sécurité. En cas d’échec,
arrêter le conteneur et remettre `ya-plouf-before-restore.db` en place.

Les mêmes opérations s’appliquent à un chemin `DATABASE_PATH` hors conteneur ;
arrêter le processus Node.js avant toute copie ou restauration. Avec Docker
Compose, remplacer `podman stop/start ya-plouf` par `docker compose stop/start
app` et utiliser `docker compose cp app:/app/data/ya-plouf.db …`.
