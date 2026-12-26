import { RECETTES } from '../alimentation/base-recettes'
import type { BatchDuMenu, MenuSemaine, PortionsDeReserve, RepasPrincipal } from '../alimentation/menu'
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

function estObjet(valeur: unknown): valeur is Record<string, unknown> {
  return typeof valeur === 'object' && valeur !== null
}

export function estRepas(valeur: unknown): valeur is RepasPrincipal {
  return estObjet(valeur) && estJourIso(valeur.date) && (valeur.moment === 'dejeuner' || valeur.moment === 'diner')
}

/** Une Recette connue, avec une option valable pour chacun de ses Légumes variables. */
export function estRecetteChoisie(valeur: unknown): boolean {
  if (!estObjet(valeur)) return false
  const { legumes } = valeur
  const recette = RECETTES.find((r) => r.id === valeur.recette)
  return (
    recette !== undefined &&
    Array.isArray(legumes) &&
    legumes.length === recette.legumesVariables.length &&
    recette.legumesVariables.every((e, i) => e.options.includes(legumes[i]))
  )
}

const aDesRepas = ({ repas }: Record<string, unknown>) =>
  Array.isArray(repas) && repas.length > 0 && repas.every(estRepas)

function estBatch(valeur: unknown): valeur is BatchDuMenu {
  return (
    estObjet(valeur) &&
    estRecetteChoisie(valeur) &&
    aDesRepas(valeur) &&
    Number.isInteger(valeur.portions) &&
    estJourIso(valeur.dateLimiteCuisson)
  )
}

function estPortionsDeReserve(valeur: unknown): valeur is PortionsDeReserve {
  return estObjet(valeur) && estRecetteChoisie(valeur) && aDesRepas(valeur) && typeof valeur.lot === 'string'
}

function estMenu(valeur: unknown): valeur is MenuSemaine {
  return (
    estObjet(valeur) &&
    estJourIso(valeur.dateCourses) &&
    estJourIso(valeur.jusquau) &&
    Array.isArray(valeur.batchs) &&
    valeur.batchs.every(estBatch) &&
    (valeur.reserve === undefined || (Array.isArray(valeur.reserve) && valeur.reserve.every(estPortionsDeReserve))) &&
    (valeur.lotsGardes === undefined || Array.isArray(valeur.lotsGardes)) &&
    Array.isArray(valeur.repasNonCouverts) &&
    valeur.repasNonCouverts.every(estRepas) &&
    Array.isArray(valeur.refusees) &&
    typeof valeur.empreinte === 'string' &&
    (valeur.valideLe === undefined || typeof valeur.valideLe === 'string') &&
    (valeur.objectif === undefined || estObjectif(valeur.objectif))
  )
}

function estObjectif(valeur: unknown): boolean {
  return estObjet(valeur) && Number.isFinite(valeur.calories) && Number.isFinite(valeur.proteinesG)
}
