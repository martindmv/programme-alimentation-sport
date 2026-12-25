import { CALENDRIER_ADEME } from './calendrier-ademe'
import { CIQUAL } from './ciqual'

/**
 * Ingrédient : ce que l'on achète et que l'on met dans une Recette ou une
 * Formule. Ses valeurs nutritionnelles viennent de la table Ciqual de l'ANSES
 * (ADR 0002), par son code, et ne sont jamais saisies à la main ; ses mois de
 * saison viennent du calendrier de l'ADEME.
 *
 * Le catalogue est dans catalogue-ingredients.ts.
 */

/** Calories et macronutriments, pour 100 g dans Ciqual, pour une portion dans une Recette. */
export interface ValeursNutritionnelles {
  kcal: number
  proteinesG: number
  lipidesG: number
  glucidesG: number
}

/** Un aliment de la table Ciqual, tel que scripts/extraire-ciqual.mjs l'embarque : valeurs pour 100 g. */
export interface AlimentCiqual extends ValeursNutritionnelles {
  /** Le nom de l'aliment dans Ciqual. */
  nom: string
  /**
   * Ciqual ne donne pas d'énergie pour cet aliment : elle est recalculée depuis
   * ses constituants, avec les coefficients du règlement UE 1169/2011.
   */
  kcalRecalculees?: true
}

/** 1 = janvier, 12 = décembre. */
export type Mois = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12

export const TOUS_LES_MOIS: readonly Mois[] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]

/** Un produit du calendrier de l'ADEME, par son identifiant dans ce calendrier. */
export type ProduitAdeme = keyof typeof CALENDRIER_ADEME

/**
 * La saison d'un fruit ou d'un légume : un produit du calendrier de l'ADEME,
 * ou « surgele », de saison toute l'année.
 */
export type Saison = ProduitAdeme | 'surgele'

/** Les rayons, dans l'ordre où la Liste de courses les présente. */
export const RAYONS = {
  'fruits-legumes': 'Fruits et légumes',
  boulangerie: 'Boulangerie',
  boucherie: 'Boucherie et volaille',
  poissonnerie: 'Poissonnerie',
  cremerie: 'Crèmerie et œufs',
  'epicerie-salee': 'Épicerie salée',
  'epicerie-sucree': 'Épicerie sucrée',
  surgeles: 'Surgelés',
} as const
export type Rayon = keyof typeof RAYONS

/** Ce que l'on met dans le chariot : « paquet de 500 g », « barquette de 4 filets ». */
export interface UniteAchat {
  nom: string
  /** Le pluriel, quand il ne suffit pas d'ajouter un « s » au premier mot. */
  pluriel?: string
  /** Le poids utilisable d'une unité, en grammes (égoutté pour une conserve, sans coquille pour un œuf). */
  g: number
}

export interface Ingredient {
  /** Le nom affiché, en casse de phrase. */
  nom: string
  /** Le code de l'aliment Ciqual dont il prend les valeurs nutritionnelles. */
  ciqual: number
  /** Pourquoi cet aliment Ciqual, quand il n'est qu'un équivalent de l'ingrédient. */
  noteCiqual?: string
  rayon: Rayon
  achat: UniteAchat
  /** Comment dire une quantité de cet ingrédient quand les grammes ne parlent pas : en œufs, en litres, en cubes. */
  mesure?: { nom: string; pluriel: string; g: number }
  /** Produit de placard : la Liste de courses demande de vérifier le stock au lieu de l'acheter d'office. */
  placard?: true
  /**
   * Présent pour les fruits et légumes, et seulement pour eux. Absent aussi
   * pour ceux que l'on trouve toute l'année : pomme de terre, patate douce,
   * champignon de Paris, et oignon, ail, échalote, qui restent de saison quoi
   * qu'en dise le calendrier de l'ADEME.
   */
  saison?: Saison
  /** Viande ou poisson cru : la Recette qui le contient est à cuisiner vite après les courses. */
  aCuisinerVite?: true
}

export function estFruitOuLegume(ingredient: Ingredient): boolean {
  return ingredient.saison !== undefined
}

/** Les mois de saison d'un fruit ou d'un légume ; undefined pour les autres ingrédients. */
export function moisDeSaison(ingredient: Ingredient): readonly Mois[] | undefined {
  const { saison } = ingredient
  if (saison === undefined) return undefined
  if (saison === 'surgele') return TOUS_LES_MOIS
  return CALENDRIER_ADEME[saison].mois
}

/**
 * Un fruit ou un légume est de saison pendant ses mois de saison ; un légume
 * surgelé l'est toute l'année. Un ingrédient qui n'est ni fruit ni légume n'a
 * pas de saison : il est toujours de saison.
 */
export function estDeSaison(ingredient: Ingredient, mois: Mois): boolean {
  return moisDeSaison(ingredient)?.includes(mois) ?? true
}

/** L'aliment Ciqual de l'ingrédient ; une erreur si son code n'est pas dans la table embarquée. */
export function alimentCiqual(ingredient: Ingredient): AlimentCiqual {
  const aliment = CIQUAL[ingredient.ciqual]
  if (!aliment) throw new Error(`Le code Ciqual ${ingredient.ciqual} (${ingredient.nom}) n'est pas dans la table embarquée.`)
  return aliment
}

/** Les valeurs nutritionnelles de `g` grammes de l'ingrédient, sans arrondi. */
export function valeursPour(ingredient: Ingredient, g: number): ValeursNutritionnelles {
  const aliment = alimentCiqual(ingredient)
  const facteur = g / 100
  return {
    kcal: aliment.kcal * facteur,
    proteinesG: aliment.proteinesG * facteur,
    lipidesG: aliment.lipidesG * facteur,
    glucidesG: aliment.glucidesG * facteur,
  }
}

export const VALEURS_NULLES: ValeursNutritionnelles = { kcal: 0, proteinesG: 0, lipidesG: 0, glucidesG: 0 }

export function additionnerValeurs(a: ValeursNutritionnelles, b: ValeursNutritionnelles): ValeursNutritionnelles {
  return {
    kcal: a.kcal + b.kcal,
    proteinesG: a.proteinesG + b.proteinesG,
    lipidesG: a.lipidesG + b.lipidesG,
    glucidesG: a.glucidesG + b.glucidesG,
  }
}

/** La moyenne de ces valeurs ; nulle s'il n'y en a pas. */
export function moyenneDesValeurs(valeurs: readonly ValeursNutritionnelles[]): ValeursNutritionnelles {
  const somme = valeurs.reduce(additionnerValeurs, VALEURS_NULLES)
  const n = Math.max(1, valeurs.length)
  return {
    kcal: somme.kcal / n,
    proteinesG: somme.proteinesG / n,
    lipidesG: somme.lipidesG / n,
    glucidesG: somme.glucidesG / n,
  }
}
