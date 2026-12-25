import { ajouterJours, versDate, type JourIso } from '../dates'
import type { SportDeclare } from '../entrainement/jours-suggeres'
import type { Profil } from '../profil/profil'
import { RECETTES } from './base-recettes'
import { planifierFormules, type FormuleDuJour } from './formules-du-jour'
import { additionnerValeurs, type ValeursNutritionnelles } from './ingredients'
import { peutSeCuisinerLaVeille, type BatchDuMenu, type MenuSemaine } from './menu'
import { calculerObjectifNutritionnel } from './objectif'
import { valeursParPortion, type Recette } from './recettes'

/**
 * Ce qu'un Sport annexe déclaré change côté alimentation : une collation en
 * plus ce jour-là, et une alerte s'il tombe sur une Date limite de cuisson.
 */

/** Le nom des sports d'une journée, pour sa collation : « foot et tennis ». */
export function nomsDesSports(sports: readonly SportDeclare[]): string {
  return new Intl.ListFormat('fr-FR').format(sports.map((s) => s.sport))
}

/**
 * La collation en plus d'un jour de Sport annexe, une seule même avec deux
 * sports. undefined si les Menus validés ne couvrent pas le déjeuner et le
 * dîner : ses quantités dépendent de tout ce que l'on mange ce jour-là.
 */
export function collationDeSport({
  profil,
  menus,
  sports,
  jour,
}: {
  profil: Profil
  menus: readonly MenuSemaine[]
  sports: readonly SportDeclare[]
  jour: JourIso
}): FormuleDuJour | undefined {
  const duJour = sports.filter((s) => s.jour === jour)
  const repasPrincipaux = valeursDesRepasPrincipaux(menus, jour)
  if (duJour.length === 0 || !repasPrincipaux) return undefined
  return planifierFormules({
    objectif: calculerObjectifNutritionnel(profil),
    repasPrincipaux,
    formulesPreferees: profil.formulesPreferees,
    date: versDate(jour),
    sportAnnexe: nomsDesSports(duJour),
  }).formules.find((f) => f.sportAnnexe !== undefined)
}

/** Ce qu'apportent le déjeuner et le dîner de ce jour ; undefined si l'un des deux n'est pas une portion d'un Menu validé. */
function valeursDesRepasPrincipaux(menus: readonly MenuSemaine[], jour: JourIso): ValeursNutritionnelles | undefined {
  const batchs = menus.filter((m) => m.valideLe !== undefined).flatMap((m) => m.batchs)
  const portion = (moment: 'dejeuner' | 'diner') => {
    const batch = batchs.find((b) => b.repas.some((r) => r.date === jour && r.moment === moment))
    return batch && valeursParPortion(recetteDe(batch), batch.legumes)
  }
  const dejeuner = portion('dejeuner')
  const diner = portion('diner')
  return dejeuner && diner && additionnerValeurs(dejeuner, diner)
}

export interface CuissonUnJourDeSport {
  recette: Recette
  /** Vrai si l'on peut le cuisiner la veille à la place. */
  laVeille: boolean
}

/**
 * Le conflit entre la Date limite de cuisson d'un Batch et un Sport annexe du
 * même jour ; undefined s'il n'y en a pas. La veille n'est conseillée que si
 * elle n'est pas passée, n'a pas elle-même de Sport annexe, et que les portions
 * se gardent assez longtemps.
 */
export function cuissonUnJourDeSport(
  batch: BatchDuMenu,
  menu: MenuSemaine,
  sports: readonly SportDeclare[],
  aujourdhui: JourIso,
): CuissonUnJourDeSport | undefined {
  const jour = batch.dateLimiteCuisson
  if (jour < aujourdhui || !sports.some((s) => s.jour === jour)) return undefined
  const veille = ajouterJours(jour, -1)
  return {
    recette: recetteDe(batch),
    laVeille: veille >= aujourdhui && !sports.some((s) => s.jour === veille) && peutSeCuisinerLaVeille(batch, menu),
  }
}

/** Les Batchs des Menus validés dont la Date limite de cuisson tombe ce jour de Sport annexe. */
export function cuissonsDuJour(
  menus: readonly MenuSemaine[],
  jour: JourIso,
  sports: readonly SportDeclare[],
  aujourdhui: JourIso,
): CuissonUnJourDeSport[] {
  return menus
    .filter((m) => m.valideLe !== undefined)
    .flatMap((m) => m.batchs.filter((b) => b.dateLimiteCuisson === jour).map((b) => cuissonUnJourDeSport(b, m, sports, aujourdhui)))
    .filter((c) => c !== undefined)
}

/** Que faire d'un Batch à cuisiner un jour de Sport annexe. */
export function conseilCuisson(laVeille: boolean): string {
  return laVeille ? 'Cuisinez plutôt la veille.' : 'Prévoyez de cuisiner avant ou après le sport.'
}

function recetteDe(batch: BatchDuMenu): Recette {
  return RECETTES.find((r) => r.id === batch.recette)!
}
