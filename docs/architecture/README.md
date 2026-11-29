# Architecture technique du MVP

## Principes

- Le domaine reste indépendant de PostgreSQL, Hono, React et de tout
  fournisseur cloud.
- L'API HTTP porte les cas d'usage ; elle ne contient pas de règles métier
  dispersées dans les contrôleurs.
- PostgreSQL est le stockage de référence du développement local.
- L'interface React/Vite consomme l'API et reste remplaçable.
- L'authentification sera ajoutée derrière un port dédié ; son absence actuelle
  ne doit pas contaminer le domaine des adhérents.

## Structure utile maintenant

```text
apps/web/                       # interface de gestion
apps/api/                       # API HTTP
packages/domain/                # règles de l'adhérent
packages/application/           # cas d'usage et ports
packages/contracts/             # schémas d'entrée et de sortie
packages/persistence-postgres/  # adaptateur PostgreSQL
```

Les modules de sorties, de feuille de sécurité, d'offline et de finances sont
reportés. Ils ne doivent pas imposer leur complexité au premier parcours.

## API du MVP

- `GET /api/members`
- `POST /api/members`
- `GET /api/members/:id`
- `PATCH /api/members/:id`
- `POST /api/members/:id/archive`
- `POST /api/members/:id/restore`

Les contrats d'erreur et la validation doivent être partagés entre l'API et
l'interface. Les opérations d'écriture doivent être testables sans démarrer
l'interface.

## Déploiement

Docker Compose et PostgreSQL restent la cible locale. Comme l'authentification
n'est pas encore disponible, ce déploiement est destiné au développement ou à
un réseau de confiance uniquement.
