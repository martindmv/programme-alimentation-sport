import { useLayoutEffect, useRef, useState } from 'preact/hooks'
import { joursEntre, versDate, type JourIso } from '../dates'
import { formaterJourAnnee, formaterNombre } from '../format'
import { majuscule } from '../profil/profil'
import { graduations, reperesDates } from './echelles'

export interface PointGraphique {
  jour: JourIso
  valeur: number
}

/** Un jour que l'on peut lire du doigt, au clavier ou dans le tableau des chiffres. */
export interface Lecture extends PointGraphique {
  /** « 71,8 kg » */
  libelle: string
  /** « Pesée : 71,5 kg » */
  precision?: string
}

interface PropsGraphique {
  /** Ce que montre le graphique, pour les lecteurs d'écran. */
  libelle: string
  /** L'unité des graduations : « kg »… */
  unite: string
  debut: JourIso
  fin: JourIso
  /** L'écart minimal montré en hauteur. */
  amplitude: number
  /** Chaque suite de points est reliée ; deux suites ne le sont pas entre elles. */
  lignes: readonly (readonly PointGraphique[])[]
  points: readonly (PointGraphique & { creux?: boolean })[]
  /** Des points discrets, derrière la ligne. */
  pointsDiscrets?: boolean
  /** Les jours à lire, dans l'ordre, chacun une fois ; au moins un. Le dernier est affiché d'abord. */
  lectures: readonly Lecture[]
}

const HAUTEUR = 220
const MARGE = { haut: 26, droite: 10, bas: 28, gauche: 38 }

/** Plus serrés, les points se chevauchent : la ligne se lit mieux sans eux. */
const ESPACE_POINTS_MIN = 9

/**
 * Une évolution dans le temps. Les chiffres d'un jour se lisent au-dessus, là
 * où le doigt ne les cache pas, en touchant ou en parcourant le graphique ;
 * tous sont aussi dans un tableau. Les graduations ne partent pas de zéro.
 */
