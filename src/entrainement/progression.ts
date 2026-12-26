import type { JourIso } from '../dates'
import { EXERCICES, type IdExercice } from './catalogue-exercices'
import type { ExerciceSuivi, SeanceSuivie, SerieFaite } from './deroule'
import { MOUVEMENTS, REPETITIONS, type Fourchette, type Materiel, type TypeMouvement } from './exercices'

/**
 * Double progression : on gagne d'abord des répétitions, puis de la charge.
 *
 * - Charge réglable : quand le haut de la fourchette est atteint à toutes les
 *   séries, la charge monte et l'on repart du bas de la fourchette.
 * - Sans charge réglable (poids du corps, élastique…) : c'est la fourchette qui
 *   monte, jusqu'à un plafond au-delà duquel il faut un exercice plus dur.
 *
 * Tout se recalcule depuis l'historique des Séances : rien d'autre n'est stocké.
 * Les Séances de Décharge, volontairement légères, n'entrent pas dans le calcul.
 */

const MATERIELS_CHARGEABLES: readonly Materiel[] = ['barre', 'machine', 'poulie', 'halteres', 'sac-a-dos']

/** Vrai si la charge se choisit en kg ; les bouteilles d'eau et les élastiques n'offrent pas assez de crans. */
export function aChargeReglable(id: IdExercice): boolean {
  return EXERCICES[id].materiel.some((m) => MATERIELS_CHARGEABLES.includes(m))
}

export const HAUSSE_CHARGE_KG = { haut: 2.5, bas: 5 } as const

/** De combien la charge monte : plus pour le bas du corps, dont les muscles sont plus forts. */
export function hausseChargeKg(id: IdExercice): number {
  return MOUVEMENTS[EXERCICES[id].mouvement].groupes[0] === 'jambes' ? HAUSSE_CHARGE_KG.bas : HAUSSE_CHARGE_KG.haut
}

/** Sans charge réglable : de combien monte la fourchette, et jusqu'où. */
export const HAUSSE_REPETITIONS = 2
export const PLAFOND_REPETITIONS: Readonly<Record<TypeMouvement, number>> = { polyarticulaire: 20, isolation: 25 }

export interface ExecutionPassee extends ExerciceSuivi {
  jour: JourIso
  decharge: boolean
}

/** Toutes les fois où l'exercice a été fait, de la plus ancienne à la plus récente. `faites` est déjà dans l'ordre. */
export function historiqueExercice(faites: readonly SeanceSuivie[], id: IdExercice): ExecutionPassee[] {
  return faites.flatMap((s) =>
    s.exercices
      .filter((e) => e.exercice === id && e.series.length > 0)
      .map((e) => ({ ...e, jour: s.jour, decharge: s.decharge !== undefined })),
  )
}

/** La charge à retenir : celle de la dernière série, la plus représentative après un Calibrage par paliers. */
export function chargeRetenue({ series }: Pick<ExerciceSuivi, 'series'>): number | undefined {
  return series.at(-1)?.chargeKg
}

/** Les exercices déjà faits, le plus récemment pratiqué en premier. `faites` : dans l'ordre. */
export function exercicesPratiques(faites: readonly SeanceSuivie[]): IdExercice[] {
  return [
    ...new Set(faites.toReversed().flatMap((s) => s.exercices.filter((e) => e.series.length > 0).map((e) => e.exercice))),
  ]
}

export interface PointProgression {
  jour: JourIso
  /** La charge retenue, en kg ; sans charge réglable, les répétitions tenues à toutes les séries. */
  valeur: number
  decharge: boolean
}

/**
 * Ce qui progresse à cet exercice, d'une exécution à l'autre : la charge ou, sans charge
 * réglable, les répétitions. Un point par jour : celui de la dernière exécution.
 */
export function courbeExercice(faites: readonly SeanceSuivie[], id: IdExercice): PointProgression[] {
  const reglable = aChargeReglable(id)
  const points = new Map<JourIso, PointProgression>()
  for (const execution of historiqueExercice(faites, id)) {
    const { jour, decharge } = execution
    const valeur = reglable ? chargeRetenue(execution) : repetitionsTenues(execution)
    if (valeur !== undefined) points.set(jour, { jour, valeur, decharge })
  }
  return [...points.values()]
}

/** Les répétitions tenues à toutes les séries : celles de la plus faible. */
function repetitionsTenues({ series }: Pick<ExerciceSuivi, 'series'>): number {
  return Math.min(...series.map((s) => s.reps))
}

