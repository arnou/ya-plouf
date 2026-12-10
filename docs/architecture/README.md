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

Better Auth est monté sous `/api/auth/*`. Les fournisseurs prévus sont Google
OAuth et le lien magique e-mail. Google est activé avec
`GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET`. Le lien magique reste désactivé
tant qu'un adaptateur `EmailSender` n'est pas fourni. Les identifiants sont
stockés dans `app_user`, `auth_account`, `auth_session` et
`auth_verification`.

Une session authentifiée ne donne accès à l'application que si elle est
rattachée explicitement à une fiche via `member_account`. Les invitations
sont à usage unique, expirent après 24 heures et sont liées à l'identifiant
de la fiche ainsi qu'à son adresse e-mail vérifiée. Un même compte peut être
rattaché à plusieurs fiches de famille. Better Auth peut associer le compte
Google à un compte applicatif de même adresse vérifiée ; cette association
d'identité ne rattache jamais automatiquement une fiche adhérent. La première
attribution admin exige un jeton d'initialisation et une session avec e-mail
vérifié.

Les comptes adhérents peuvent consulter l'application ; les écritures du
référentiel, des commissions, des sorties et des paramètres sont réservées
au rôle administrateur pour le moment. Les permissions fines organisateur/DP
restent à préciser.

Le mode de connexion ouvert des previews n'existe que lorsque
`PREVIEW_AUTH_MODE=true` est activé explicitement. Il ne doit jamais être
activé sur une installation réelle.

## Déploiement

Podman lance une image applicative avec une base SQLite sur volume persistant ;
Compose reste disponible comme raccourci. Le Worker Cloudflare utilise D1. La
Better Auth permet une connexion OAuth sans mot de passe. Le lien magique
nécessite encore un adaptateur d'envoi d'e-mail. Les secrets Better Auth et
OAuth sont fournis par configuration, jamais stockés dans le dépôt.
