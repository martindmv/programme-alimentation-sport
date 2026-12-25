import { ajouterJours, versDate, type JourIso } from '../dates'
import type { SportDeclare } from '../entrainement/jours-suggeres'
import type { Profil } from '../profil/profil'
import { planifierFormules, type FormuleDuJour } from './formules-du-jour'
import { recetteDuBatch, repasDeReference, type BatchSuivi, type Suivi } from './glissement'
import { additionnerValeurs } from './ingredients'
import { peutSeCuisinerLaVeille, type MenuSemaine } from './menu'
import { calculerObjectifNutritionnel } from './objectif'
import type { Recette } from './recettes'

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
  suivi,
  sports,
  jour,
}: {
  profil: Profil
  menus: readonly MenuSemaine[]
  suivi: Suivi
  sports: readonly SportDeclare[]
  jour: JourIso
}): FormuleDuJour | undefined {
  const duJour = sports.filter((s) => s.jour === jour)
  if (duJour.length === 0) return undefined
  const { dejeuner, diner } = repasDeReference(menus, suivi, jour)
  if (!dejeuner.portion || !diner.portion) return undefined
  return planifierFormules({
    objectif: calculerObjectifNutritionnel(profil),
    repasPrincipaux: additionnerValeurs(dejeuner.valeurs, diner.valeurs),
    formulesPreferees: profil.formulesPreferees,
    date: versDate(jour),
    sportAnnexe: nomsDesSports(duJour),
  }).formules.find((f) => f.sportAnnexe !== undefined)
}

export interface CuissonUnJourDeSport {
  recette: Recette
  /** Vrai si l'on peut le cuisiner la veille à la place. */
  laVeille: boolean
}

/**
 * Le conflit entre la Date limite de cuisson d'un Batch et un Sport annexe du
 * même jour ; undefined s'il n'y en a pas, ou si le Batch est déjà cuisiné. La
 * veille n'est conseillée que si elle n'est pas passée, n'a pas elle-même de
 * Sport annexe, et que les portions se gardent assez longtemps.
 */
export function cuissonUnJourDeSport(
  batch: BatchSuivi,
  menu: MenuSemaine,
  sports: readonly SportDeclare[],
  aujourdhui: JourIso,
): CuissonUnJourDeSport | undefined {
  const jour = batch.dateLimiteCuisson
  if (batch.cuisineLe !== undefined || batch.repas.length === 0) return undefined
  if (jour < aujourdhui || !sports.some((s) => s.jour === jour)) return undefined
  const veille = ajouterJours(jour, -1)
  return {
    recette: recetteDuBatch(batch),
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
