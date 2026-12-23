import { INGREDIENTS, type IdIngredient } from './catalogue-ingredients'
import {
  VALEURS_NULLES,
  additionnerValeurs,
  estDeSaison,
  valeursPour,
  type Ingredient,
  type Mois,
  type ValeursNutritionnelles,
} from './ingredients'

/**
 * Recette : un plat décrit par ses ingrédients quantifiés par portion, son
 * Temps actif et sa taille de Batch max. Ses valeurs nutritionnelles se
 * calculent depuis Ciqual et ne sont jamais saisies.
 *
 * La base intégrée est dans base-recettes.ts.
 */

/** Les étiquettes d'une Recette, sur lesquelles une Exclusion du Profil peut porter. */
export const ETIQUETTES = ['pimenté', 'wrap', 'au four', 'mijoté', 'poêlée', 'poisson', 'végétarien'] as const
export type Etiquette = (typeof ETIQUETTES)[number]

/** Un Batch compte au moins 3 portions. */
export const BATCH_MIN = 3

/** Ce qu'un Repas principal doit apporter en protéines, quel que soit le Légume variable choisi. */
export const PROTEINES_MIN_PAR_PORTION_G = 35

export interface QuantiteIngredient {
  ingredient: IdIngredient
  /** Pour une portion, pesé comme dans Ciqual (cru, sec, égoutté). */
  g: number
}

/**
 * Un emplacement que l'app remplit avec un Produit de saison : l'un des
 * légumes compatibles, frais ou surgelé, toujours à la même quantité.
 */
export interface LegumeVariable {
  options: readonly IdIngredient[]
  /** Pour une portion. */
  g: number
}

export interface Recette {
  /** Retenu par les Menus de la semaine et la Réserve : ne jamais changer celui d'une Recette publiée. */
  id: string
  nom: string
  /** Les ingrédients fixes, pour une portion. */
  ingredients: readonly QuantiteIngredient[]
  legumesVariables: readonly LegumeVariable[]
  /** Temps où il faut réellement être en cuisine, pour tout le Batch, en minutes. */
  tempsActifMin: number
  /** Cuisson sans surveillance (four, mijotage), en minutes. */
  tempsPassifMin: number
  /** Le plus grand nombre de portions que l'on cuisine en une fois ; au moins BATCH_MIN. */
  batchMax: number
  /** Combien de jours une portion cuisinée se garde au frigo. */
  conservationFrigoJours: number
  congelable: boolean
  etiquettes: readonly Etiquette[]
}

/**
 * Les valeurs nutritionnelles d'une portion, avec les légumes choisis pour
 * chaque Légume variable, dans l'ordre. Sans arrondi : c'est à l'affichage
 * d'arrondir.
 */
export function valeursParPortion(
  recette: Recette,
  legumesChoisis: readonly IdIngredient[],
  ingredients: Readonly<Record<IdIngredient, Ingredient>> = INGREDIENTS,
): ValeursNutritionnelles {
  if (legumesChoisis.length !== recette.legumesVariables.length) {
    throw new Error(
      `« ${recette.nom} » a ${recette.legumesVariables.length} Légume(s) variable(s), ${legumesChoisis.length} choisi(s).`,
    )
  }
  const variables = recette.legumesVariables.map((emplacement, i) => {
    const choisi = legumesChoisis[i]!
    if (!emplacement.options.includes(choisi)) {
      throw new Error(`« ${choisi} » n'est pas une option du Légume variable ${i + 1} de « ${recette.nom} ».`)
    }
    return { ingredient: choisi, g: emplacement.g }
  })
  return [...recette.ingredients, ...variables].reduce(
    (total, q) => additionnerValeurs(total, valeursPour(ingredients[q.ingredient], q.g)),
    VALEURS_NULLES,
  )
}

/** Les options d'un Légume variable qui sont de saison ce mois-ci. */
export function optionsDeSaison(emplacement: LegumeVariable, mois: Mois): IdIngredient[] {
  return emplacement.options.filter((id) => estDeSaison(INGREDIENTS[id], mois))
}

/**
 * Une Recette est de saison quand tous ses fruits et légumes fixes le sont, et
 * que chacun de ses Légumes variables a au moins une option de saison.
 * La saison est une préférence, jamais un filtre.
 */
export function estRecetteDeSaison(recette: Recette, mois: Mois): boolean {
  return (
    recette.ingredients.every((q) => estDeSaison(INGREDIENTS[q.ingredient], mois)) &&
    recette.legumesVariables.every((emplacement) => optionsDeSaison(emplacement, mois).length > 0)
  )
}

/** La Recette contient de la viande ou du poisson cru : elle est à cuisiner dans les jours qui suivent les courses. */
export function aProduitFrais(recette: Recette): boolean {
  return recette.ingredients.some((q) => INGREDIENTS[q.ingredient].aCuisinerVite === true)
}
