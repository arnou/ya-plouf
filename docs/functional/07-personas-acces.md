# Qui peut faire quoi dans Y’a plouf ?

Ce guide décrit le site de la branche `main` au [commit f0cb0fe](https://github.com/arnou/ya-plouf/tree/f0cb0fe). Les personnages sont fictifs. La dernière partie présente les évolutions proposées.

**Pour tester le site**, le bouton « Ouvrir la preview de démonstration » donne les droits d’administration. Changer de profil actif change la fiche utilisée pour l’inscription. Le compte conserve ses droits. Pour vérifier le parcours d’un adhérent ordinaire, utiliser un compte rattaché sans rôle administrateur.

## Les personnes et leurs parcours

| Persona | Ce que la personne cherche à faire | Parcours actuel |
| --- | --- | --- |
| Camille, nouvelle adhérente | Accéder au club pour la première fois | Se connecter avec le moyen proposé par le club. Si le compte est en attente, demander une invitation à l’administrateur puis saisir le jeton de rattachement. Le lien d’une sortie ne remplace pas cette invitation. |
| Malik, adhérent | Réserver une place et demander un gilet | Ouvrir le lien d’inscription communiqué par le club. Choisir le gilet si le bloc est activé, enregistrer puis vérifier si l’inscription est confirmée ou en attente. |
| Léa, titulaire d’un compte lié à plusieurs fiches | Inscrire deux personnes de sa famille | Choisir le premier « Profil actif », enregistrer sa réponse puis recommencer avec le second profil. Vérifier le nom avant chaque envoi. |
| Ana, organisatrice | Préparer une sortie et compléter la liste | Son nom figure sur la sortie. Si elle a un compte adhérent ordinaire, elle demande à un administrateur de modifier la sortie ou d’ajouter manuellement un participant. |
| Yann, directeur de plongée (DP) | Préparer la feuille de sécurité | Le prototype utilise un accès particulier décrit ci-dessous. Sélectionner Yann dans le champ DP ne suffit pas à lui ouvrir la feuille. |
| Inès, administratrice | Gérer les adhérents et les sorties | Créer la fiche dans **Adhérents**, générer l’invitation dans **Paramètres → Accès des adhérents**, puis créer la sortie et configurer son formulaire dans **Sorties**. |
| Nour, responsable formation | Suivre les élèves et les crédits | Aucun écran de gestion des formations ou des crédits. Ses accès dépendent de son compte. |
| Marc, trésorier | Suivre les débits et les frais | Aucun écran comptable dédié. La fonction de trésorier ne donne aucun droit supplémentaire sur le site. |

## Accès actuels par écran

Un visiteur peut se connecter. Un compte connecté sans rattachement ni droit d’administration reste sur l’écran d’attente. L’initialisation du premier administrateur est une opération distincte, disponible uniquement si le club l’a configurée.

Le tableau indique les opérations que le serveur autorise. Certains boutons de la page Adhérents restent visibles même lorsque l’enregistrement sera refusé.

| Écran et action | Adhérent rattaché | Administrateur |
| --- | --- | --- |
| Adhérents · consulter les fiches du club, rechercher, trier par nom ou validité du CACI, inclure les archives | Oui | Oui |
| Adhérents · créer, modifier, archiver ou réactiver une fiche, y compris la sienne | Non | Oui |
| Adhérents · enregistrer la validation du certificat médical (CACI) | Non, même pour un DP sans droits administratifs | Oui |
| Sorties · consulter la liste | Oui, y compris les brouillons | Oui |
| Sorties · créer, modifier, changer le statut, sélectionner l’organisateur et le DP | Non | Oui |
| Sorties · ajouter manuellement un adhérent, configurer le formulaire et ouvrir son lien depuis la fiche | Non | Oui |
| Sorties · supprimer | Non | Sous réserve des inscriptions et feuilles de sécurité existantes |
| Lien d’inscription · consulter les inscrits, enregistrer ou mettre à jour sa réponse | Oui, pour le profil actif | Avec une fiche adhérent liée pour s’inscrire personnellement |
| Paramètres · inviter un adhérent, régler l’icône, les adresses de courriel, les tailles de matériel et les options de voyage | Non | Oui |
| Sécurité · consulter ou modifier la feuille | Accès spécifique | Accès spécifique |

**Confidentialité.** La consultation des fiches s’étend actuellement aux autres adhérents. Avant d’utiliser de vraies données, revoir en particulier les informations de santé et les justificatifs visibles selon le profil. Voir les [principes de confidentialité](05-acces-conformite.md).

**Inscriptions.** La capacité détermine la confirmation ou le placement en attente. Le statut de la sortie et la date limite ne bloquent pas encore les demandes via le lien. Une alerte CACI ne bloque pas non plus l’inscription. Une place confirmée ne vaut pas autorisation de plonger.

### Pourquoi le DP ne peut-il pas toujours ouvrir la feuille ?

Dans la version Node/SQLite, le nom affiché dans la sortie et l’identifiant du responsable contrôlé par le serveur sont distincts. La création utilise encore un identifiant technique fixe. Le prototype de la [feuille de sécurité](03-securite-hors-ligne.md) vérifie la session, un jeton spécifique et la correspondance avec cet identifiant. Les écritures exigent aussi les droits administratifs sur les routes de sortie.

Lorsque ces conditions sont réunies, le DP peut initialiser explicitement la feuille à partir des inscrits confirmés et examiner les écarts ultérieurs. La modification exige une sortie **Publiée**, **Inscriptions closes** ou **Préparation**, sans réservation exclusive sur un appareil. En cours, la feuille est actuellement en lecture seule.

## Évolutions proposées pour les sorties

Le [suivi #56](https://github.com/arnou/ya-plouf/issues/56) et la [spécification #57](https://github.com/arnou/ya-plouf/pull/57) décrivent la cible à sept statuts. Ces droits restent à implémenter.

Tout adhérent actif peut créer une sortie. Si plusieurs fiches sont liées
au compte, le profil actif détermine les droits à la création.

- **Adhérent classique** — Le champ « Organisateur » affiche son nom en lecture seule.
- **Adhérent N5 (N5-DP), MF1 ou MF2** — Il peut organiser sa propre sortie ou choisir un autre adhérent actif du club, même si ce dernier ne possède aucune qualification de DP.

Le serveur vérifie le rattachement et la qualification du profil actif ainsi que
le statut actif des deux personnes. Il refuse toute désignation non autorisée.
À l’enregistrement, la personne choisie reçoit les droits d’organisateur.
Le choix du DP reste indépendant.

Sur chaque sortie, le DP désigné dispose de **tous les droits de
l’organisateur** en plus de ses propres droits, même si les deux personnes
sont différentes. La qualification de DP seule ne donne aucun droit sur
les autres sorties.

| Situation | Adhérent sans responsabilité sur cette sortie | Organisateur | DP désigné |
| --- | --- | --- | --- |
| Brouillon | Sortie masquée | Configurer, publier, ajouter un participant, annuler | Configurer, publier, ajouter un participant, annuler |
| Publiée | S’inscrire ou se désister dans les délais | Clore, ajouter un participant, annuler | Clore, ajouter un participant, annuler et préparer la feuille |
| En préparation | Inscriptions autonomes closes | Rouvrir dans les délais, ajouter un participant, annuler | Rouvrir dans les délais, ajouter un participant, annuler et préparer la feuille |
| En cours | Inscriptions autonomes closes | Ajouter un participant | Ajouter un participant, ajuster la feuille, terminer ou annuler |
| Terminée, Archivée ou Annulée | Aucune nouvelle inscription | Aucun ajout ni annulation | Aucun ajout ni annulation, feuille en lecture seule |

Malik peut donc créer sa propre sortie. S’il désigne Yann comme DP, chacun peut publier la sortie et clore les inscriptions. Pour une sortie le 15 juillet sans clôture anticipée, Malik peut s’inscrire jusqu’à la fin du 14. À minuit, heure du club, la sortie passe directement en cours. Ana peut encore ajouter un participant. Seul Yann peut alors annuler pour cause de météo, sauf si Ana est elle-même la DP désignée.

Les droits détaillés de formation et de trésorerie restent à préciser dans le [cahier des charges des formations et finances](04-formations-finances.md).

## Repères pour maintenir le guide

Lors d’une évolution des droits, comparer les [écrans](../../apps/web/main.tsx), la [session et le profil actif](../../apps/api/better-auth-session.ts), les [contrôles de l’API](../../apps/api/http.ts), la [configuration Node](../../apps/api/node.ts) et les [règles de la feuille](../../packages/application/safety-sheets.ts). Vérifier séparément les parcours avec les comptes de test adhérent et administrateur.
