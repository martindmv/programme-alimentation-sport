import { useMemo, useState } from 'preact/hooks'
import { Graphique, type Lecture } from '../composants/graphique'
import { ajouterJours, type JourIso } from '../dates'
import { EXERCICES, type IdExercice } from '../entrainement/catalogue-exercices'
import type { SeanceSuivie } from '../entrainement/deroule'
import { libelleCharge } from '../entrainement/libelles'
import { aChargeReglable, courbeExercice, exercicesPratiques } from '../entrainement/progression'
import { formaterNombre } from '../format'
import { courbePoids, type CourbePoids, type Pesee } from '../profil/pesees'

/** Ce que montrent les graphiques, en jours jusqu'à aujourd'hui. */
const PERIODES = {
  trimestre: { libelle: '3 mois', jours: 91 },
  annee: { libelle: '1 an', jours: 365 },
  tout: { libelle: 'Tout', jours: Infinity },
} as const
type Periode = keyof typeof PERIODES

/** Un graphique couvre au moins ces jours : les premières données n'en occupent pas toute la largeur. */
const JOURS_MIN = 28

/** Les graphiques du poids et des charges, sur une même période. */
export function Progression({
  pesees,
  faites,
  aujourdhui,
}: {
  /** Dans l'ordre des jours. */
  pesees: readonly Pesee[]
  /** Les Séances terminées, dans l'ordre. */
  faites: readonly SeanceSuivie[]
  aujourdhui: JourIso
}) {
  const [periode, setPeriode] = useState<Periode>('trimestre')
  const premier = [pesees[0]?.jour, faites[0]?.jour].filter((j) => j !== undefined).sort()[0]
  // Tant que tout tient dans la plus courte période, il n'y a rien à choisir.
  const choix = premier !== undefined && premier < debutPeriode('trimestre', aujourdhui, premier)
  const debut = premier === undefined ? aujourdhui : debutPeriode(choix ? periode : 'trimestre', aujourdhui, premier)

  return (
    <section class="progression" aria-labelledby="titre-progression">
      <h2 id="titre-progression">Progression</h2>
      {choix && (
        <fieldset class="choix choix-periode">
          <legend class="visuellement-cache">Période des graphiques</legend>
          {(Object.keys(PERIODES) as Periode[]).map((cle) => (
            <label key={cle}>
              <input type="radio" name="periode" checked={cle === periode} onChange={() => setPeriode(cle)} />
              <span>{PERIODES[cle].libelle}</span>
            </label>
          ))}
        </fieldset>
      )}
      <Poids pesees={pesees} debut={debut} aujourdhui={aujourdhui} />
      <Charges faites={faites} debut={debut} aujourdhui={aujourdhui} />
    </section>
  )
}

function debutPeriode(periode: Periode, aujourdhui: JourIso, premier: JourIso): JourIso {
  const { jours } = PERIODES[periode]
  return jours === Infinity ? premier : ajouterJours(aujourdhui, 1 - jours)
}

/** Le premier jour du graphique : celui des premières données de la période, avec JOURS_MIN jours au moins. */
function debutAxe(premier: JourIso, aujourdhui: JourIso): JourIso {
  const auPlusTard = ajouterJours(aujourdhui, 1 - JOURS_MIN)
  return premier < auPlusTard ? premier : auPlusTard
}

function Poids({ pesees, debut, aujourdhui }: { pesees: readonly Pesee[]; debut: JourIso; aujourdhui: JourIso }) {
  const courbe = useMemo(() => courbePoids(pesees, debut, aujourdhui), [pesees, debut, aujourdhui])
  const premier = [courbe.pesees[0]?.jour, courbe.tendance[0]?.[0]?.jour].filter((j) => j !== undefined).sort()[0]
  return (
    <div class="courbe">
      <h3>Poids</h3>
      {premier === undefined ? (
        <p class="discret">
          {pesees.length === 0
            ? 'La courbe commence à votre première Pesée.'
            : 'Aucune Pesée sur cette période.'}
        </p>
      ) : (
        <GraphiquePoids courbe={courbe} debut={debutAxe(premier, aujourdhui)} fin={aujourdhui} />
      )}
    </div>
  )
}

