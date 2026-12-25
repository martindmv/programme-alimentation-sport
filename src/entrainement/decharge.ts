import { joursEntre, type JourIso } from '../dates'
import { EXERCICES, type IdExercice } from './catalogue-exercices'
import type { SeanceSuivie } from './deroule'
import type { Fourchette } from './exercices'
import { hausseChargeKg, historiqueExercice, stagnation, type ObjectifExercice } from './progression'

/**
 * Décharge : une semaine allégée, déclenchée après un certain temps
 * d'entraînement ou quand un exercice ne progresse plus. Elle commence avec la
 * première Séance qui suit son déclenchement et dure 7 jours. Les Séances
 * retiennent leur motif : la Décharge en cours se lit dans l'historique.
 */
export const DECHARGE = {
  apresSemaines: 7,
  apresStagnations: 3,
  dureeJours: 7,
  partCharge: 0.9,
} as const

/** Après deux semaines sans Séance, le repos a déjà eu lieu : le compte repart de zéro. */
export const PAUSE_JOURS = 14

export type MotifDecharge = { type: 'periode' } | { type: 'stagnation'; exercice: IdExercice }

/** Le motif de Décharge d'une Séance commencée ce jour-là, s'il y en a un. `faites` : les Séances terminées, dans l'ordre. */
export function dechargeDuJour(faites: readonly SeanceSuivie[], jour: JourIso): MotifDecharge | undefined {
  const derniere = faites.at(-1)
  if (!derniere) return undefined

  if (derniere.decharge) {
    const debut = faites[faites.findLastIndex((s) => !s.decharge) + 1]!
    return joursEntre(debut.jour, jour) < DECHARGE.dureeJours ? derniere.decharge : undefined
  }

  const cycle = cycleEnCours(faites, jour)
  const [premiere] = cycle
  if (!premiere) return undefined
  if (joursEntre(premiere.jour, jour) >= DECHARGE.apresSemaines * 7) return { type: 'periode' }

  const exercices = new Set(cycle.flatMap((s) => s.exercices.map((e) => e.exercice)))
  for (const exercice of exercices) {
    if (stagnation(exercice, historiqueExercice(cycle, exercice)) >= DECHARGE.apresStagnations) {
      return { type: 'stagnation', exercice }
    }
  }
  return undefined
}

/** Les Séances faites depuis la dernière Décharge ou la dernière longue pause. */
function cycleEnCours(faites: readonly SeanceSuivie[], jour: JourIso): readonly SeanceSuivie[] {
  let suivante = jour
  let debut = faites.length
  while (debut > 0) {
    const seance = faites[debut - 1]!
    if (seance.decharge || joursEntre(seance.jour, suivante) >= PAUSE_JOURS) break
    suivante = seance.jour
    debut--
  }
  return faites.slice(debut)
}

/** Une série de moins, en en gardant toujours une : 3 deviennent 2, 2 deviennent 1. */
export function seriesEnDecharge(series: number): number {
  return Math.max(1, series - 1)
}

/** L'objectif allégé : 90 % de la charge déjà tenue, sans la hausse prévue, et le bas de la fourchette, sans aller chercher de progression. */
export function objectifEnDecharge(id: IdExercice, { reps, chargeKg, hausse }: ObjectifExercice): ObjectifExercice {
  const basses: Fourchette = { min: reps.min, max: reps.min }
  const tenue = chargeKg !== undefined && hausse === 'charge' ? chargeKg - hausseChargeKg(id) : chargeKg
  return {
    reps: basses,
    ...(tenue !== undefined && { chargeKg: chargeEnDecharge(id, tenue) }),
    // Une charge volontairement légère ne peut pas servir de point de départ.
    calibrage: false,
    plafondAtteint: false,
  }
}

/** 90 % de la charge, arrondis à ce que le matériel permet : au kilo aux haltères et au sac, sinon à 2,5 kg. */
function chargeEnDecharge(id: IdExercice, chargeKg: number): number {
  const auKilo = EXERCICES[id].materiel.some((m) => m === 'halteres' || m === 'sac-a-dos')
  const pas = auKilo ? 1 : 2.5
  return Math.min(chargeKg, Math.round((chargeKg * DECHARGE.partCharge) / pas) * pas)
}
