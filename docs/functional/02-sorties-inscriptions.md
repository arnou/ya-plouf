# Sorties, formulaires, invitations et calendrier

## Formulaire d’inscription — première version

Chaque sortie possède un lien d’inscription propre à la sortie. Le formulaire
est réservé aux adhérents connectés ; leur identité, leur niveau et les
informations CACI sont lus depuis leur fiche et ne sont pas ressaisis.

Le responsable peut activer ou désactiver les blocs standard suivants :

- blocs (tailles configurables dans les paramètres) ;
- détendeur club ;
- gilet stabilisateur (tailles configurables dans les paramètres) ;
- voyage ;
- combinaison (tailles configurables dans les paramètres).

Une inscription par adhérent et par sortie est conservée. La capacité de la
sortie détermine automatiquement le statut `confirmed` ou `waitlisted`. La
liste des inscrits est visible depuis le formulaire. Les alertes CACI périmé à
la date de la sortie et CACI non validé par un DP sont affichées sans bloquer
l’inscription.

## État d'implémentation

La première gestion des sorties est disponible : menu dédié, création,
consultation, modification et suppression d'une sortie qui ne possède encore
aucune inscription ni feuille de sécurité. Les inscriptions, notifications et
la synchronisation d'agenda restent à implémenter.

## Création et publication

L’organisateur et le DP sont choisis parmi les adhérents actifs. La liste des
DP est limitée aux adhérents de niveau N5 (N5-DP), MF1 ou MF2.
Dans le sélecteur, le nom est suivi de « P5 (Exploration) », « MF1 (Exploration & Formation) » ou « MF2 (Exploration & Formation) ». Le niveau de moniteur est prioritaire pour un N5 également MF1 ou MF2. Seul le nom complet est enregistré.

**Validé** : le responsable saisit date, horaires, lieu, point de rendez-vous, capacité, responsable et consignes ; il génère à partir de modèles cohérents :

1. un **formulaire d'inscription** accessible depuis un lien, sur smartphone sans installation de la PWA ;
2. un **courriel** avec le lien et les informations de la sortie ;
3. un **événement dans le Google Agenda partagé de l'association**.

Les trois supports réutilisent une source de données unique et des variables de modèles (`sortie.date`, `sortie.lieu`, `sortie.url_inscription`, etc.). Le responsable prévisualise et confirme la publication et l'envoi. Les envois sont tracés et réessayables sans doublons.

## Formulaire d'inscription

- Identifier l'adhérent et associer sa réponse à la fiche existante ; empêcher les inscriptions en double.
- Recueillir les réponses configurées pour le type de sortie (ex. matériel, préférences, disponibilité, souhait d'encadrer).
- Gérer capacité, clôture des inscriptions, confirmations, désistements et liste d'attente.
- Ne pas assimiler inscription à présence réelle, ni rôle souhaité à rôle exercé.
- Ne pas publier de données nominatives ou médicales dans l'événement d'agenda public/partagé.
- **À préciser** : accès au formulaire par authentification, lien individuel sécurisé ou autre mécanisme ; modalités d'inscription d'invités/non-adhérents.

## Intégration Google Agenda

**Validé** : premier connecteur = **Google Agenda partagé**. L'application reste la source de référence des sorties ; synchronisation initiale **application → agenda**.

**Proposé** : adaptateur `CalendarProvider` (Google Calendar API et OAuth 2.0), stockage du couple `(calendarId, eventId)` pour mise à jour/annulation idempotente ; export `.ics` comme alternative. Ne pas créer de nouvelle entrée à chaque modification. Les permissions Google doivent être limitées à l'agenda choisi et aux besoins effectifs.

## Courriels

**Proposé** : interface `EmailSender` et adaptateur fournisseur ; modèles d'objet et de corps, aperçu, historique, état d'envoi, reprise sur erreur et protection contre les doubles envois. Les changements significatifs de sortie peuvent proposer une notification, mais ne doivent pas déclencher un renvoi massif non confirmé.

## Passage vers la sécurité

**Validé** : les inscriptions confirmées constituent la liste initiale de participants **prévisionnels**. Le DP lance explicitement « Initialiser la feuille de sécurité ». Une réimportation ultérieure affiche les différences et n'écrase jamais les corrections du DP.

## États suggérés

Sortie : `brouillon → publiée → inscriptions_closes → préparation → en_cours → terminée → archivée` ; `annulée` possible sous contrôle.

Inscription : `demandée → confirmée | attente → annulée` ; les transitions exactes restent à préciser.
