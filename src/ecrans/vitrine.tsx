/**
 * Vitrine du design, en développement seulement (#/vitrine et #/exemple) :
 * les composants de base dans tous leurs états, et l'écran Aujourd'hui sur
 * une journée d'exemple, sans Menu validé ni rien d'enregistré : un Batch de la
 * base et les Formules du Profil ajustées par formules-du-jour.ts.
 */
import { useMemo, useState } from 'preact/hooks'
import { RECETTES } from '../alimentation/base-recettes'
import { planifierFormules } from '../alimentation/formules-du-jour'
import { additionnerValeurs, type Mois } from '../alimentation/ingredients'
import { alimentsDePortion, composerJournee, type Journee } from '../alimentation/journee'
import { calculerObjectifNutritionnel } from '../alimentation/objectif'
import { optionsDeSaison, valeursParPortion } from '../alimentation/recettes'
import { BarreCalories } from '../composants/barre-calories'
import { Bouton, BoutonMange } from '../composants/bouton'
import { Champ } from '../composants/champ'
import { FicheConseil } from '../composants/fiche-conseil'
import { Graphique } from '../composants/graphique'
import { Chargement, EtatVide, Erreur } from '../composants/etats'
import { Pastille } from '../composants/pastille'
import { SaisiePoids } from '../composants/saisie-poids'
import { ajouterJours } from '../dates'
import { courbePoids, type Pesee } from '../profil/pesees'
import type { Profil } from '../profil/profil'
import { AujourdhuiVue } from './aujourdhui'
import { GraphiquePoids } from './progression'

/**
 * La journée d'exemple : deux portions d'un Batch de 4, avec le premier Légume
 * variable de saison, et les Formules du Profil ajustées pour aujourd'hui.
 * La Recette est cherchée ici, pas au chargement du module : le build de
 * production peut ainsi retirer la base de Recettes avec cet écran.
 */
function journeeExemple(profil: Profil, date: Date, sportAnnexe?: string): Journee {
  const batch = RECETTES.find((r) => r.id === 'poulet-riz-legume')!
  const mois = (date.getMonth() + 1) as Mois
  const legumes = batch.legumesVariables.map((e) => optionsDeSaison(e, mois)[0] ?? e.options[0]!)
  const portion = valeursParPortion(batch, legumes)
  const formules = planifierFormules({
    objectif: calculerObjectifNutritionnel(profil),
    repasPrincipaux: additionnerValeurs(portion, portion),
    formulesPreferees: profil.formulesPreferees,
    date,
    sportAnnexe,
  })
  const aliments = alimentsDePortion(batch, legumes)
  return composerJournee({
    dejeuner: { plat: batch.nom, precision: 'portion 2 sur 4', aliments },
    diner: { plat: batch.nom, precision: 'portion 3 sur 4', aliments },
    formules,
  })
}

/** L'écran Aujourd'hui sur la journée d'exemple ; « Mangé » ne garde son état qu'en mémoire. */
export function AujourdhuiExemple({ profil }: { profil: Profil }) {
  const sport = profil.sportsAnnexes[0]?.nom ?? 'tennis'
  const [jourDeSport, setJourDeSport] = useState(false)
  const [manges, setManges] = useState<ReadonlySet<string>>(new Set())
  const journee = useMemo(
    () => journeeExemple(profil, new Date(), jourDeSport ? sport : undefined),
    [profil, sport, jourDeSport],
  )
  const cocher = (id: string, mange: boolean) =>
    setManges((avant) => {
      const apres = new Set(avant)
      if (mange) apres.add(id)
      else apres.delete(id)
      return apres
    })
  return (
    <>
      <div class="choix exemple-sport">
        <label>
          <input type="checkbox" checked={jourDeSport} onChange={(e) => setJourDeSport(e.currentTarget.checked)} />
          <span>Jour de {sport} : une collation en plus</span>
        </label>
      </div>
      <AujourdhuiVue
        profil={profil}
        journee={{ ...journee, repas: journee.repas.map((r) => ({ ...r, mange: manges.has(r.id) })) }}
        onMange={(repas, mange) => cocher(repas.id, mange)}
      />
    </>
  )
}

