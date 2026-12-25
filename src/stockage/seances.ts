import { estJourIso } from '../dates'
import { estIdExercice } from '../entrainement/catalogue-exercices'
import type { ExerciceSuivi, SeanceSuivie, SerieFaite } from '../entrainement/deroule'
import type { MotifDecharge } from '../entrainement/decharge'
import { estIdSeance } from '../entrainement/rotation'
import type { Base } from './base'
import { MAGASIN_SEANCES } from './schema'

/** Toutes les Séances, en cours et terminées, de la plus ancienne à la plus récente ; les illisibles sont ignorées. */
export async function lireSeances(db: Base): Promise<SeanceSuivie[]> {
  return (await db.getAll(MAGASIN_SEANCES)).filter(estSeance)
}

/** Garde la Séance dans son état actuel ; à appeler après chaque série, l'app pouvant être fermée à tout moment. */
export async function enregistrerSeance(db: Base, seance: SeanceSuivie): Promise<void> {
  await db.put(MAGASIN_SEANCES, seance)
}

/** Efface une Séance abandonnée. */
export async function supprimerSeance(db: Base, { debut }: Pick<SeanceSuivie, 'debut'>): Promise<void> {
  await db.delete(MAGASIN_SEANCES, debut)
}

function estObjet(valeur: unknown): valeur is Record<string, unknown> {
  return typeof valeur === 'object' && valeur !== null
}

function estInstant(valeur: unknown): valeur is string {
  return typeof valeur === 'string' && !Number.isNaN(Date.parse(valeur))
}

function estSerie(valeur: unknown): valeur is SerieFaite {
  return (
    estObjet(valeur) &&
    Number.isInteger(valeur.reps) &&
    (valeur.chargeKg === undefined || (typeof valeur.chargeKg === 'number' && Number.isFinite(valeur.chargeKg)))
  )
}

function estExercice(valeur: unknown): valeur is ExerciceSuivi {
  return (
    estObjet(valeur) &&
    typeof valeur.exercice === 'string' &&
    estIdExercice(valeur.exercice) &&
    Number.isInteger(valeur.seriesPrevues) &&
    Array.isArray(valeur.series) &&
    valeur.series.every(estSerie)
  )
}

function estMotif(valeur: unknown): valeur is MotifDecharge {
  if (!estObjet(valeur)) return false
  return (
    valeur.type === 'periode' ||
    (valeur.type === 'stagnation' && typeof valeur.exercice === 'string' && estIdExercice(valeur.exercice))
  )
}

function estSeance(valeur: unknown): valeur is SeanceSuivie {
  return (
    estObjet(valeur) &&
    estInstant(valeur.debut) &&
    estJourIso(valeur.jour) &&
    typeof valeur.seance === 'string' &&
    estIdSeance(valeur.seance) &&
    (valeur.decharge === undefined || estMotif(valeur.decharge)) &&
    Array.isArray(valeur.exercices) &&
    valeur.exercices.every(estExercice) &&
    (valeur.finRepos === undefined || estInstant(valeur.finRepos)) &&
    (valeur.fin === undefined || estInstant(valeur.fin))
  )
}
