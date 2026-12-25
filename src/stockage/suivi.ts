import { MOMENTS_REPAS, type AlimentServi } from '../alimentation/journee'
import type { Cuisson, RepasMange, Suivi } from '../alimentation/glissement'
import type { RepasPrincipal } from '../alimentation/menu'
import { estJourIso } from '../dates'
import type { Base } from './base'
import { lireRepasHorsPlan } from './menus'
import { MAGASIN_CUISSONS, MAGASIN_REPAS_HORS_PLAN, MAGASIN_REPAS_MANGES } from './schema'

/** Tout ce qui a été déclaré au fil des jours ; les enregistrements illisibles sont ignorés. */
export async function lireSuivi(db: Base): Promise<Suivi> {
  const [repasHorsPlan, manges, cuissons] = await Promise.all([
    lireRepasHorsPlan(db),
    db.getAll(MAGASIN_REPAS_MANGES),
    db.getAll(MAGASIN_CUISSONS),
  ])
  return { repasHorsPlan, manges: manges.filter(estRepasMange), cuissons: cuissons.filter(estCuisson) }
}

/**
 * Déclare ce Repas principal hors plan, ou annule cette déclaration ; hors
 * plan, il n'est plus « Mangé ». `cuissons` : celles à noter en même temps,
 * données par declarerHorsPlan. Tout est écrit, ou rien.
 */
export async function declarerRepasHorsPlan(
  db: Base,
  { date, moment }: RepasPrincipal,
  horsPlan: boolean,
  cuissons: readonly Cuisson[] = [],
): Promise<void> {
  const tx = db.transaction([MAGASIN_REPAS_HORS_PLAN, MAGASIN_REPAS_MANGES, MAGASIN_CUISSONS], 'readwrite')
  const horsPlans = tx.objectStore(MAGASIN_REPAS_HORS_PLAN)
  await Promise.all([
    horsPlan ? horsPlans.put({ date, moment }) : horsPlans.delete([date, moment]),
    ...(horsPlan ? [tx.objectStore(MAGASIN_REPAS_MANGES).delete([date, moment])] : []),
    ...cuissons.map((c) => tx.objectStore(MAGASIN_CUISSONS).put(c)),
    tx.done,
  ])
}

/** Garde ce repas tel qu'il a été mangé, ou l'oublie. */
export async function noterRepasMange(db: Base, repas: RepasMange, mange: boolean): Promise<void> {
  if (mange) await db.put(MAGASIN_REPAS_MANGES, repas)
  else await db.delete(MAGASIN_REPAS_MANGES, [repas.date, repas.id])
}

/** Note que ce Batch a été cuisiné, ou annule cette déclaration. */
export async function noterCuisson(db: Base, cuisson: Cuisson, cuisine: boolean): Promise<void> {
  if (cuisine) await db.put(MAGASIN_CUISSONS, cuisson)
  else await db.delete(MAGASIN_CUISSONS, [cuisson.dateCourses, cuisson.recette])
}

function estObjet(valeur: unknown): valeur is Record<string, unknown> {
  return typeof valeur === 'object' && valeur !== null
}

function estAliment(valeur: unknown): valeur is AlimentServi {
  return (
    estObjet(valeur) &&
    typeof valeur.nom === 'string' &&
    typeof valeur.quantite === 'string' &&
    typeof valeur.kcal === 'number' &&
    Number.isFinite(valeur.kcal)
  )
}

function estRepasMange(valeur: unknown): valeur is RepasMange {
  return (
    estObjet(valeur) &&
    estJourIso(valeur.date) &&
    typeof valeur.id === 'string' &&
    typeof valeur.moment === 'string' &&
    Object.hasOwn(MOMENTS_REPAS, valeur.moment) &&
    typeof valeur.plat === 'string' &&
    (valeur.precision === undefined || typeof valeur.precision === 'string') &&
    (valeur.recette === undefined || typeof valeur.recette === 'string') &&
    Array.isArray(valeur.aliments) &&
    valeur.aliments.every(estAliment)
  )
}

function estCuisson(valeur: unknown): valeur is Cuisson {
  return (
    estObjet(valeur) && estJourIso(valeur.dateCourses) && typeof valeur.recette === 'string' && estJourIso(valeur.jour)
  )
}