const COULEURS = [
  ['--blanc', 'Fond'],
  ['--encre', 'Texte'],
  ['--encre-douce', 'Texte secondaire'],
  ['--filet', 'Filets, fil de la frise'],
  ['--pois-chiche', 'Surface rare, reste de la barre'],
  ['--basilic', 'Actions'],
  ['--basilic-pale', 'Action secondaire, onglet actif'],
  ['--jaune-oeuf', 'Repère du jour'],
  ['--tomate', 'Erreurs, actions destructrices'],
] as const

const ALIMENTS = [
  'Flocons d’avoine',
  'Lait',
  'Skyr',
  'Banane',
  'Pomme',
  'Beurre de cacahuète',
  'Poulet',
  'Saumon',
  'Riz',
  'Poireaux',
  'Œufs',
  'Fromage',
  'Huile d’olive',
  'Sauce soja',
]

/** Un petit-déjeuner et un déjeuner mangés, pour montrer la barre de calories. */
const ALIMENTS_BARRE: readonly (readonly [string, number])[] = [
  ['Flocons d’avoine', 375],
  ['Lait demi-écrémé', 140],
  ['Banane', 105],
  ['Beurre de cacahuète', 180],
  ['Poulet', 200],
  ['Riz', 425],
  ['Poireaux', 40],
  ['Huile d’olive', 90],
]

/**
 * 80 jours de Pesées, dont 12 jours d'oubli : la courbe s'interrompt. Une fonction,
 * comme chargesExemple : calculées au chargement du module, ces données resteraient
 * dans le build de production.
 */
function peseesExemple(): Pesee[] {
  return Array.from({ length: 80 }, (_, i) => ({
    jour: ajouterJours('2026-10-05', i),
    poidsKg: Math.round((70 + i * 0.03 + Math.sin(i * 2.4) * 0.5) * 10) / 10,
  })).filter((_, i) => i < 34 || i >= 46)
}

/** Un exercice qui progresse, avec une Décharge. */
function chargesExemple() {
  return [40, 40, 42.5, 42.5, 45, 47.5, 42.5, 47.5, 50].map((valeur, i) => ({
    jour: ajouterJours('2026-11-02', i * 6),
    valeur,
    creux: i === 6,
    libelle: `${String(valeur).replace('.', ',')} kg`,
    ...(i === 6 && { precision: 'en Décharge' }),
  }))
}

