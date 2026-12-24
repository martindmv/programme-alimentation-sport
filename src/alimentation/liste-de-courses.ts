import { ajouterJours, joursEntre, versDate, type JourIso } from '../dates'
import type { Profil } from '../profil/profil'
import { formaterNombre } from '../format'
import { RECETTES } from './base-recettes'
import { INGREDIENTS, type IdIngredient } from './catalogue-ingredients'
import { enGrammes } from './formules'
import { planifierFormules, type MomentFormuleDuJour } from './formules-du-jour'
import {
  RAYONS,
  VALEURS_NULLES,
  additionnerValeurs,
  type Ingredient,
  type Rayon,
  type UniteAchat,
  type ValeursNutritionnelles,
} from './ingredients'
import { FRAIS_MAX_JOURS, memeRepas, type BatchDuMenu, type MenuSemaine, type MomentPrincipal } from './menu'
import { calculerObjectifNutritionnel } from './objectif'
import { valeursParPortion, type QuantiteIngredient } from './recettes'

/**
 * La Liste de courses d'un Menu de la semaine validé : les ingrédients de ses
 * Batchs et des Formules de la semaine, arrondis à l'unité d'achat supérieure,
 * à TOLERANCE_UNITE près.
 *
 * Elle se recalcule depuis le Menu, figé, et le Profil : seuls les articles
 * cochés sont stockés (stockage/courses.ts).
 *
 * Les Formules suivent la même semaine que les Repas principaux : goûters et
 * collations à partir du jour des courses, petits-déjeuners à partir du
 * lendemain et jusqu'au jour des courses suivant. Les collations des jours de
 * Sport annexe, déclarés au dernier moment, n'y sont pas.
 */

/**
 * Un besoin qui dépasse d'au plus cette part d'une unité d'achat n'en fait pas
 * acheter une de plus : 2 baguettes suffisent pour 510 g de pain. Comptée sur
 * l'unité et non sur le besoin, elle n'enlève jamais un fruit à la pièce.
 */
export const TOLERANCE_UNITE = 0.05

export interface ArticleDeCourses {
  ingredient: IdIngredient
  /** Ce qu'il faut pour la semaine, en grammes. */
  g: number
  /** Le nombre d'unités d'achat qui couvre ce besoin, à TOLERANCE_UNITE près. */
  unites: number
  /**
   * La part, en grammes, à congeler en rentrant : la viande ou le poisson cru
   * des Batchs dont la Date limite de cuisson dépasse sa conservation. 0 sinon.
   */
  aCongelerG: number
}

export interface ListeDeCourses {
  /** Les Produits de placard : on vérifie le stock avant d'en acheter. */
  placard: readonly ArticleDeCourses[]
  /** Le reste, dans l'ordre des RAYONS ; un rayon où il n'y a rien à acheter n'y est pas. */
  rayons: readonly { rayon: Rayon; articles: readonly ArticleDeCourses[] }[]
}

interface Besoin extends QuantiteIngredient {
  aCongeler?: boolean
}

export function listeDeCourses(menu: MenuSemaine, profil: Profil): ListeDeCourses {
  const articles = regrouper([
    ...menu.batchs.flatMap((b) => besoinsDuBatch(b, menu.dateCourses)),
    ...besoinsDesFormules(menu, profil),
  ])
  const duRayon = (rayon: Rayon, placard: boolean) =>
    articles.filter(({ ingredient }) => {
      const i = INGREDIENTS[ingredient]
      return i.rayon === rayon && (i.placard === true) === placard
    })
  const rayons = Object.keys(RAYONS) as Rayon[]
  return {
    placard: rayons.flatMap((rayon) => duRayon(rayon, true)),
    rayons: rayons
      .map((rayon) => ({ rayon, articles: duRayon(rayon, false) }))
      .filter(({ articles }) => articles.length > 0),
  }
}

/** Un article par ingrédient, par ordre alphabétique. */
function regrouper(besoins: readonly Besoin[]): ArticleDeCourses[] {
  const totaux = new Map<IdIngredient, { g: number; aCongelerG: number }>()
  for (const { ingredient, g, aCongeler } of besoins) {
    const total = totaux.get(ingredient) ?? { g: 0, aCongelerG: 0 }
    totaux.set(ingredient, { g: total.g + g, aCongelerG: total.aCongelerG + (aCongeler ? g : 0) })
  }
  return [...totaux]
    .map(([ingredient, total]) => {
      // Au gramme près : une somme de décimaux ne doit pas faire acheter une unité de plus.
      const g = Math.round(total.g)
      return {
        ingredient,
        g,
        unites: unitesPour(g, INGREDIENTS[ingredient].achat),
        aCongelerG: Math.round(total.aCongelerG),
      }
    })
    .sort((a, b) => INGREDIENTS[a.ingredient].nom.localeCompare(INGREDIENTS[b.ingredient].nom, 'fr'))
}

