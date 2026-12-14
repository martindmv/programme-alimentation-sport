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

Tout est stocké dans IndexedDB, sur l'appareil (ADR 0001). Pour ajouter des données persistées, ajouter une migration en fin de liste dans `src/stockage/schema.ts` : l'export et l'import JSON (Réglages → Sauvegarde) couvrent automatiquement tous les magasins. Les valeurs stockées doivent survivre à un aller-retour JSON (dates en chaînes ISO).
