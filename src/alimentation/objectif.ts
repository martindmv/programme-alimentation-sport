import type { Profil } from '../profil/profil'

/**
 * Objectif nutritionnel : les calories et macronutriments quotidiens visés,
 * calculés depuis le Profil par des règles déterministes (ADR 0002).
 *
 * 1. Métabolisme de base par Mifflin-St Jeor.
 * 2. × facteur d'activité, selon les Séances et les Sports annexes habituels.
 * 3. + surplus (prise de masse en v1).
 * 4. Protéines 1,8 g/kg, lipides au moins 0,8 g/kg, glucides pour le reste.
 *
 * Chaque Bilan révise ensuite ces chiffres (profil/bilan.ts) : il met à jour le
 * poids du Profil et son ajustement, ajouté au surplus. Tout ce qui se calcule
 * depuis le Profil en tient donc compte.
 */

/** Surplus de la prise de masse, en kcal par jour. */
export const SURPLUS_PRISE_DE_MASSE = 300

/** Prise de poids visée en prise de masse, en part du poids par semaine. */
export const PRISE_VISEE_PAR_SEMAINE = { min: 0.0025, max: 0.005 } as const

export const PROTEINES_G_PAR_KG = 1.8
export const LIPIDES_MIN_G_PAR_KG = 0.8

export const KCAL_PAR_G = { proteines: 4, lipides: 9, glucides: 4 } as const

/**
 * Facteur d'activité, en centièmes pour un calcul exact. On part d'une vie
 * plutôt sédentaire hors sport, puis on ajoute chaque Séance et chaque Sport
 * annexe pratiqué en moyenne chaque semaine. Un Sport annexe (foot, tennis…)
 * dépense plus qu'une Séance d'environ 60 minutes. Le plafond correspond à une
 * activité très intense ; le Bilan corrigera l'écart restant avec la réalité.
 */
export const FACTEUR_ACTIVITE = {
  baseCentiemes: 120,
  parSeanceCentiemes: 5,
  parSportAnnexeCentiemes: 7,
  plafondCentiemes: 190,
} as const

export type DonneesObjectif = Pick<
  Profil,
  'tailleCm' | 'poidsKg' | 'age' | 'sexe' | 'seancesParSemaine' | 'sportsAnnexes' | 'ajustementKcal'
>

export interface OptionsObjectif {
  /** En kcal par jour : positif en prise de masse, 0 au maintien, négatif en sèche. */
  surplusKcal?: number
}

export interface ObjectifNutritionnel {
  /** kcal par jour, arrondies à la dizaine. */
  calories: number
  proteinesG: number
  /** Un plancher : les Formules peuvent en apporter davantage. */
  lipidesMinG: number
  /** Ce qui reste des calories une fois les protéines et le plancher de lipides comptés. */
  glucidesG: number
  /** Les étapes du calcul, pour expliquer d'où viennent les chiffres. */
  detail: DetailObjectif
}

export interface DetailObjectif {
  /** kcal par jour, au repos. */
  metabolismeDeBase: number
  facteurActivite: number
  /** Nombre moyen de Sports annexes par semaine, toutes pratiques confondues. */
  sportsAnnexesParSemaine: number
  facteurPlafonne: boolean
  /** Métabolisme de base × facteur d'activité, en kcal par jour. */
  depenseJournaliere: number
  surplusKcal: number
  /** Ce que les Bilans ont ajouté ou retiré au total, en kcal par jour ; 0 avant le premier. */
  ajustementKcal: number
  /** Prise de poids visée, en grammes par semaine, arrondie à la dizaine. */
  priseViseeG: { min: number; max: number }
}

/** La prise de poids visée à ce poids, en grammes par semaine, arrondie à la dizaine. */
export function priseViseeG(poidsKg: number): { min: number; max: number } {
  return {
    min: arrondir(poidsKg * 1000 * PRISE_VISEE_PAR_SEMAINE.min, 10),
    max: arrondir(poidsKg * 1000 * PRISE_VISEE_PAR_SEMAINE.max, 10),
  }
}

/** Mifflin-St Jeor, en kcal par jour. */
export function metabolismeDeBase({ tailleCm, poidsKg, age, sexe }: DonneesObjectif): number {
  const commun = 10 * poidsKg + 6.25 * tailleCm - 5 * age
  return Math.round(commun + (sexe === 'homme' ? 5 : -161))
}

/** Le facteur d'activité, à deux décimales. */
export function facteurActivite({ seancesParSemaine, sportsAnnexes }: DonneesObjectif): {
  facteur: number
  sportsAnnexesParSemaine: number
  plafonne: boolean
} {
  const sportsAnnexesParSemaine = sportsAnnexes.reduce((total, s) => total + s.parSemaine, 0)
  const { baseCentiemes, parSeanceCentiemes, parSportAnnexeCentiemes, plafondCentiemes } = FACTEUR_ACTIVITE
  const centiemes = Math.round(
    baseCentiemes + parSeanceCentiemes * seancesParSemaine + parSportAnnexeCentiemes * sportsAnnexesParSemaine,
  )
  return {
    facteur: Math.min(centiemes, plafondCentiemes) / 100,
    sportsAnnexesParSemaine,
    plafonne: centiemes > plafondCentiemes,
  }
}

export function calculerObjectifNutritionnel(
  profil: DonneesObjectif,
  { surplusKcal = SURPLUS_PRISE_DE_MASSE }: OptionsObjectif = {},
): ObjectifNutritionnel {
  const mb = metabolismeDeBase(profil)
  const activite = facteurActivite(profil)
  // Calcul en centièmes entiers : 1 700 × 1,47 donne bien 2 499, sans erreur d'arrondi flottant.
  const depenseJournaliere = Math.round((mb * Math.round(activite.facteur * 100)) / 100)
  const ajustementKcal = profil.ajustementKcal ?? 0
  const calories = arrondir(depenseJournaliere + surplusKcal + ajustementKcal, 10)

  const proteinesG = Math.round(PROTEINES_G_PAR_KG * profil.poidsKg)
  const lipidesMinG = Math.round(LIPIDES_MIN_G_PAR_KG * profil.poidsKg)
  const resteKcal = calories - proteinesG * KCAL_PAR_G.proteines - lipidesMinG * KCAL_PAR_G.lipides
  const glucidesG = Math.max(0, Math.round(resteKcal / KCAL_PAR_G.glucides))

  return {
    calories,
    proteinesG,
    lipidesMinG,
    glucidesG,
    detail: {
      metabolismeDeBase: mb,
      facteurActivite: activite.facteur,
      sportsAnnexesParSemaine: activite.sportsAnnexesParSemaine,
      facteurPlafonne: activite.plafonne,
      depenseJournaliere,
      surplusKcal,
      ajustementKcal,
      priseViseeG: priseViseeG(profil.poidsKg),
    },
  }
}

function arrondir(valeur: number, pas: number): number {
  return Math.round(valeur / pas) * pas
}
