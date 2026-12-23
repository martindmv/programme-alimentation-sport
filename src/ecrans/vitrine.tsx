/**
 * Vitrine du design, en développement seulement (#/vitrine et #/exemple) :
 * les composants de base dans tous leurs états, et l'écran Aujourd'hui sur
 * une journée d'exemple, en attendant que le Menu produise les vraies journées.
 */
import { useState } from 'preact/hooks'
import type { Journee } from '../alimentation/journee'
import { BarreCalories } from '../composants/barre-calories'
import { Bouton, BoutonMange } from '../composants/bouton'
import { Champ } from '../composants/champ'
import { Chargement, EtatVide, Erreur } from '../composants/etats'
import { Pastille } from '../composants/pastille'
import type { Profil } from '../profil/profil'
import { Aujourdhui } from './aujourdhui'

const JOURNEE_EXEMPLE: Journee = {
  repas: [
    {
      id: 'petit-dej',
      moment: 'petit-dej',
      plat: 'Flocons d’avoine, lait, banane et beurre de cacahuète',
      mange: true,
      aliments: [
        { nom: 'Flocons d’avoine', quantite: '100 g', kcal: 375 },
        { nom: 'Lait demi-écrémé', quantite: '300 ml', kcal: 140 },
        { nom: 'Banane', quantite: '1 entière', kcal: 105 },
        { nom: 'Beurre de cacahuète', quantite: '30 g', kcal: 180 },
      ],
    },
    {
      id: 'dejeuner',
      moment: 'dejeuner',
      plat: 'Poulet, riz et poireaux',
      precision: 'portion 2 sur 4',
      mange: true,
      aliments: [
        { nom: 'Poulet', quantite: '180 g', kcal: 200 },
        { nom: 'Riz', quantite: '120 g', kcal: 425 },
        { nom: 'Poireaux', quantite: '150 g', kcal: 40 },
        { nom: 'Huile d’olive', quantite: '10 g', kcal: 90 },
      ],
    },
    {
      id: 'gouter',
      moment: 'gouter',
      plat: 'Skyr et fruit',
      mange: false,
      aliments: [
        { nom: 'Skyr', quantite: '300 g', kcal: 180 },
        { nom: 'Pomme', quantite: '1 entière', kcal: 80 },
      ],
    },
    {
      id: 'diner',
      moment: 'diner',
      plat: 'Poulet, riz et poireaux',
      precision: 'portion 3 sur 4',
      mange: false,
      aliments: [
        { nom: 'Poulet', quantite: '180 g', kcal: 200 },
        { nom: 'Riz', quantite: '120 g', kcal: 425 },
        { nom: 'Poireaux', quantite: '150 g', kcal: 40 },
        { nom: 'Huile d’olive', quantite: '10 g', kcal: 90 },
      ],
    },
    {
      id: 'collation',
      moment: 'collation',
      plat: 'Verre de lait et banane',
      precision: 'jour de tennis',
      mange: false,
      aliments: [
        { nom: 'Lait demi-écrémé', quantite: '250 ml', kcal: 115 },
        { nom: 'Banane', quantite: '1 entière', kcal: 105 },
      ],
    },
  ],
}

/** L'écran Aujourd'hui sur la journée d'exemple ; « Mangé » ne garde son état qu'en mémoire. */
export function AujourdhuiExemple({ profil }: { profil: Profil }) {
  const [journee, setJournee] = useState(JOURNEE_EXEMPLE)
  const cocher = (id: string, mange: boolean) =>
    setJournee((j) => ({ repas: j.repas.map((r) => (r.id === id ? { ...r, mange } : r)) }))
  return <Aujourdhui profil={profil} journee={journee} onMange={cocher} />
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

export function Vitrine() {
  const [mange, setMange] = useState(false)
  const [poids, setPoids] = useState('71,5')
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
          aliments={JOURNEE_EXEMPLE.repas[0]!.aliments
            .concat(JOURNEE_EXEMPLE.repas[1]!.aliments)
            .map((a, i) => ({ ...a, cle: String(i) }))}
        />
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
