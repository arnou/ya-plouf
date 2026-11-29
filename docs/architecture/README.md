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

Le référentiel adhérents et les commissions sont implémentés. La feuille de
sécurité possède un domaine, des cas d'usage et un adaptateur PostgreSQL, mais
reste un prototype. La gestion des sorties et des inscriptions doit être
ajoutée avant de constituer un parcours produit complet.

## API du MVP

- `GET /api/members`
- `POST /api/members`
- `GET /api/members/:id`
- `PATCH /api/members/:id`
- `POST /api/members/:id/archive`
- `POST /api/members/:id/restore`

Commissions :

- `GET /api/commissions`
- `POST /api/commissions`
- `GET /api/commissions/:id`
- `PATCH /api/commissions/:id`
- `POST /api/commissions/:id/members`
- `DELETE /api/commissions/:id/members/:memberId`

Prototype feuille de sécurité :

- `GET /api/sorties/:outingId/feuille-securite`
- `GET /api/sorties/:outingId/feuille-securite/adherents`
- `POST /api/sorties/:outingId/feuille-securite`

Les contrats d'erreur et la validation sont partagés entre l'API et
l'interface. Les opérations d'écriture doivent être testables sans démarrer
l'interface.

## Déploiement

Docker Compose et PostgreSQL restent la cible locale. Comme l'authentification
n'est pas encore disponible, ce déploiement est destiné au développement ou à
un réseau de confiance uniquement.
