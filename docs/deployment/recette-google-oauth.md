# Recette Google OAuth locale

Cette recette utilise le code migré vers Hono 5 et node-server 2, une base
SQLite séparée et des secrets dédiés. Elle n'utilise aucune donnée de production.
Le serveur écoute uniquement sur `127.0.0.1:4317` ; le navigateur doit tourner
sur la même machine. Le mode aperçu, le bootstrap administrateur et l'envoi
d'e-mails sont désactivés.

## Préparation

Prérequis : Node.js >= 22.19, npm et un client Google OAuth **Application Web**
dédié à la recette. Configurer l'origine `http://localhost:4317` et le callback
exact `http://localhost:4317/api/auth/callback/google` dans Google Auth Platform.
Si l'application Google est en mode test, utiliser un compte autorisé comme
utilisateur test dans le projet Google correspondant.

```sh
npm ci
npm run recette:init
npm run recette:google -- /chemin/prive/client-google.json
npm run recette:build
npm run recette:start
```

Le JSON doit rester hors des fichiers suivis par Git. L'import vérifie le type
Web et le callback exact. Les identifiants sont enregistrés dans
`.recette/local.env`, ignoré par Git, avec des permissions `0600` dans un dossier
`0700`. Ne pas publier cette configuration ni le JSON. Les réinitialisations
conservent les secrets de session existants. La base est
`.recette/ya-plouf-recette.sqlite` ; ne pas la remplacer par une base réelle.

Depuis un autre terminal de la même machine :

```sh
npm run recette:check
```

Puis ouvrir `http://localhost:4317` dans le navigateur de cette machine.

## Parcours à vérifier

| ID | Action | Résultat attendu |
| --- | --- | --- |
| O1 | Cliquer sur « Continuer avec Google » et se connecter avec le compte de recette | Retour sur `localhost:4317` ; `/api/session` répond 200 et indique `authenticated: true` |
| O2 | Examiner l'accueil avec une base neuve | « Compte en attente de rattachement » ; aucun droit administrateur attribué automatiquement |
| O3 | Recharger puis ouvrir un second onglet sur la même origine | La session reste authentifiée dans les deux onglets |
| O4 | Arrêter puis relancer le serveur, sans changer la configuration ni la base | La session existante reste valide après rechargement |
| O5 | Cliquer sur « Se déconnecter », recharger les deux onglets | Retour à la connexion ; `/api/session` répond 401 ; la session serveur est révoquée |
| O6 | Recommencer puis refuser le consentement Google | Aucune session authentifiée créée ; retour ou erreur contrôlée |

Vérifier dans les outils réseau du navigateur que le cookie de session possède
`HttpOnly`, `SameSite=Lax` et le chemin `/`. Conserver uniquement les résultats
et statuts HTTP dans le compte rendu, sans cookie, code OAuth ni jeton.
Google ne déconnecte pas son propre compte lors de la déconnexion de Ya-plouf :
contrôler la session applicative avec `/api/session`.

## Résultats du 30 décembre 2026

Base de code : `11406236f6c6a4ffc1eee704663301b6718c1d04`.
L'ancien espace de travail a été nettoyé automatiquement ; cette recette a été
reconstituée depuis ce commit. Le client fourni par l'utilisateur a été importé
et son origine et son callback ont été vérifiés sans afficher le secret.

- Lint, TypeScript et compilation de production : réussis.
- Tests : 33 réussis, 2 ignorés (infrastructures PostgreSQL et preview absentes).
- Démarrage réel sur base isolée ; accueil et santé HTTP 200.
- Google activé ; session sans cookie HTTP 401 ; aperçu/bootstrap/lien magique désactivés.
- La demande OAuth générée utilise le client importé, le callback exact,
  `response_type=code`, un état non vide, les scopes `openid email profile`
  et un cookie d'état `HttpOnly; SameSite=Lax`. Le secret n'apparaît pas dans l'URL.
- **Recette Google OAuth validée par l'utilisateur sur sa machine**, après
  migration : connexion Google, persistance de la session et déconnexion.
  Source : confirmation explicite dans la conversation (« les tests sont
  concluants »), après transmission du protocole incluant rechargement,
  second onglet et redémarrage du serveur. Cette validation manuelle est
  rapportée par l'utilisateur ; elle n'a pas été observée dans le navigateur
  distant, qui ne pouvait pas joindre son serveur local.
- Le refus de consentement (O6) et le détail du rattachement (O2) n'ont pas
  fait l'objet d'un résultat explicite : ils restent à documenter séparément.

Les tests automatiques existants vérifient également les sessions Better Auth
à travers Hono et le serveur Node ; ils ne prouvent pas le parcours Google réel.
Cette recette HTTP locale ne couvre pas les cookies `Secure`, HTTPS, un reverse
proxy ou des origines distinctes. Le serveur de vérification est arrêté après
les contrôles ; relancer `npm run recette:start` pour une recette manuelle.
