import { ajouterJours, joursEntre, versDate, type JourIso } from '../dates'
import type { SportDeclare } from '../entrainement/jours-suggeres'
import type { Profil } from '../profil/profil'
import { INGREDIENTS, type IdIngredient } from './catalogue-ingredients'
import { planifierFormules } from './formules-du-jour'
import {
  menuDuRepas,
  portionDuRepas,
  recetteDuBatch,
  repasDeReference,
  suivreMenus,
  surplusDuBatch,
  type BatchSuivi,
  type MenuSuivi,
  type RepasMange,
  type Suivi,
  type Surplus,
} from './glissement'
import { additionnerValeurs } from './ingredients'
import { cuissonUnJourDeSport, nomsDesSports, type CuissonUnJourDeSport } from './jour-de-sport'
import { alimentsDePortion, composerJournee, type Journee, type RepasDuJour, type RepasPrincipalServi } from './journee'
import { conservationJours } from './liste-de-courses'
import { memeRepas, type MenuSemaine, type MomentPrincipal, type RepasPrincipal } from './menu'
import { calculerObjectifNutritionnel } from './objectif'
import type { QuantiteIngredient, Recette } from './recettes'

/**
 * Ce que l'écran Aujourd'hui montre d'un jour, à partir des Menus validés et
 * de ce qui a été déclaré : les repas, et ce qu'il y a à faire en cuisine.
 */

/** Les repas du jour : portions de Batch après glissement, et Formules. */
export function journeeDuJour({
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
}): Journee {
  const suivis = suivreMenus(menus, suivi)
  const reference = repasDeReference(menus, suivi, jour)
  const sportsDuJour = sports.filter((s) => s.jour === jour)
  const formules = planifierFormules({
    objectif: calculerObjectifNutritionnel(profil),
    repasPrincipaux: additionnerValeurs(reference.dejeuner.valeurs, reference.diner.valeurs),
    formulesPreferees: profil.formulesPreferees,
    date: versDate(jour),
    ...(sportsDuJour.length > 0 && { sportAnnexe: nomsDesSports(sportsDuJour) }),
  })

  const servi = (moment: MomentPrincipal): RepasPrincipalServi => {
    const repas = { date: jour, moment }
    if (suivi.repasHorsPlan.some((r) => memeRepas(r, repas))) return SANS_PORTION['hors-plan']
    const portion = portionDuRepas(suivis, repas)
    if (!portion) return SANS_PORTION[menuDuRepas(menus, repas) ? 'sans-batch' : 'sans-menu']
    const { recette, legumes, precision } = portion
    return {
      plat: recette.nom,
      precision,
      aliments: alimentsDePortion(recette, legumes),
      recette: recette.id,
    }
  }
  const prevue = composerJournee({ dejeuner: servi('dejeuner'), diner: servi('diner'), formules })

  // Un repas mangé reste tel qu'il a été mangé, même si le Profil, un sport ou un glissement change le reste du jour.
  const manges = suivi.manges.filter((m) => m.date === jour)
  const repas = prevue.repas.map((r) => {
    const mange = r.sansPortion === 'hors-plan' ? undefined : manges.find((m) => m.id === r.id)
    if (!mange) return r
    // Seul le numéro de la portion suit : une déclaration après coup peut l'avoir changé.
    const memePortion = r.recette !== undefined && r.recette === mange.recette
    return { ...versRepasDuJour(mange), ...(memePortion && { precision: r.precision }) }
  })
  // Une collation mangée que le jour ne prévoit plus.
  const enPlus = manges.filter((m) => !prevue.repas.some((r) => r.id === m.id)).map(versRepasDuJour)

  const nonCompte = repas
    .filter((r) => r.sansPortion !== undefined)
    .reduce((somme, r) => somme + reference[r.moment as MomentPrincipal].valeurs.kcal, 0)
  return { repas: [...repas, ...enPlus], cibleKcal: Math.round(formules.cibleKcal - nonCompte) }
}

const SANS_PORTION = {
  'hors-plan': { plat: 'Repas hors plan', aliments: [], sansPortion: 'hors-plan' },
  'sans-batch': { plat: 'Pas de Batch prévu', aliments: [], sansPortion: 'sans-batch' },
  'sans-menu': { plat: 'Pas de Batch prévu', aliments: [], sansPortion: 'sans-menu' },
} as const satisfies Record<string, RepasPrincipalServi>

/** Ce que l'on garde d'un repas coché « Mangé » ce jour-là. */
export function versRepasMange({ mange: _, sansPortion: __, ...repas }: RepasDuJour, date: JourIso): RepasMange {
  return { date, ...repas }
}

function versRepasDuJour({ date: _, ...repas }: RepasMange): RepasDuJour {
  return { ...repas, mange: true }
}

// ———————————————————— En cuisine ————————————————————