export function Graphique(props: PropsGraphique) {
  const { libelle, unite, debut, fin, amplitude, lignes, points, pointsDiscrets = false, lectures } = props
  const cadre = useRef<HTMLDivElement>(null)
  const largeur = useLargeur(cadre)
  const [jourChoisi, setJourChoisi] = useState<JourIso | undefined>(undefined)

  // Le jour choisi peut avoir quitté le graphique (autre période) : on revient alors au dernier.
  const choisi = lectures.findIndex((l) => l.jour === jourChoisi)
  const indice = choisi === -1 ? lectures.length - 1 : choisi
  const lue = lectures[indice]!

  const valeurs = [...lignes.flat(), ...points].map((p) => p.valeur)
  const niveaux = graduations(Math.min(...valeurs), Math.max(...valeurs), amplitude)
  const [bas, haut] = [niveaux[0]!, niveaux.at(-1)!]
  const interieur = { largeur: Math.max(0, largeur - MARGE.gauche - MARGE.droite), hauteur: HAUTEUR - MARGE.haut - MARGE.bas }
  const x = (jour: JourIso) => MARGE.gauche + (joursEntre(debut, jour) / Math.max(1, joursEntre(debut, fin))) * interieur.largeur
  const y = (valeur: number) => MARGE.haut + (1 - (valeur - bas) / (haut - bas)) * interieur.hauteur
  const espace = interieur.largeur / points.length
  const rayon = pointsDiscrets ? borner(espace * 0.4, 1.5, 3) : 4
  const visibles = pointsDiscrets || espace >= ESPACE_POINTS_MIN ? points : points.filter((p) => p.creux)

  const choisirSous = (e: PointerEvent) => {
    const position = e.clientX - cadre.current!.getBoundingClientRect().left
    const ecart = (l: Lecture) => Math.abs(x(l.jour) - position)
    setJourChoisi(lectures.reduce((proche, l) => (ecart(l) <= ecart(proche) ? l : proche)).jour)
  }
  const parcourir = (e: KeyboardEvent) => {
    const cibles: Record<string, number> = {
      ArrowLeft: indice - 1,
      ArrowDown: indice - 1,
      ArrowRight: indice + 1,
      ArrowUp: indice + 1,
      Home: 0,
      End: lectures.length - 1,
    }
    const cible = cibles[e.key]
    if (cible === undefined) return
    e.preventDefault()
    setJourChoisi(lectures[borner(cible, 0, lectures.length - 1)]!.jour)
  }

  const date = majuscule(formaterJourAnnee(versDate(lue.jour)))
  return (
    <div class="graphique">
      <p class="lecture">
        <strong>{lue.libelle}</strong>
        {lue.precision && <span> {lue.precision}</span>}
        <span class="date">{date}</span>
      </p>
      <div
        ref={cadre}
        class="trace"
        role="slider"
        tabIndex={0}
        aria-label={libelle}
        aria-valuemin={0}
        aria-valuemax={lectures.length - 1}
        aria-valuenow={indice}
        aria-valuetext={[date, lue.libelle, lue.precision].filter(Boolean).join(', ')}
        onPointerDown={choisirSous}
        onPointerMove={choisirSous}
        onPointerLeave={(e) => e.pointerType === 'mouse' && setJourChoisi(undefined)}
        onKeyDown={parcourir}
      >
        {largeur > 0 && (
          <svg width={largeur} height={HAUTEUR} aria-hidden="true">
            <text class="unite" x={MARGE.gauche - 8} y={12} text-anchor="end">
              {unite}
            </text>
            {niveaux.map((n) => (
              <g key={n}>
                <line class="niveau" x1={MARGE.gauche} x2={largeur - MARGE.droite} y1={y(n)} y2={y(n)} />
                <text x={MARGE.gauche - 8} y={y(n)} dy="0.35em" text-anchor="end">
                  {formaterNombre(n, 2)}
                </text>
              </g>
            ))}
            {reperesDates(debut, fin).map((r) => {
              // Une date à la fin de l'axe se cale dessus au lieu de déborder.
              const auBord = x(r.jour) > largeur - 30
              return (
                <text
                  key={r.jour}
                  x={auBord ? largeur - MARGE.droite : x(r.jour)}
                  y={HAUTEUR - 6}
                  text-anchor={auBord ? 'end' : 'middle'}
                >
                  {r.libelle}
                </text>
              )
            })}
            <line class="repere" x1={x(lue.jour)} x2={x(lue.jour)} y1={MARGE.haut} y2={HAUTEUR - MARGE.bas} />
            {pointsDiscrets && <Points points={visibles} rayon={rayon} x={x} y={y} discrets />}
            {lignes.map(
              (ligne) =>
                ligne.length > 0 && (
                  <path
                    key={ligne[0]!.jour}
                    class="ligne"
                    // Un point seul se voit quand même : un trait de longueur nulle, aux bouts ronds.
                    d={`M${ligne.map((p) => `${x(p.jour).toFixed(1)} ${y(p.valeur).toFixed(1)}`).join('L')}${ligne.length === 1 ? 'h0' : ''}`}
                  />
                ),
            )}
            {!pointsDiscrets && <Points points={visibles} rayon={rayon} x={x} y={y} />}
            <circle class="lu" cx={x(lue.jour)} cy={y(lue.valeur)} r={5.5} />
          </svg>
        )}
      </div>
      <Chiffres libelle={libelle} lectures={lectures} />
    </div>
  )
}

function Points({
  points,
  rayon,
  x,
  y,
  discrets = false,
}: {
  points: PropsGraphique['points']
  rayon: number
  x: (jour: JourIso) => number
  y: (valeur: number) => number
  discrets?: boolean
}) {
  return (
    <g class={discrets ? 'points discrets' : 'points'}>
      {points.map((p, i) => (
        <circle key={i} class={p.creux ? 'creux' : undefined} cx={x(p.jour)} cy={y(p.valeur)} r={rayon} />
      ))}
    </g>
  )
}

/** Tous les chiffres du graphique, du plus récent au plus ancien ; écrits seulement une fois dépliés. */
function Chiffres({ libelle, lectures }: { libelle: string; lectures: readonly Lecture[] }) {
  const [ouvert, setOuvert] = useState(false)
  return (
    <details onToggle={(e) => setOuvert(e.currentTarget.open)}>
      <summary>Voir les chiffres</summary>
      {ouvert && (
        <div class="chiffres" role="region" aria-label={`Chiffres : ${libelle}`} tabIndex={0}>
          <dl>
            {lectures.toReversed().map((l, i) => (
              <div key={i}>
                <dt>{formaterJourAnnee(versDate(l.jour))}</dt>
                <dd>
                  {l.libelle}
                  {l.precision && <span class="discret"> {l.precision}</span>}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      )}
    </details>
  )
}

/** La largeur de l'élément en pixels, suivie quand l'écran tourne : les textes du graphique gardent leur taille. */
function useLargeur(element: { current: HTMLElement | null }): number {
  const [largeur, setLargeur] = useState(0)
  useLayoutEffect(() => {
    const cible = element.current
    if (!cible) return
    setLargeur(cible.clientWidth)
    const observateur = new ResizeObserver(() => setLargeur(cible.clientWidth))
    observateur.observe(cible)
    return () => observateur.disconnect()
  }, [element])
  return largeur
}

function borner(valeur: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, valeur))
}
