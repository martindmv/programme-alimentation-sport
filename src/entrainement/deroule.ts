import { versJour, type JourIso } from '../dates'
import type { LieuEntrainement } from '../profil/profil'
import { EXERCICES, type IdExercice } from './catalogue-exercices'
import { seriesEnDecharge, type MotifDecharge } from './decharge'
import { MOUVEMENTS, REPOS_S } from './exercices'
import { nomSeance, remplacerExercice, type IdSeance, type Seance } from './rotation'

/**
 * Déroulé d'une Séance : ce que l'on saisit pendant qu'on la fait, et ce qui en
 * reste dans l'historique une fois terminée. Chaque fonction rend une nouvelle
 * Séance suivie, à enregistrer telle quelle (voir stockage/seances.ts).
 */

export interface SerieFaite {
  /** Absente pour un exercice sans charge réglable. */
  chargeKg?: number
  /** Répétitions, par côté pour un exercice qui se fait un côté après l'autre. */
  reps: number
}

export interface ExerciceSuivi {
  exercice: IdExercice
  seriesPrevues: number
  series: readonly SerieFaite[]
}

export interface SeanceSuivie {
  /** Instant où elle a commencé, en ISO 8601 : son identifiant. */
  debut: string
  /** Le jour où elle a commencé, sur l'appareil. */
  jour: JourIso
  seance: IdSeance
  /** Présent quand la Séance est allégée. */
  decharge?: MotifDecharge
  exercices: readonly ExerciceSuivi[]
  /** Fin du repos en cours, en ISO 8601 : le minuteur survit ainsi à la fermeture de l'app. */
  finRepos?: string
  /** Instant où elle a été terminée ; absent tant qu'elle est en cours. */
  fin?: string
}

export function commencerSeance(seance: Seance, decharge: MotifDecharge | undefined, maintenant: Date): SeanceSuivie {
  return {
    debut: maintenant.toISOString(),
    jour: versJour(maintenant),
    seance: seance.id,
    ...(decharge && { decharge }),
    exercices: seance.exercices.map(({ exercice, series }) => ({
      exercice,
      seriesPrevues: decharge ? seriesEnDecharge(series) : series,
      series: [],
    })),
  }
}

export function estComplet({ series, seriesPrevues }: ExerciceSuivi): boolean {
  return series.length >= seriesPrevues
}

export function estToutFait(suivie: SeanceSuivie): boolean {
  return suivie.exercices.every(estComplet)
}

/** Le repos après une série de cet exercice, en secondes. */
export function reposApresSerieS(exercice: IdExercice): number {
  return REPOS_S[MOUVEMENTS[EXERCICES[exercice].mouvement].type]
}

/** Note une série de plus et lance le repos, sauf après la toute dernière. */
export function noterSerie(suivie: SeanceSuivie, exercice: IdExercice, serie: SerieFaite, maintenant: Date): SeanceSuivie {
  if (estComplet(exerciceSuivi(suivie, exercice))) throw new Error(`Toutes les séries de « ${exercice} » sont déjà faites.`)
  const suite = modifierSeries(sansRepos(suivie), exercice, (series) => [...series, serie])
  if (estToutFait(suite)) return suite
  const reposMs = reposApresSerieS(exercice) * 1000
  return { ...suite, finRepos: new Date(maintenant.getTime() + reposMs).toISOString() }
}

/** Retire la dernière série notée d'un exercice, pour la corriger. */
export function annulerDerniereSerie(suivie: SeanceSuivie, exercice: IdExercice): SeanceSuivie {
  return modifierSeries(sansRepos(suivie), exercice, (series) => series.slice(0, -1))
}

export function prolongerRepos(suivie: SeanceSuivie, secondes: number, maintenant: Date): SeanceSuivie {
  const depart = Math.max(suivie.finRepos ? Date.parse(suivie.finRepos) : 0, maintenant.getTime())
  return { ...suivie, finRepos: new Date(depart + secondes * 1000).toISOString() }
}

export function sansRepos({ finRepos: _, ...suivie }: SeanceSuivie): SeanceSuivie {
  return suivie
}

/** La Séance prévue que l'on est en train de suivre, avec les exercices déjà remplacés. */
export function seancePrevue({ seance, exercices }: SeanceSuivie): Seance {
  return {
    id: seance,
    nom: nomSeance(seance),
    exercices: exercices.map(({ exercice, seriesPrevues }) => ({ exercice, series: seriesPrevues })),
  }
}

/** Remplace un exercice pas encore commencé par l'une de ses Variantes. */
export function remplacerPendantSeance(
  suivie: SeanceSuivie,
  exercice: IdExercice,
  remplacant: IdExercice,
  lieu: LieuEntrainement,
): SeanceSuivie {
  const prevue = remplacerExercice(seancePrevue(suivie), exercice, remplacant, lieu)
  if (exerciceSuivi(suivie, exercice).series.length > 0) {
    throw new Error(`« ${EXERCICES[exercice].nom} » est commencé : il ne se remplace plus.`)
  }
  return { ...suivie, exercices: suivie.exercices.map((e, i) => ({ ...e, exercice: prevue.exercices[i]!.exercice })) }
}

/** Clôt la Séance. Les exercices sans aucune série ne laissent pas de trace dans l'historique. */
export function terminerSeance(suivie: SeanceSuivie, maintenant: Date): SeanceSuivie {
  const exercices = suivie.exercices.filter((e) => e.series.length > 0)
  if (exercices.length === 0) throw new Error('Une Séance sans aucune série ne peut pas être terminée.')
  return { ...sansRepos(suivie), exercices, fin: maintenant.toISOString() }
}

/** Les Séances terminées, de la plus ancienne à la plus récente. */
export function seancesFaites(seances: readonly SeanceSuivie[]): SeanceSuivie[] {
  return seances.filter((s) => s.fin !== undefined).sort((a, b) => (a.debut < b.debut ? -1 : 1))
}

export function seanceEnCours(seances: readonly SeanceSuivie[]): SeanceSuivie | undefined {
  return seances.find((s) => s.fin === undefined)
}

function exerciceSuivi(suivie: SeanceSuivie, exercice: IdExercice): ExerciceSuivi {
  const trouve = suivie.exercices.find((e) => e.exercice === exercice)
  if (!trouve) throw new Error(`« ${EXERCICES[exercice].nom} » n'est pas dans la Séance.`)
  return trouve
}

function modifierSeries(
  suivie: SeanceSuivie,
  exercice: IdExercice,
  modifier: (series: readonly SerieFaite[]) => readonly SerieFaite[],
): SeanceSuivie {
  exerciceSuivi(suivie, exercice)
  return {
    ...suivie,
    exercices: suivie.exercices.map((e) => (e.exercice === exercice ? { ...e, series: modifier(e.series) } : e)),
  }
}