/** Toutes les séries prévues sont faites, à la charge retenue au moins, avec `reps` répétitions au moins. */
function atteintPartout(execution: ExerciceSuivi, reps: number): boolean {
  const charge = chargeRetenue(execution) ?? 0
  return (
    execution.series.length >= execution.seriesPrevues &&
    execution.series.every((s) => s.reps >= reps && (s.chargeKg ?? 0) >= charge)
  )
}

export interface ObjectifExercice {
  reps: Fourchette
  /** Absente sans charge réglable, ou tant que le Calibrage n'a pas fixé de charge. */
  chargeKg?: number
  /** Première exécution : elle sert à fixer le point de départ. */
  calibrage: boolean
  /** Ce qui vient de monter grâce à la dernière exécution. */
  hausse?: 'charge' | 'repetitions'
  /** Sans charge réglable : le plafond de répétitions est atteint, il faut un exercice plus dur. */
  plafondAtteint: boolean
}

/** Ce qu'il faut viser la prochaine fois, hors Décharge. `faites` : les Séances terminées, dans l'ordre. */
export function objectifExercice(id: IdExercice, faites: readonly SeanceSuivie[]): ObjectifExercice {
  const executions = historiqueExercice(faites, id).filter((e) => !e.decharge)
  const { type } = MOUVEMENTS[EXERCICES[id].mouvement]
  const depart = REPETITIONS[type]
  const derniere = executions.at(-1)
  if (!derniere) return { reps: depart, calibrage: true, plafondAtteint: false }

  if (aChargeReglable(id)) {
    const charge = chargeRetenue(derniere) ?? 0
    const monte = atteintPartout(derniere, depart.max)
    return {
      reps: depart,
      chargeKg: monte ? charge + hausseChargeKg(id) : charge,
      calibrage: false,
      ...(monte && { hausse: 'charge' }),
      plafondAtteint: false,
    }
  }

  const plafond = PLAFOND_REPETITIONS[type]
  let reps = depart
  let monte = false
  for (const execution of executions) {
    const avant = reps
    if (atteintPartout(execution, reps.max)) reps = fourchetteSuivante(reps, execution, plafond)
    monte = reps.max > avant.max
  }
  return {
    reps,
    calibrage: false,
    ...(monte && { hausse: 'repetitions' }),
    plafondAtteint: atteintPartout(derniere, plafond),
  }
}

/** Monte d'un cran au-dessus de ce qui vient d'être tenu à toutes les séries, sans dépasser le plafond. */
function fourchetteSuivante({ min, max }: Fourchette, execution: ExerciceSuivi, plafond: number): Fourchette {
  const tenu = repetitionsTenues(execution)
  const nouveauMax = Math.min(plafond, Math.max(max, tenu) + HAUSSE_REPETITIONS)
  return { min: nouveauMax - (max - min), max: nouveauMax }
}

/**
 * Combien de fois de suite l'exercice n'a plus progressé, d'après ces
 * exécutions (hors Décharge, dans l'ordre). Progresser, c'est battre sa
 * meilleure exécution : plus de charge, ou plus de répétitions à charge égale.
 * Tenir le maximum demandé à toutes les séries n'est jamais une stagnation.
 */
export function stagnation(id: IdExercice, executions: readonly ExerciceSuivi[]): number {
  const { type } = MOUVEMENTS[EXERCICES[id].mouvement]
  const maximum = aChargeReglable(id) ? REPETITIONS[type].max : PLAFOND_REPETITIONS[type]
  let meilleure: ExerciceSuivi | undefined
  let suite = 0
  for (const execution of executions) {
    if (!meilleure || depasse(execution, meilleure)) {
      meilleure = execution
      suite = 0
    } else if (atteintPartout(execution, maximum)) {
      suite = 0
    } else {
      suite++
    }
  }
  return suite
}

function depasse(execution: ExerciceSuivi, reference: ExerciceSuivi): boolean {
  const charge = chargeRetenue(execution) ?? 0
  const chargeReference = chargeRetenue(reference) ?? 0
  if (charge !== chargeReference) return charge > chargeReference
  // Le nombre de séries prévues change d'une Séance à l'autre : on ne compare que celles faites des deux côtés.
  const communes = Math.min(execution.series.length, reference.series.length)
  const total = (series: readonly SerieFaite[]) => series.slice(0, communes).reduce((somme, s) => somme + s.reps, 0)
  return total(execution.series) > total(reference.series)
}
