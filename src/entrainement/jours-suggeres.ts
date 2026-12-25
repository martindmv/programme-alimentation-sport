import { ajouterJours, joursEntre, type JourIso } from '../dates'
import type { Profil, SeancesParSemaine } from '../profil/profil'
import type { SeanceSuivie } from './deroule'
import { construireRotation, groupesSollicites, prochaineSeance, type Seance } from './rotation'

/**
 * Les jours suggérés pour la Prochaine Séance et les suivantes. Rien n'est
 * stocké : ils se recalculent depuis les Séances faites et les Sports annexes
 * déclarés, donc à chaque déclaration.
 *
 * 1. Les Séances s'étalent sur la semaine, sans jours fixes : voir RYTHMES.
 * 2. Pas de Séance qui sollicite les jambes la veille ni le jour d'un Sport
 *    annexe. La règle est stricte : la Séance est reportée au premier jour
 *    libre, même lointain, et les suivantes avec elle ; la Rotation garde son
 *    ordre.
 */

/** Un Sport annexe déclaré pour un jour. */
export interface SportDeclare {
  jour: JourIso
  /** Le nom du sport, tel que dans le Profil. */
  sport: string
}

/** Dans l'ordre des jours, puis des noms : l'ordre où le stockage les rend aussi. */
export function comparerSports(a: SportDeclare, b: SportDeclare): number {
  const [cleA, cleB] = [`${a.jour} ${a.sport}`, `${b.jour} ${b.sport}`]
  return cleA < cleB ? -1 : cleA > cleB ? 1 : 0
}

interface Rythme {
  /** Le nombre de jours, au moins, d'une Séance à la suivante : 2 laisse un jour de repos. */
  ecartMin: number
  /** Le nombre de jours d'entraînement d'affilée, au plus. */
  affileeMax: number
}

/** En plus de ne jamais dépasser le nombre de Séances par semaine sur 7 jours glissants. */
export const RYTHMES: Readonly<Record<SeancesParSemaine, Rythme>> = {
  2: { ecartMin: 3, affileeMax: 1 },
  3: { ecartMin: 2, affileeMax: 1 },
  4: { ecartMin: 1, affileeMax: 2 },
  5: { ecartMin: 1, affileeMax: 3 },
}

export interface SeanceSuggeree {
  seance: Seance
  jour: JourIso
  /** Les Sports annexes sans lesquels elle aurait été suggérée plus tôt, dans l'ordre des jours. */
  repousseePar: readonly SportDeclare[]
}

/** Les Sports annexes qui interdisent cette Séance ce jour-là, parce qu'elle sollicite les jambes. */
export function sportsGenants(seance: Seance, jour: JourIso, sports: readonly SportDeclare[]): SportDeclare[] {
  if (!groupesSollicites(seance).has('jambes')) return []
  const lendemain = ajouterJours(jour, 1)
  return sports.filter((s) => s.jour === jour || s.jour === lendemain)
}

/** Une Rotation entière à partir de la Prochaine Séance, avec le jour suggéré de chacune. `faites` : les Séances terminées, dans l'ordre. */
export function suggererJours({
  profil,
  faites,
  sports,
  aujourdhui,
}: {
  profil: Pick<Profil, 'seancesParSemaine' | 'lieuEntrainement'>
  faites: readonly SeanceSuivie[]
  sports: readonly SportDeclare[]
  aujourdhui: JourIso
}): SeanceSuggeree[] {
  const rotation = construireRotation(profil)
  const joursPris = faites.map((s) => s.jour)
  const suggestions: SeanceSuggeree[] = []
  let seance = prochaineSeance(rotation, faites.at(-1)?.seance)
  while (suggestions.length < rotation.length) {
    const repousseePar = new Set<SportDeclare>()
    let jour = aujourdhui
    // Les sports déclarés sont en nombre fini : un jour libre finit toujours par arriver.
    for (; ; jour = ajouterJours(jour, 1)) {
      if (!respecteRythme(jour, joursPris, profil.seancesParSemaine)) continue
      const genants = sportsGenants(seance, jour, sports)
      if (genants.length === 0) break
      for (const sport of genants) repousseePar.add(sport)
    }
    suggestions.push({ seance, jour, repousseePar: [...repousseePar].sort(comparerSports) })
    joursPris.push(jour)
    seance = prochaineSeance(rotation, seance.id)
  }
  return suggestions
}

function respecteRythme(jour: JourIso, joursPris: readonly JourIso[], parSemaine: SeancesParSemaine): boolean {
  const { ecartMin, affileeMax } = RYTHMES[parSemaine]
  const ecarts = joursPris.map((pris) => joursEntre(pris, jour))
  if (ecarts.some((e) => e < ecartMin)) return false
  if (ecarts.filter((e) => e < 7).length >= parSemaine) return false
  let affilee = 0
  while (ecarts.includes(affilee + 1)) affilee++
  return affilee < affileeMax
}
