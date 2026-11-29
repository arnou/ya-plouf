# Critères d'acceptation du MVP

| ID | Scénario | Résultat attendu |
|---|---|---|
| ADH-01 | Ouvrir la liste | Les adhérents actifs sont affichés par défaut |
| ADH-02 | Rechercher un adhérent | La recherche fonctionne sur le nom, le prénom et l'e-mail, sans tenir compte de la casse |
| ADH-03 | Créer une fiche valide | Une fiche possède un identifiant stable et apparaît dans la liste |
| ADH-04 | Créer une fiche sans nom ou prénom | La création est refusée avec une erreur compréhensible |
| ADH-05 | Modifier une fiche | Les nouvelles valeurs sont conservées sans créer de doublon |
| ADH-06 | Enregistrer un adhérent N2 préparant N3 | Le niveau détenu reste N2 |
| ADH-07 | Archiver un adhérent | Il disparaît de la liste active mais reste consultable dans les archivés |
| ADH-08 | Réactiver un adhérent | Il réapparaît dans la liste active avec le même identifiant |
| ADH-09 | Enregistrer un CACI | La date est conservée sans conclure automatiquement à l'aptitude |
| ADH-10 | Redémarrer l'application | Les fiches précédemment enregistrées sont toujours disponibles |
| ADH-11 | Choisir un niveau FFESSM | Le niveau est choisi parmi Débutant, N1, PE40, N2, PE60, N3, N4-GP et N5-DP |
| ADH-12 | Ajouter une compétence | RIFAP, ANTEOR, Nitrox, Nitrox confirmé, E1, E2, MF1, MF2, permis BE et permis côtier sont sélectionnables |
| ADH-13 | Ajouter une photo valide | La photo est affichée dans la fiche et conservée après redémarrage |
| ADH-14 | Ajouter une photo trop volumineuse | L’ajout est refusé au-delà de 5 Mo |
| ADH-15 | Choisir RIFAP et ANTEOR | La seconde option est désactivée et l’API refuse la combinaison |
| ADH-16 | Choisir Nitrox et Nitrox confirmé | La seconde option est désactivée et l’API refuse la combinaison |
| ADH-17 | Choisir plusieurs compétences d’encadrement | Une seule compétence parmi E1, E2, MF1 et MF2 peut être sélectionnée |

## Reporté

Les scénarios de sorties, de feuille de sécurité, de travail hors ligne, de
finances et d'authentification ne sont pas des critères du MVP.