/** Le nombre d'unités à acheter pour `g` grammes ; au moins une. */
export function unitesPour(g: number, achat: UniteAchat): number {
  return Math.max(1, Math.ceil(g / achat.g - TOLERANCE_UNITE))
}

// ———————————————————— Batchs ————————————————————

const recetteDe = (batch: BatchDuMenu) => RECETTES.find((r) => r.id === batch.recette)!

/** Les ingrédients du Batch pour toutes ses portions, avec le légume choisi pour chaque Légume variable. */
function besoinsDuBatch(batch: BatchDuMenu, dateCourses: JourIso): Besoin[] {
  const recette = recetteDe(batch)
  const legumes = recette.legumesVariables.map(({ g }, i) => ({ ingredient: batch.legumes[i]!, g }))
  const attente = joursEntre(dateCourses, batch.dateLimiteCuisson)
  return [...recette.ingredients, ...legumes].map(({ ingredient, g }) => ({
    ingredient,
    g: g * batch.portions,
    aCongeler: attente > conservationJours(INGREDIENTS[ingredient]),
  }))
}

/** Combien de jours après les courses un produit cru se garde au frigo ; sans limite pour ce qui n'est ni viande ni poisson cru. */
export function conservationJours({ aCuisinerVite, rayon }: Ingredient): number {
  if (!aCuisinerVite) return Infinity
  return FRAIS_MAX_JOURS[rayon === 'poissonnerie' ? 'poisson' : 'viande']
}

// ———————————————————— Formules ————————————————————

function besoinsDesFormules({ dateCourses, jusquau, batchs }: MenuSemaine, profil: Profil): Besoin[] {
  const objectif = calculerObjectifNutritionnel(profil)
  const portions = batchs.map((batch) => ({ batch, valeurs: valeursParPortion(recetteDe(batch), batch.legumes) }))
  const moyenne = moyenneDesValeurs(portions.map((p) => p.valeurs))
  // Un repas que ce Menu ne couvre pas compte comme une portion moyenne : un
  // Repas hors plan n'est pas compensé, il ne grossit donc pas les Formules.
  const repasPrincipal = (date: JourIso, moment: MomentPrincipal) =>
    portions.find(({ batch }) => batch.repas.some((r) => memeRepas(r, { date, moment })))?.valeurs ?? moyenne

  const besoins: Besoin[] = []
  for (let date = dateCourses; date <= jusquau; date = ajouterJours(date, 1)) {
    const dansLaSemaine = (moment: MomentFormuleDuJour) =>
      moment === 'petit-dej' ? date !== dateCourses : date !== jusquau
    const { formules } = planifierFormules({
      objectif,
      repasPrincipaux: additionnerValeurs(repasPrincipal(date, 'dejeuner'), repasPrincipal(date, 'diner')),
      formulesPreferees: profil.formulesPreferees,
      date: versDate(date),
    })
    for (const { moment, aliments } of formules) {
      if (!dansLaSemaine(moment)) continue
      besoins.push(...aliments.map((a) => ({ ingredient: a.ingredient, g: enGrammes(a.quantite, a.mesure) })))
    }
  }
  return besoins
}

function moyenneDesValeurs(valeurs: readonly ValeursNutritionnelles[]): ValeursNutritionnelles {
  const somme = valeurs.reduce(additionnerValeurs, VALEURS_NULLES)
  const n = Math.max(1, valeurs.length)
  return {
    kcal: somme.kcal / n,
    proteinesG: somme.proteinesG / n,
    lipidesG: somme.lipidesG / n,
    glucidesG: somme.glucidesG / n,
  }
}

// ———————————————————— Libellés ————————————————————

/** « 1 paquet de 500 g », « 2 barquettes de 4 filets », « 3 courgettes ». */
export function libelleUnites(unites: number, { nom, pluriel }: UniteAchat): string {
  return `${unites} ${unites > 1 ? (pluriel ?? accorder(nom)) : nom}`
}

/** Le premier mot prend un « s » ; le contenu de l'unité ne change pas. */
function accorder(nom: string): string {
  return nom.replace(/^\S*[^\ssxz](?=\s|$)/, '$&s')
}

/** Une quantité de l'ingrédient telle qu'on la mesure en cuisine : « 540 g », « 1,2 kg », « 8 œufs », « 1,9 L ». */
export function libelleBesoin(id: IdIngredient, g: number): string {
  const { mesure } = INGREDIENTS[id]
  if (mesure) {
    const quantite = Math.ceil((g / mesure.g) * 10 - 1e-6) / 10
    return `${formaterNombre(quantite, 1)} ${quantite >= 2 ? mesure.pluriel : mesure.nom}`
  }
  return g < 1000 ? `${g} g` : `${formaterNombre(g / 1000, 2)} kg`
}
