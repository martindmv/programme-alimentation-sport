# Programme alimentation & sport

PWA personnelle de prise de masse : Séances, Repas principaux, Liste de courses et suivi. Vocabulaire dans [GLOSSARY.md](GLOSSARY.md), décisions dans [docs/adr/](docs/adr/).

App en ligne : https://martindmv.github.io/programme-alimentation-sport/ (déployée à chaque push sur `main`).

## Développement

Node 24 (voir `.nvmrc`).

```sh
npm install
npm run dev        # serveur de développement (sans service worker)
npm test           # tests (Vitest)
npm run build      # vérification des types + build de production dans dist/
npm run preview    # sert dist/ avec le service worker, pour tester le hors-ligne
npm run icones     # régénère les icônes depuis public/favicon.svg
```

## Données

### Ingrédients et Recettes

Les ingrédients (`src/alimentation/catalogue-ingredients.ts`) et les Recettes (`src/alimentation/base-recettes.ts`) s'écrivent à la main. Leurs valeurs nutritionnelles et leurs mois de saison, eux, sont générés et ne se modifient jamais à la main :

- `src/alimentation/ciqual.ts` : les aliments de la table Ciqual de l'ANSES utilisés par le catalogue (ADR 0002). Après avoir ajouté un ingrédient ou changé un code Ciqual, téléchargez la table au format XML ([data.gouv.fr](https://www.data.gouv.fr/fr/datasets/table-de-composition-nutritionnelle-des-aliments-ciqual/)), décompressez-la et lancez `npm run extraire-ciqual -- <dossier>`.
- `src/alimentation/calendrier-ademe.ts` : le calendrier des fruits et légumes de saison de l'ADEME, regénéré par `npm run extraire-saisons`.

`npm run verifier` contrôle la base : références valides, Batch d'au moins 3 portions, au moins 35 g de protéines par portion quel que soit le Légume variable. Les tests le lancent aussi.

### Exercices et Rotation

La bibliothèque d'exercices (`src/entrainement/catalogue-exercices.ts`) et les modèles de Séances (`src/entrainement/rotation.ts`) s'écrivent à la main. Au sein d'un mouvement, l'ordre du catalogue est celui de préférence : ajouter un exercice à la fin de son mouvement, et ne jamais changer un identifiant publié. Les tests vérifient chaque combinaison nombre de Séances × Lieu d'entraînement : exercices faisables, environ 60 minutes, un remplaçant pour chaque exercice.

### Stockage

Tout est stocké dans IndexedDB, sur l'appareil (ADR 0001). Pour ajouter des données persistées, ajouter une migration en fin de liste dans `src/stockage/schema.ts` : l'export et l'import JSON (Réglages → Sauvegarde) couvrent automatiquement tous les magasins. Les valeurs stockées doivent survivre à un aller-retour JSON (dates en chaînes ISO).