export function Vitrine() {
  const [mange, setMange] = useState(false)
  const [poids, setPoids] = useState('71,5')
  const [courbe] = useState(() => courbePoids(peseesExemple(), '2026-10-05', '2026-12-23'))
  const [charges] = useState(chargesExemple)
  return (
    <div class="vitrine">
      <section aria-labelledby="v-couleurs">
        <h2 id="v-couleurs">Couleurs</h2>
        <ul class="nuancier">
          {COULEURS.map(([variable, role]) => (
            <li key={variable}>
              <span class="echantillon" style={{ '--couleur': `var(${variable})` }} />
              <strong>{role}</strong>
              <code>{variable}</code>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="v-typo">
        <h2 id="v-typo">Typographies</h2>
        <div class="specimen">
          <h1>Aujourd’hui</h1>
          <h2>Objectif nutritionnel</h2>
          <h3>Déjeuner</h3>
          <div class="bilan-jour">
            <p class="total">
              <strong>2 800</strong> kcal par jour
            </p>
          </div>
          <p>
            Le texte courant est en Hanken Grotesk ; les titres et les grands chiffres en Bricolage Grotesque, dont
            la forme s’ajuste à la taille.
          </p>
          <p class="discret">Texte secondaire, pour les précisions.</p>
        </div>
      </section>

      <section aria-labelledby="v-boutons">
        <h2 id="v-boutons">Boutons</h2>
        <div class="rangee">
          <Bouton>Enregistrer</Bouton>
          <Bouton variante="secondaire">Rejouer le Questionnaire</Bouton>
          <Bouton variante="discret">Modifier</Bouton>
          <Bouton variante="danger">Remplacer mes données</Bouton>
        </div>
        <div class="rangee">
          <Bouton enCours>Export en cours</Bouton>
          <Bouton disabled>Indisponible</Bouton>
        </div>
        <p class="discret">Le bouton épais est réservé à « Mangé » : il s’enfonce et reste enfoncé.</p>
        <div class="rangee">
          <BoutonMange mange={mange} repas="goûter" onChange={setMange} />
          <BoutonMange mange repas="petit-déjeuner" compact onChange={() => {}} />
        </div>
      </section>

      <section aria-labelledby="v-champs">
        <h2 id="v-champs">Champs</h2>
        <div class="rangee">
          <Champ
            libelle="Poids"
            aide="Le matin, à jeun, après être passé aux toilettes."
            unite="kg"
            inputMode="decimal"
            value={poids}
            onChange={setPoids}
          />
          <Champ
            libelle="Taille"
            unite="cm"
            inputMode="numeric"
            value="18"
            erreur="Indiquez une taille entre 120 et 230 cm."
          />
          <SaisiePoids libelle="Nouvelle Pesée" onEnregistrer={async () => undefined} />
          <SaisiePoids
            libelle="Pesée à corriger"
            poidsKg={71.5}
            onEnregistrer={async () => undefined}
            onAnnuler={() => undefined}
          />
        </div>
      </section>

      <section aria-labelledby="v-pastilles">
        <h2 id="v-pastilles">Pastilles d’aliments</h2>
        <ul class="aliments">
          {ALIMENTS.map((nom) => (
            <li key={nom}>
              <Pastille aliment={nom} />
              {nom}
            </li>
          ))}
        </ul>
        <p class="discret">Huile d’olive et sauce soja n’ont pas de couleur définie : elles prennent la pastille neutre.</p>
        <BarreCalories
          objectifKcal={2800}
          aliments={ALIMENTS_BARRE.map(([nom, kcal], i) => ({ nom, quantite: '', kcal, cle: String(i) }))}
        />
      </section>

      <section aria-labelledby="v-graphiques">
        <h2 id="v-graphiques">Graphiques</h2>
        <GraphiquePoids courbe={courbe} debut="2026-10-05" fin="2026-12-23" />
        <Graphique
          libelle="Charge, exemple"
          unite="kg"
          debut="2026-11-02"
          fin="2026-12-23"
          amplitude={5}
          lignes={[charges.filter((p) => !p.creux)]}
          points={charges}
          lectures={charges}
        />
      </section>

      <section aria-labelledby="v-fiches">
        <h2 id="v-fiches">Fiches conseils</h2>
        <FicheConseil titre="Hydratation : 1,5 à 2 L d’eau par jour" source="ANSES">
          <p>Un ou deux paragraphes courts, lus là où ils servent. La source reste sans lien.</p>
        </FicheConseil>
      </section>

      <section aria-labelledby="v-etats">
        <h2 id="v-etats">États</h2>
        <EtatVide titre="Pas encore de repas pour aujourd’hui" action={<Bouton>Préparer la semaine</Bouton>}>
          Vos repas de la journée s’afficheront ici dès que le Menu de la semaine sera prêt.
        </EtatVide>
        <Chargement />
        <Erreur titre="Les données de l’appareil n’ont pas pu être lues" action={<Bouton>Réessayer</Bouton>}>
          Réessayez. Si le problème continue, fermez complètement l’app puis rouvrez-la.
        </Erreur>
      </section>
    </div>
  )
}
