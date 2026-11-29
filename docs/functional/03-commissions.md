# Commissions

## Périmètre du MVP

Une commission possède un nom et une description facultative. L'application
permet de créer une commission, de la modifier et de consulter ses membres.

Un adhérent peut être ajouté à une commission :

- sans rôle particulier, auquel cas le rôle affiché est `Membre` ;
- avec un rôle libre défini pour cette commission.

Un adhérent ne peut être ajouté qu'une seule fois à une même commission. Il
peut toutefois participer à plusieurs commissions avec des rôles différents.
Retirer un adhérent d'une commission ne supprime pas sa fiche adhérent.

## API

- `GET /api/commissions`
- `POST /api/commissions`
- `GET /api/commissions/:id`
- `PATCH /api/commissions/:id`
- `POST /api/commissions/:id/members`
- `DELETE /api/commissions/:id/members/:memberId`