/** Le Poids tendance en ligne, les Pesées en points derrière. `courbe` : au moins une Pesée ou un jour de tendance. */
export function GraphiquePoids({ courbe, debut, fin }: { courbe: CourbePoids; debut: JourIso; fin: JourIso }) {
  const { lignes, points, lectures } = useMemo(() => {
    const versPoint = ({ jour, poidsKg }: Pesee) => ({ jour, valeur: poidsKg })
    const parJour = new Map<JourIso, { tendance?: number; pesee?: number }>()
    for (const p of courbe.pesees) parJour.set(p.jour, { pesee: p.poidsKg })
    for (const t of courbe.tendance.flat()) parJour.set(t.jour, { ...parJour.get(t.jour), tendance: t.poidsKg })
    const kg = (poids: number) => `${formaterNombre(poids, 1)} kg`
    const lectures = [...parJour]
      .sort(([a], [b]) => (a < b ? -1 : 1))
      .map(
        ([jour, { tendance, pesee }]): Lecture =>
          tendance === undefined
            ? { jour, valeur: pesee!, libelle: kg(pesee!), precision: 'à la Pesée' }
            : {
                jour,
                valeur: tendance,
                libelle: kg(tendance),
                precision: pesee === undefined ? 'de tendance' : `de tendance, ${kg(pesee)} à la Pesée`,
              },
      )
    return { lignes: courbe.tendance.map((s) => s.map(versPoint)), points: courbe.pesees.map(versPoint), lectures }
  }, [courbe])
  return (
    <>
      <ul class="legende">
        {lignes.length > 0 && (
          <li>
            <span class="cle ligne" /> Poids tendance
          </li>
        )}
        <li>
          <span class="cle point" /> Pesées
        </li>
      </ul>
      <Graphique
        libelle="Poids tendance et Pesées"
        unite="kg"
        debut={debut}
        fin={fin}
        amplitude={2}
        lignes={lignes}
        points={points}
        pointsDiscrets
        lectures={lectures}
      />
    </>
  )
}

function Charges({
  faites,
  debut,
  aujourdhui,
}: {
  faites: readonly SeanceSuivie[]
  debut: JourIso
  aujourdhui: JourIso
}) {
  const [choisi, setChoisi] = useState<IdExercice | undefined>(undefined)
  const surPeriode = useMemo(() => faites.filter((s) => debut <= s.jour && s.jour <= aujourdhui), [faites, debut, aujourdhui])
  const exercices = useMemo(() => exercicesPratiques(surPeriode), [surPeriode])
  // L'exercice choisi peut n'avoir pas été fait sur une période plus courte ; il revient avec la plus longue.
  const exercice = choisi !== undefined && exercices.includes(choisi) ? choisi : exercices[0]
  return (
    <div class="courbe">
      <h3>Charges par exercice</h3>
      {exercice === undefined ? (
        <p class="discret">
          {faites.length === 0
            ? 'Vos charges s’afficheront ici, exercice par exercice, après la première Séance.'
            : 'Aucune Séance sur cette période.'}
        </p>
      ) : (
        <>
          <select
            aria-label="Exercice"
            value={exercice}
            onChange={(e) => setChoisi(e.currentTarget.value as IdExercice)}
          >
            {exercices.map((id) => (
              <option key={id} value={id}>
                {EXERCICES[id].nom}
              </option>
            ))}
          </select>
          <GraphiqueExercice key={exercice} exercice={exercice} faites={surPeriode} aujourdhui={aujourdhui} />
        </>
      )}
    </div>
  )
}

function GraphiqueExercice({
  exercice,
  faites,
  aujourdhui,
}: {
  exercice: IdExercice
  faites: readonly SeanceSuivie[]
  aujourdhui: JourIso
}) {
  const reglable = aChargeReglable(exercice)
  const points = useMemo(() => courbeExercice(faites, exercice), [faites, exercice])
  if (points.length === 0) return <p class="discret">Aucune charge notée pour cet exercice sur cette période.</p>

  const decharges = points.some((p) => p.decharge)
  return (
    <>
      <p class="discret">
        {reglable
          ? 'La charge de la dernière série, à chaque Séance.'
          : 'Sans charge réglable : les répétitions tenues à toutes les séries, à chaque Séance.'}
      </p>
      {decharges && (
        <ul class="legende">
          <li>
            <span class="cle rond" /> Séance
          </li>
          <li>
            <span class="cle rond creux" /> Décharge, volontairement légère
          </li>
        </ul>
      )}
      <Graphique
        libelle={`${reglable ? 'Charge' : 'Répétitions'} : ${EXERCICES[exercice].nom}`}
        unite={reglable ? 'kg' : 'rép.'}
        debut={debutAxe(points[0]!.jour, aujourdhui)}
        fin={aujourdhui}
        amplitude={reglable ? 5 : 4}
        lignes={[points.filter((p) => !p.decharge)]}
        points={points.map((p) => ({ ...p, creux: p.decharge }))}
        lectures={points.map((p) => ({
          ...p,
          libelle: reglable ? libelleCharge(p.valeur) : `${p.valeur} répétition${p.valeur > 1 ? 's' : ''}`,
          ...(p.decharge && { precision: 'en Décharge' }),
        }))}
      />
    </>
  )
}