export interface BatchACuisiner {
  menu: MenuSuivi
  batch: BatchSuivi
  recette: Recette
  /** Vrai s'il vient d'être déclaré cuisiné aujourd'hui. */
  fait: boolean
  sport?: CuissonUnJourDeSport
}

/** Les Batchs dont la Date limite de cuisson est aujourd'hui ou demain, et ceux cuisinés aujourd'hui. */
export function batchsACuisiner(
  suivis: readonly MenuSuivi[],
  sports: readonly SportDeclare[],
  aujourdhui: JourIso,
): BatchACuisiner[] {
  const demain = ajouterJours(aujourdhui, 1)
  return suivis
    // Avant les courses, il n'y a rien à cuisiner.
    .filter((menu) => menu.dateCourses <= aujourdhui)
    .flatMap((menu) => menu.batchs.map((batch) => ({ menu, batch })))
    .filter(({ batch }) =>
      batch.cuisineLe === undefined
        ? batch.dateLimiteCuisson === aujourdhui || batch.dateLimiteCuisson === demain
        : batch.cuisineLe === aujourdhui,
    )
    .map(({ menu, batch }) => ({
      menu,
      batch,
      recette: recetteDuBatch(batch),
      fait: batch.cuisineLe !== undefined,
      sport: cuissonUnJourDeSport(batch, menu, sports, aujourdhui),
    }))
}

export interface ADecongeler {
  recette: Recette
  ingredients: QuantiteIngredient[]
}

/**
 * La viande et le poisson crus que la Liste de courses a fait congeler, à
 * sortir la veille de la cuisson ; un jour plus tôt si un Sport annexe fait
 * conseiller de cuisiner avant la Date limite.
 */
export function aSortirDuCongelateur(
  menus: readonly MenuSemaine[],
  suivis: readonly MenuSuivi[],
  sports: readonly SportDeclare[],
  aujourdhui: JourIso,
  congelateur: boolean,
): ADecongeler[] {
  if (!congelateur) return []
  const demain = ajouterJours(aujourdhui, 1)
  return suivis.flatMap((menu) => {
    const fige = menus.find((m) => m.dateCourses === menu.dateCourses)!
    return menu.batchs.flatMap((batch, i) => {
      if (batch.cuisineLe !== undefined) return []
      const limite = batch.dateLimiteCuisson
      const plutotLaVeille = cuissonUnJourDeSport(batch, menu, sports, aujourdhui)?.laVeille === true
      if (limite !== demain && !(plutotLaVeille && ajouterJours(limite, -1) === demain)) return []
      // Congelé en rentrant des courses, donc d'après la Date limite du Menu figé.
      const attente = joursEntre(menu.dateCourses, fige.batchs[i]!.dateLimiteCuisson)
      const recette = recetteDuBatch(batch)
      const ingredients = recette.ingredients
        .filter((q) => attente > conservationJours(INGREDIENTS[q.ingredient]))
        .map((q) => ({ ingredient: q.ingredient as IdIngredient, g: q.g * batch.portions }))
      return ingredients.length > 0 ? [{ recette, ingredients }] : []
    })
  })
}

export interface PortionsADecongeler {
  recette: Recette
  /** Les repas de demain qu'elles couvrent, un par portion. */
  repas: RepasPrincipal[]
}

/** Les portions de la Réserve à passer au frigo aujourd'hui, la veille de leurs repas. */
export function portionsADecongeler(suivis: readonly MenuSuivi[], aujourdhui: JourIso): PortionsADecongeler[] {
  const demain = ajouterJours(aujourdhui, 1)
  return suivis
    .flatMap((m) => m.reserve)
    .map((portions) => ({ recette: recetteDuBatch(portions), repas: portions.repas.filter((r) => r.date === demain) }))
    .filter(({ repas }) => repas.length > 0)
}

export interface PortionsEnTrop extends Surplus {
  /** Le jour des courses du Menu d'où vient le Batch. */
  dateCourses: JourIso
  batch: BatchSuivi
  recette: Recette
}

/** Les portions déjà cuisinées qui n'auront pas de repas à temps, tant qu'on peut encore les congeler ou les manger. */
export function portionsEnTrop(suivis: readonly MenuSuivi[], aujourdhui: JourIso, congelateur: boolean): PortionsEnTrop[] {
  return suivis
    .flatMap(({ dateCourses, batchs }) => batchs.map((batch) => ({ dateCourses, batch })))
    // Sans déclaration, un Batch est supposé cuisiné le jour de sa Date limite.
    .filter(({ batch }) => batch.cuisineLe !== undefined || batch.dateLimiteCuisson < aujourdhui)
    .flatMap(({ dateCourses, batch }) => {
      const surplus = surplusDuBatch(batch, congelateur)
      return surplus && aujourdhui <= surplus.jusquau
        ? [{ dateCourses, batch, recette: recetteDuBatch(batch), ...surplus }]
        : []
    })
}
