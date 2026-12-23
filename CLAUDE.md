## Agent skills

### Issue tracker

Issues are tracked in GitHub Issues, via the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

Default vocabulary: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.

## Design : « Jour de marché »

Sobre, chaleureuse, aérée : un étal de marché sur fond blanc, où la couleur vient des aliments. À suivre pour tout écran ou composant.

- **Variables** : couleurs, typographies, échelle, espacements et rayons sont dans `:root` de `src/styles.css`. Passe toujours par elles. Les composants de base sont dans `src/composants/` ; la vitrine `#/vitrine` (développement) les montre dans tous leurs états : réutilise-les avant d'en créer.
- **Rôle de chaque couleur** : basilic pour les actions ; jaune œuf pour le seul repère du prochain repas, jamais pour du texte ; tomate pour les erreurs et les actions destructrices ; encre douce pour le texte secondaire.
- **Aliments** : chaque aliment affiché porte sa `Pastille`, dont la couleur vient de `COULEURS_ALIMENTS` (`src/composants/pastille.tsx`). Un aliment sans couleur prend la pastille neutre hachurée ; ajoute-lui une couleur quand il est courant. La barre de calories est faite de segments aux couleurs des aliments mangés.
- **Structure** : sépare les sections par l'espace et un filet `--filet`, contenu aligné à gauche. Les surfaces pleines (`--pois-chiche`) restent rares : zones d'ajout, confirmations.
- **Typographies** : Bricolage Grotesque pour les titres et les grands chiffres, Hanken Grotesk pour le texte, chiffres en `tabular-nums`. Casse de phrase partout.
- **Bouton épais** : `BoutonMange` est réservé à l'action « Mangé ». Les autres actions utilisent `Bouton` et ses variantes.
- **Mouvement** : seulement en réponse à un geste (bouton qui s'enfonce, segment qui pousse dans la barre).
- **États** : tout écran qui charge, peut échouer ou n'a rien à montrer utilise `Chargement`, `Erreur` ou `EtatVide`. Le texte dit ce qui s'est passé et quoi faire, et propose l'action quand elle existe.
- **Mobile d'abord** (iPhone, PWA) : cibles d'au moins 44 px, saisies d'au moins 16 px (sinon Safari zoome). À partir de 900 px, la navigation passe en colonne à gauche et Aujourd'hui en deux colonnes.
- **Polices** : embarquées pour le hors-ligne, sous-ensemble latin seul, déclarées dans `src/polices.css`.
- **Écrans de développement** (`#/vitrine`, `#/exemple`) : rattache-les à `RENDUS_DEV` dans `src/app.tsx` pour que le build de production les retire.
