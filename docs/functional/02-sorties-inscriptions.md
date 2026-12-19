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
aucune inscription ni feuille de sécurité. Les inscriptions autonomes et manuelles sont disponibles. La version locale
propose encore huit statuts et ne contrôle pas la date limite à l’inscription.
Les règles ci-dessous décrivent le fonctionnement cible.

## Cycle de vie cible

La sortie possède un seul statut. La clôture des inscriptions correspond à
**En préparation**. Lors de la migration, les sorties « Inscriptions closes »
et « Préparation » rejoignent ce statut en conservant leurs données.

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

| Statut | Actions et transitions | Qui peut annuler la sortie ? |
| --- | --- | --- |
| Brouillon | L’organisateur configure la sortie, invisible des adhérents, puis la publie. | Organisateur ou DP désigné |
| Publiée | Les adhérents peuvent s’inscrire et se désister. L’organisateur peut clore les inscriptions à tout moment. | Organisateur ou DP désigné |
| En préparation | Les inscriptions autonomes sont closes. Le DP prépare les palanquées et le matériel. L’organisateur peut rouvrir les inscriptions avant le jour J si la date limite le permet. | Organisateur ou DP désigné |
| En cours | Le jour J, le DP gère les présences, adapte les palanquées et saisit les paramètres réels. Il termine la sortie manuellement, y compris après minuit. | DP désigné |
| Terminée | Contrôles de retour, matériel et facturation, puis archivage après validation administrative. | Personne |
| Archivée | Consultation de l’historique en lecture seule. | Personne |
| Annulée | Conservation de l’historique et des inscriptions. Aucune transition automatique. | Personne |

L’interface affiche le statut et les actions autorisées pour la personne
connectée. Le serveur vérifie les mêmes règles à chaque demande. Le serveur applique les droits à la sortie concernée.

### Inscriptions et passage au jour J

Les dates suivent le fuseau horaire du club. Une inscription autonome exige
une sortie **Publiée** et une date limite non dépassée, même via un lien
déjà ouvert. Une sortie complète reste ouverte à la liste d’attente.

- Sans date limite, les inscriptions restent ouvertes jusqu’à la fin de la veille.
- Une date limite explicite est incluse et doit précéder la sortie. Refuser
  le jour J et toute date ultérieure, y compris lors d’un changement de date.
- Une clôture manuelle ou le lendemain de la date limite à 00 h fait passer
  une sortie publiée en **En préparation**, sauf si le jour J est atteint.
- À 00 h le jour J, une sortie **Publiée** ou **En préparation** passe
  directement **En cours**. Cette règle est prioritaire. Au redémarrage,
  rattraper les transitions manquées avant d’accepter une inscription.
- L’organisateur et le DP peuvent ajouter manuellement un participant du
  brouillon jusqu’au statut **En cours** inclus. Cette possibilité cesse
  dès que la sortie est terminée ou annulée.

Pour une sortie le 15 juillet, une limite au 10 juillet permet de s’inscrire
tout le 10. La sortie passe en préparation le 11 à 00 h. Sans limite ou avec
une limite au 14, elle passe directement de Publiée à En cours le 15 à 00 h
si personne n’a clôturé les inscriptions plus tôt.

### Annulation

Avant le passage en cours, l’organisateur ou le DP désigné peut annuler. Dès le passage en
cours, seul le DP désigné peut annuler, par exemple si la météo interdit
la mise à l’eau. Les droits dépendent du statut effectif au moment de l’action.

**Propositions à valider** — Demander une confirmation et un motif, conserver
l’auteur et l’horodatage, prévenir les inscrits confirmés et en attente et
éviter toute facturation automatique après annulation.

**À trancher** — Si une plongée a déjà eu lieu, comment interrompre les
plongées restantes tout en conservant les plongées réalisées et leurs données ?

## Création et publication

L’organisateur et le DP doivent être des adhérents actifs. La liste des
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

## États proposés pour une inscription

Le statut individuel d’une inscription est distinct du statut de la sortie.
Le parcours proposé est « demandée → confirmée ou en attente → annulée ».
Les transitions exactes restent à préciser.
