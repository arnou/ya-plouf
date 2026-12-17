# Image Docker sur GHCR

Le workflow GitHub vérifie et construit l’image pour chaque pull request, sans
la publier ni déployer de preview. Après un push sur `main`, il publie les tags
`main` et `sha-<commit>` dans `ghcr.io/arnou/ya-plouf`. Les tags Git `v*`
produisent aussi une image versionnée.

L’application tourne sur Node et SQLite. Elle peut utiliser un accès de
démonstration ou l’authentification Google OAuth, selon les variables
d’environnement fournies au conteneur.

## Mode de démonstration

À réserver aux essais privés ou aux environnements éphémères. Il expose un
bouton d’accès administrateur sans vérification d’identité.

```sh
podman run --rm -p 3000:3000 \
  -e HOST=0.0.0.0 \
  -e SAFETY_SIGNING_KEY="$(openssl rand -hex 32)" \
  -e PREVIEW_AUTH_MODE=true \
  -e DATABASE_PATH=/app/data/ya-plouf.db \
  -v ya-plouf-data:/app/data \
  ghcr.io/arnou/ya-plouf:main
```

## Authentification réelle

Configurer les variables suivantes :

- `SAFETY_SIGNING_KEY` : clé aléatoire d’au moins 32 caractères.
- `BETTER_AUTH_SECRET` : secret Better Auth aléatoire d’au moins 32 caractères.
- `BETTER_AUTH_URL` : URL publique de l’application, par exemple `https://club.example.org`.
- `WEB_ORIGIN` : origine autorisée du navigateur, généralement la même URL.
- `GOOGLE_CLIENT_ID` et `GOOGLE_CLIENT_SECRET` : identifiants OAuth Google.
- `BOOTSTRAP_ADMIN_TOKEN` : optionnel, pour attribuer le premier rôle administrateur.

Ne pas définir `PREVIEW_AUTH_MODE` en production. Conserver le même volume
monté sur `/app/data` pour préserver les données SQLite au redémarrage.
