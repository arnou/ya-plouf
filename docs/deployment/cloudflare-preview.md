# Previews Cloudflare par pull request

Le workflow déploie le frontend sur Cloudflare Pages et l’API Hono sur Workers
pour chaque PR interne. Chaque déploiement recrée une base D1 vide dédiée à la
PR et applique les migrations partagées avec SQLite.

## Prérequis

1. Créer un projet Cloudflare Pages nommé `ya-plouf` (le workflow le crée s’il
   n’existe pas).
2. Créer un jeton API Cloudflare limité aux opérations Workers, Pages et D1.
3. Ajouter les secrets suivants dans GitHub :
   - `CLOUDFLARE_ACCOUNT_ID`
   - `CLOUDFLARE_API_TOKEN`
   - `CLOUDFLARE_WORKERS_SUBDOMAIN` : sous-domaine de votre compte, sans
     `https://` ni `.workers.dev`
   - `PREVIEW_SAFETY_SIGNING_KEY` : valeur aléatoire d’au moins 32 caractères

Les PR de dépôts fork passent les contrôles, mais ne reçoivent aucun secret et
ne sont pas déployées.

## Fonctionnement

Le workflow `.github/workflows/preview.yml` supprime l’éventuelle base D1 de
la PR, en crée une nouvelle en région Europe, applique les migrations de
`migrations/sqlite/`, construit et déploie le frontend puis le Worker. La
preview active un bouton de connexion de démonstration et un rôle administrateur
sur des données fictives. L'accès est ouvert à toute personne disposant de
l'URL ; la base est isolée par PR et remise à zéro après le contrôle automatisé.
Cette option n'est activée que dans le fichier de configuration temporaire du
workflow.

À la fermeture de la PR, le workflow supprime la base D1, le Worker et le
déploiement Pages associés. Si un workflow est interrompu avant le nettoyage,
la base peut être supprimée manuellement avec `wrangler d1 delete
ya-plouf-pr-<numéro> --skip-confirmation`.

## Limites

- Les previews ne sont pas destinées à la production et ne doivent jamais
  recevoir de données personnelles ou de secrets de production.
- La protection Cloudflare Access doit être configurée séparément si elle est
  requise pour le projet.
- Le démarrage de la preview est testé sur une vraie base D1 distante créée
  pour la PR ; l’émulateur local Wrangler peut nécessiter `workerd`, dont le
  binaire Linux générique n’est pas directement exécutable dans certains
  environnements NixOS.
