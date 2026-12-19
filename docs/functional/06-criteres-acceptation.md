# Critères d'acceptation du MVP

| ID | Scénario | Résultat attendu |
|---|---|---|
| ADH-01 | Ouvrir la liste | Les adhérents actifs sont affichés par défaut |
| ADH-02 | Rechercher un adhérent | La recherche fonctionne sur le nom, le prénom et l'e-mail, sans tenir compte de la casse |
| ADH-03 | Créer une fiche valide | Une fiche possède un identifiant stable et apparaît dans la liste |
| ADH-04 | Créer une fiche sans nom ou prénom | La création est refusée avec une erreur compréhensible |
| ADH-19 | Créer une fiche sans niveau de plongée | La création est refusée ; le niveau d’enseignement reste facultatif |
| ADH-05 | Modifier une fiche | Les nouvelles valeurs sont conservées sans créer de doublon |
| ADH-06 | Enregistrer un adhérent N2 préparant N3 | Le niveau détenu reste N2 |
| ADH-07 | Archiver un adhérent | Il disparaît de la liste active mais reste consultable dans les archivés |
| ADH-08 | Réactiver un adhérent | Il réapparaît dans la liste active avec le même identifiant |
| ADH-09 | Enregistrer un CACI | La date est conservée sans conclure automatiquement à l'aptitude |
| ADH-20 | Enregistrer un CACI | La date est obligatoire, la fin de validité est proposée à un an moins un jour et les observations sont facultatives |
| ADH-21 | Consulter les CACI | La liste est triable par échéance, les CACI expirés sont rouges et ceux à 30 jours ou moins sont orange |
| ADH-22 | Valider un CACI | Un DP peut valider un CACI et la validation est horodatée |
| ADH-23 | Joindre un CACI | Un PDF ou une image de 5 Mo maximum peut être conservé pour validation ultérieure |
| ADH-10 | Redémarrer l'application | Les fiches précédemment enregistrées sont toujours disponibles |
| ADH-11 | Choisir un niveau FFESSM | Le niveau est choisi parmi Débutant, N1, PE40, PA20, N2, PE60, PA40, N3, N4-GP et N5-DP |
| ADH-12 | Ajouter une compétence | RIFAP, ANTEOR, Nitrox, Nitrox confirmé, permis BE, permis côtier et permis hauturier sont sélectionnables |
| ADH-18 | Choisir un niveau d’enseignement | Initiateur, MF1 et MF2 sont proposés. Pour Initiateur, E1 est calculé avec N2/N3 et E2 avec N4-GP/N5-DP |
| ADH-13 | Ajouter une photo valide | La photo est affichée dans la fiche et conservée après redémarrage |
| ADH-14 | Ajouter une photo trop volumineuse | L’ajout est refusé au-delà de 5 Mo |
| ADH-15 | Choisir RIFAP et ANTEOR | La seconde option est désactivée et l’API refuse la combinaison |
| ADH-16 | Choisir Nitrox et Nitrox confirmé | La seconde option est désactivée et l’API refuse la combinaison |

## Reporté

Les scénarios de sorties, de feuille de sécurité, de travail hors ligne, de
finances et d'authentification ne sont pas des critères du MVP.

## Sorties — scénarios cibles hors MVP adhérents

Ces scénarios vérifient le [cycle de vie des sorties](02-sorties-inscriptions.md#cycle-de-vie-cible).
Les horaires sont ceux du club. La sortie a lieu le 15 juillet.

| Référence | Situation | Résultat attendu |
| --- | --- | --- |
| SOR-01 | Migrer les anciens statuts Inscriptions closes et Préparation | Sept statuts disponibles. Les deux anciens deviennent En préparation sans perte de données. |
| SOR-02 | Fixer la limite au 15 ou au 16 | Le formulaire et l’API refusent la date. Le 14 est accepté. |
| SOR-03 | Sortie publiée, limite absente ou fixée au 14 | Inscription autonome possible le 14 à 23 h 59. Le 15 à 00 h, passage direct en cours et refus de l’inscription, même via un ancien lien. |
| SOR-04 | Limite au 10 | Inscription possible le 10 inclus. Passage en préparation le 11 à 00 h puis en cours le 15 à 00 h. |
| SOR-05 | Clore manuellement avant la limite puis rouvrir dans les délais | L’inscription autonome est bloquée puis rétablie. Si la sortie est complète, la demande rejoint la liste d’attente. |
| SOR-06 | Redémarrer le 15 après une interruption le 9 | Les sorties publiées ou en préparation passent en cours avant traitement des demandes. Brouillons et sorties annulées restent inchangés. |
| SOR-07 | Tester séparément l’organisateur et le DP | L’organisateur et le DP désigné peuvent chacun annuler en brouillon, publiée ou en préparation. Seul le DP peut annuler en cours. Aucun des deux ne peut annuler après la fin. |
| SOR-08 | Annuler puis atteindre le jour J | La sortie reste annulée. Les inscriptions sont conservées et tout nouvel ajout est refusé. |
| SOR-09 | Ajouter manuellement un plongeur le jour J | L’organisateur et le DP peuvent l’ajouter en cours. Après la fin, l’ajout est refusé. |
| SOR-10 | Passer en cours puis terminer manuellement | Aucune initialisation automatique. Le DP peut modifier la feuille non verrouillée en cours. Elle devient consultable en lecture seule une fois la sortie terminée. |
| SOR-11 | Créer une sortie avec un compte adhérent classique | La fiche active fournit le nom en lecture seule. La sortie appartient à cet organisateur. Le serveur refuse une autre identité ou une fiche inactive. |
| SOR-12 | Désigner un DP distinct de l’organisateur | Le DP peut aussi publier, clore, rouvrir dans les délais et annuler avant le jour J. Ses droits propres restent réservés au DP. Vérifier la portée sur une autre sortie. |
| SOR-13 | Créer une sortie avec chacun des profils N5, MF1 et MF2 | Le créateur peut se choisir ou désigner un autre adhérent actif, même sans qualification de DP. Le serveur refuse une fiche inactive. Vérifier que la personne choisie reçoit les droits d’organisateur et que le créateur ne devient pas automatiquement DP. |
