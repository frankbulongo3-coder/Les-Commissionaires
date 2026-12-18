# Géographie complète de la RDC

L'application utilise la hiérarchie administrative complète de la République
démocratique du Congo pour localiser les biens et véhicules :

| Niveau | Contenu importé |
|---|---|
| Province | 26 provinces |
| Ville / Territoire | 179 entités (villes et territoires) |
| Commune / Secteur / Chefferie | 1 044 entités |
| Quartier / Groupement | 8 717 entités (y compris les quartiers urbains publiés comme localités) |

Les avenues, rues et parcelles ne figurent pas dans cette source administrative.
Elles sont saisies librement dans le champ **Avenue / Rue / Parcelle** des annonces.

## Source et attribution

Données : **RDC Localités (243Comunity)**

- Site : https://243comunity.github.io/rdc-localites/
- Dépôt : https://github.com/243Comunity/rdc-localites
- Licence des données : **CC BY 4.0** — attribution obligatoire à 243Comunity
- Licence du code de l'outil d'import : MIT

Les noms sont légèrement normalisés pour l'affichage (casse, accents) et les
identifiants de la plateforme sont préfixés. La source reste la référence pour
la structure et les libellés.

## Fichiers et fonctionnement

- `backend/data/drc-geography.json` : jeu de données complet, généré depuis les
  CSV publics de RDC Localités.
- `backend/src/utils/geographyProvisioning.ts` : migration unique qui ajoute les
  provinces, communes et quartiers à l'état existant, réutilise les
  identifiants des 15 villes déjà déployées et réaffecte les anciens quartiers
  présents dans les annonces vers les quartiers officiels correspondants.
- `scripts/import-drc-geography.js` : régénère `drc-geography.json` à partir de
  la source publique (`node scripts/import-drc-geography.js`).

La migration est repérée par `settings.geography_drc_v1_applied` et ne s'exécute
qu'une fois par base d'état. Pour la production, déployer
`backend/data/drc-geography.json` avec l'application et sauvegarder l'état
applicatif avant le redémarrage : l'état grandit d'environ 1,8 Mo.

## API de localisation

- `GET /api/v1/geography/provinces`
- `GET /api/v1/geography/cities` (filtres facultatifs `province_id`, `province`, `type`)
- `GET /api/v1/geography/communes` (filtre `city_id`) ou
  `GET /api/v1/geography/cities/:cityId/communes`
- `GET /api/v1/geography/cities/:cityId/neighborhoods?commune_id=...`

L'interface de publication enchaîne Province → Ville/Territoire → Commune →
Quartier puis Avenue. Les pages Immobilier et Automobile filtrent d'abord par
province puis par ville.
