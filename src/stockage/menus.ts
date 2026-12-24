import { RECETTES } from '../alimentation/base-recettes'
import type { BatchDuMenu, MenuSemaine, RepasPrincipal } from '../alimentation/menu'
import { estJourIso } from '../dates'
import type { Base } from './base'
import { MAGASIN_MENUS, MAGASIN_REPAS_HORS_PLAN } from './schema'

/** Tous les Menus de la semaine, proposés et validés, du plus ancien au plus récent ; les illisibles sont ignorés. */
export async function lireMenus(db: Base): Promise<MenuSemaine[]> {
  return (await db.getAll(MAGASIN_MENUS)).filter(estMenu)
}

/**
 * Garde la proposition en cours, ou la valide si elle porte `valideLe`.
 * Un Menu validé est figé : l'enregistrer à nouveau est refusé.
 */
export async function enregistrerMenu(db: Base, menu: MenuSemaine): Promise<void> {
  const tx = db.transaction(MAGASIN_MENUS, 'readwrite')
  const existant: unknown = await tx.store.get(menu.dateCourses)
  if (estMenu(existant) && existant.valideLe !== undefined) {
    await tx.done
    throw new Error(`Le Menu du ${menu.dateCourses} est déjà validé : il ne change plus.`)
  }
  await tx.store.put(menu)
  await tx.done
}

/** Les Repas hors plan déclarés, dans l'ordre des jours. */
export async function lireRepasHorsPlan(db: Base): Promise<RepasPrincipal[]> {
  return (await db.getAll(MAGASIN_REPAS_HORS_PLAN)).filter(estRepas)
}

/** Déclare ce Repas principal hors plan, ou annule cette déclaration. */
export async function declarerRepasHorsPlan(db: Base, { date, moment }: RepasPrincipal, horsPlan: boolean): Promise<void> {
  if (horsPlan) await db.put(MAGASIN_REPAS_HORS_PLAN, { date, moment })
  else await db.delete(MAGASIN_REPAS_HORS_PLAN, [date, moment])
}

function estObjet(valeur: unknown): valeur is Record<string, unknown> {
  return typeof valeur === 'object' && valeur !== null
}

function estRepas(valeur: unknown): valeur is RepasPrincipal {
  return estObjet(valeur) && estJourIso(valeur.date) && (valeur.moment === 'dejeuner' || valeur.moment === 'diner')
}

/** Un Batch d'une Recette connue, avec une option valable pour chacun de ses Légumes variables. */
function estBatch(valeur: unknown): valeur is BatchDuMenu {
  if (!estObjet(valeur)) return false
  const { legumes, repas, portions, dateLimiteCuisson } = valeur
  const recette = RECETTES.find((r) => r.id === valeur.recette)
  return (
    recette !== undefined &&
    Array.isArray(legumes) &&
    legumes.length === recette.legumesVariables.length &&
    recette.legumesVariables.every((e, i) => e.options.includes(legumes[i])) &&
    Array.isArray(repas) &&
    repas.length > 0 &&
    repas.every(estRepas) &&
    Number.isInteger(portions) &&
    estJourIso(dateLimiteCuisson)
  )
}

function estMenu(valeur: unknown): valeur is MenuSemaine {
  return (
    estObjet(valeur) &&
    estJourIso(valeur.dateCourses) &&
    estJourIso(valeur.jusquau) &&
    Array.isArray(valeur.batchs) &&
    valeur.batchs.every(estBatch) &&
    Array.isArray(valeur.repasNonCouverts) &&
    valeur.repasNonCouverts.every(estRepas) &&
    Array.isArray(valeur.refusees) &&
    typeof valeur.empreinte === 'string' &&
    (valeur.valideLe === undefined || typeof valeur.valideLe === 'string')
  )
}
