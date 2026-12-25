import type { JourIso } from '../dates'
import type { IdExercice } from '../entrainement/catalogue-exercices'
import type { ExerciceSuivi, SeanceSuivie } from '../entrainement/deroule'

/** Un exercice fait à charge constante : `fait('squat-barre', 40, [10, 9, 8])` ; `null` sans charge réglable. */
export function fait(
  exercice: IdExercice,
  chargeKg: number | null,
  reps: readonly number[],
  seriesPrevues = reps.length,
): ExerciceSuivi {
  return { exercice, seriesPrevues, series: reps.map((r) => (chargeKg === null ? { reps: r } : { chargeKg, reps: r })) }
}

/** Une Séance terminée ce jour-là. */
export function seanceFaite(
  jour: JourIso,
  exercices: readonly ExerciceSuivi[],
  reste: Partial<SeanceSuivie> = {},
): SeanceSuivie {
  return {
    debut: `${jour}T17:00:00.000Z`,
    jour,
    seance: 'full-body-a',
    exercices,
    fin: `${jour}T18:00:00.000Z`,
    ...reste,
  }
}
