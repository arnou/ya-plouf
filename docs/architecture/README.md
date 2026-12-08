# Architecture technique du MVP

## Principes

- Le domaine reste indépendant de SQLite, D1, Hono, React et de tout
  fournisseur cloud.
- L'API HTTP porte les cas d'usage ; elle ne contient pas de règles métier
  dispersées dans les contrôleurs.
- SQLite est le stockage du développement local et de l’auto-hébergement.
- L'interface React/Vite consomme l'API et reste remplaçable.
- La connexion par e-mail est portée par l'API ; les permissions avancées ne
  doivent pas contaminer le domaine des adhérents.

## Structure utile maintenant

```text
apps/web/                       # interface de gestion
apps/api/                       # API HTTP
packages/domain/                # règles de l'adhérent
packages/application/           # cas d'usage et ports
packages/contracts/             # schémas d'entrée et de sortie
packages/persistence-sqlite/   # adaptateur SQLite local
packages/persistence-d1/       # adaptateur Cloudflare D1 (à implémenter)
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

Gestion des sorties :

- `GET /api/sorties`
- `POST /api/sorties`
- `GET /api/sorties/:id`
- `PATCH /api/sorties/:id`
- `DELETE /api/sorties/:id` — refusé si des inscriptions ou une feuille de
  sécurité existent déjà.

Les contrats d'erreur et la validation sont partagés entre l'API et
l'interface. Les opérations d'écriture doivent être testables sans démarrer
l'interface.

La connexion utilise `POST /api/auth/login`, `GET /api/auth/session` et
`POST /api/auth/logout`. `POST /api/auth/bootstrap` est réservé à la toute
première fiche lorsque la base est vide.

## Déploiement

Podman lance une image applicative avec une base SQLite sur volume persistant ;
Compose reste disponible comme raccourci. Le Worker Cloudflare utilise D1. La
connexion actuelle par e-mail sans mot de passe est destinée au développement
ou à un réseau de confiance uniquement.
