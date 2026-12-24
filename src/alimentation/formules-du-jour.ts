import { INGREDIENTS, type IdIngredient } from './catalogue-ingredients'
import {
  COMPLEMENTS,
  FORMULES,
  FRUITS_FRAIS,
  enGrammes,
  estComposantFruit,
  type Composant,
  type Formule,
  type IdComplement,
  type Mesure,
  type MomentFormule,
  type Portion,
} from './formules'
import {
  VALEURS_NULLES,
  additionnerValeurs,
  estDeSaison,
  valeursPour,
  type Mois,
  type ValeursNutritionnelles,
} from './ingredients'
import type { ObjectifNutritionnel } from './objectif'

/**
 * Les Formules du jour et leurs quantités. Les portions de Batch sont figées :
 * ce sont les Formules qui amènent le total du jour à l'Objectif nutritionnel.
 *
 * 1. Les Formules préférées du Profil alternent d'un jour à l'autre ; le
 *    fruit, et l'option quand une Formule en propose plusieurs, aussi.
 * 2. Petit-déjeuner et goûter toujours ; une collation de plus tant que les
 *    Formules, au réglage REGLAGE_CONFORTABLE, n'atteignent pas l'Objectif :
 *    les quantités maximales restent une marge, pas l'ordinaire. Jamais une
 *    collation qui ferait dépasser l'Objectif aux quantités minimales.
 * 3. Un jour de Sport annexe : une collation en plus, et SUPPLEMENT_SPORT_ANNEXE_KCAL
 *    de plus à manger.
 * 4. Une Formule pauvre en protéines reçoit son Complément protéiné.
 * 5. Toutes les Formules du jour suivent un même réglage, de leurs quantités
 *    minimales (0) à maximales (1) : on retient celui qui approche le plus les
 *    calories visées, puis on affine ingrédient par ingrédient.
 * 6. Si les protéines manquent encore, d'autres Formules reçoivent leur
 *    Complément protéiné, la moins protéinée d'abord ; puis, s'il le faut,
 *    les Compléments laissent place au plus protéiné (le skyr).
 *
 * Les calories tombent à ±5 % de la cible sur des journées types ; un Batch
 * très calorique et peu protéiné peut laisser les protéines un peu en dessous
 * de l'objectif.
 */

/** Ce que l'on mange en plus un jour de Sport annexe, apporté par la collation supplémentaire. */
export const SUPPLEMENT_SPORT_ANNEXE_KCAL = 300

/**
 * Le réglage, entre quantités minimales (0) et maximales (1), au-delà duquel
 * on préfère une collation de plus à des Formules plus grosses.
 */
export const REGLAGE_CONFORTABLE = 0.75

/** Au plus autant de collations ajoutées pour atteindre l'Objectif, en plus du goûter. */
export const COLLATIONS_SI_BESOIN_MAX = 3

/** Sous ce seuil, en grammes de protéines pour 100 kcal à quantités moyennes, une Formule est pauvre en protéines. */
export const SEUIL_PAUVRE_EN_PROTEINES = 3.5

/** Le nombre de réglages essayés entre les quantités minimales et maximales. */
const CRANS = 100

export type MomentFormuleDuJour = 'petit-dej' | 'gouter' | 'collation'

export interface AlimentDeFormule extends Portion {
  valeurs: ValeursNutritionnelles
}

export interface FormuleDuJour {
  moment: MomentFormuleDuJour
  formule: Formule
  /** Les aliments à leurs quantités du jour ; le Complément protéiné, s'il y en a un, en dernier. */
  aliments: readonly AlimentDeFormule[]
  complement?: IdComplement
  /** La collation en plus d'un jour de Sport annexe : le nom du sport. */
  sportAnnexe?: string
  valeurs: ValeursNutritionnelles
}

export interface DemandeFormules {
  objectif: Pick<ObjectifNutritionnel, 'calories' | 'proteinesG'>
  /** Ce qu'apportent les Repas principaux du jour (portions de Batch). */
  repasPrincipaux: ValeursNutritionnelles
  /** Les identifiants retenus dans le Profil. */
  formulesPreferees: readonly string[]
  /** Le jour planifié : il fixe l'alternance et la saison. */
  date: Date
  /** Le Sport annexe déclaré ce jour-là, par son nom. */
  sportAnnexe?: string
}

export interface FormulesDuJour {
  /** Dans l'ordre de la journée : petit-déjeuner, goûter, puis les collations. */
  formules: readonly FormuleDuJour[]
  /** Les calories visées : l'Objectif, plus le supplément d'un jour de Sport annexe. */
  cibleKcal: number
  /** Repas principaux et Formules. */
  total: ValeursNutritionnelles
}

/** Un ingrédient de Formule une fois l'option choisie. */
interface Choix {
  ingredient: IdIngredient
  mesure: Mesure
  min: number
  max: number
  pas: number
}

interface Brouillon {
  moment: MomentFormuleDuJour
  formule: Formule
  choix: readonly Choix[]
  complement?: IdComplement
  sportAnnexe?: string
}

export function planifierFormules(demande: DemandeFormules): FormulesDuJour {
  const { objectif, repasPrincipaux, sportAnnexe } = demande
  const composer = composition(demande)

  // Les collations nécessaires un jour ordinaire ; la collation du Sport annexe vient en plus.
  let collations = 0
  while (
    collations < COLLATIONS_SI_BESOIN_MAX &&
    total(composer(collations), REGLAGE_CONFORTABLE, repasPrincipaux).kcal < objectif.calories &&
    // Pas de collation qui ferait dépasser l'Objectif même aux quantités minimales.
    total(composer(collations + 1), 0, repasPrincipaux).kcal <= objectif.calories
  ) {
    collations++
  }

  const brouillons = composer(collations, sportAnnexe)
  const cibleKcal = objectif.calories + (sportAnnexe === undefined ? 0 : SUPPLEMENT_SPORT_ANNEXE_KCAL)
  let reglage = meilleurReglage(brouillons, cibleKcal, repasPrincipaux)

  // D'abord le Complément de chaque Formule qui n'en a pas ; puis, s'il le faut, le plus protéiné à la place.
  const etapes: ((b: Brouillon) => IdComplement | undefined)[] = [
    (b) => (b.complement === undefined ? b.formule.complement : undefined),
    (b) => (b.complement !== COMPLEMENT_LE_PLUS_PROTEINE && accepte(b, COMPLEMENT_LE_PLUS_PROTEINE) ? COMPLEMENT_LE_PLUS_PROTEINE : undefined),
  ]
  for (const complementPour of etapes) {
    while (total(brouillons, reglage, repasPrincipaux).proteinesG < objectif.proteinesG) {
      const candidats = brouillons.filter((b) => complementPour(b) !== undefined)
      if (candidats.length === 0) break
      const proteines = (b: Brouillon) => valeursBrouillon(b, reglage).proteinesG
      const moinsProteinee = candidats.reduce((min, b) => (proteines(b) < proteines(min) ? b : min))
      moinsProteinee.complement = complementPour(moinsProteinee)
      reglage = meilleurReglage(brouillons, cibleKcal, repasPrincipaux)
    }
  }

  const quantites = affiner(
    brouillons,
    brouillons.map((b) => quantitesAuReglage(b, reglage)),
    { kcal: cibleKcal, proteinesG: objectif.proteinesG },
    repasPrincipaux,
  )
  const formules = brouillons.map((b, i) => servir(b, quantites[i]!))
  return {
    formules,
    cibleKcal,
    total: formules.reduce((somme, f) => additionnerValeurs(somme, f.valeurs), repasPrincipaux),
  }
}

/** Le Complément protéiné qui apporte le plus de protéines par kcal. */
const COMPLEMENT_LE_PLUS_PROTEINE: IdComplement = (Object.keys(COMPLEMENTS) as IdComplement[]).reduce((meilleur, id) =>
  densiteProteines(COMPLEMENTS[id].portion) > densiteProteines(COMPLEMENTS[meilleur].portion) ? id : meilleur,
)

function densiteProteines(portion: Portion): number {
  const { kcal, proteinesG } = valeursPour(INGREDIENTS[portion.ingredient], enGrammes(portion.quantite, portion.mesure))
  return proteinesG / kcal
}

/** Pas de skyr en complément d'un skyr : une Formule n'accepte pas un Complément dont elle contient déjà l'ingrédient. */
function accepte(brouillon: Brouillon, complement: IdComplement): boolean {
  return brouillon.choix.every((c) => c.ingredient !== COMPLEMENTS[complement].portion.ingredient)
}

/** Une Formule est pauvre en protéines quand, à quantités moyennes, elle en apporte moins de SEUIL_PAUVRE_EN_PROTEINES g pour 100 kcal. */
export function estPauvreEnProteines(formule: Formule, date: Date = new Date()): boolean {
  return pauvre({ moment: 'collation', formule, choix: choisir(formule, numeroDuJour(date), moisDe(date)) })
}

/** Les Formules du jour, sans quantités, pour un nombre de collations donné. */
function composition({ formulesPreferees, date }: DemandeFormules) {
  const rang = numeroDuJour(date)
  const mois = moisDe(date)
  const petitsDej = preferees('petit-dej', formulesPreferees)
  const collations = preferees('collation', formulesPreferees)

  return (nbCollations: number, sportAnnexe?: string): Brouillon[] => {
    const journee: { moment: MomentFormuleDuJour; formule: Formule; sportAnnexe?: string }[] = [
      { moment: 'petit-dej', formule: petitsDej[rang % petitsDej.length]! },
      // Le goûter et les collations se suivent dans la liste : différents dès qu'on en aime plusieurs.
      ...Array.from({ length: nbCollations + 1 }, (_, i) => ({
        moment: (i === 0 ? 'gouter' : 'collation') as MomentFormuleDuJour,
        formule: collations[(rang + i) % collations.length]!,
      })),
    ]
    if (sportAnnexe !== undefined) {
      journee.push({ moment: 'collation', formule: collations[(rang + nbCollations + 1) % collations.length]!, sportAnnexe })
    }
    return journee.map(({ moment, formule, sportAnnexe }, place) => {
      const brouillon: Brouillon = { moment, formule, choix: choisir(formule, rang + place, mois), sportAnnexe }
      if (formule.complement !== undefined && pauvre(brouillon)) brouillon.complement = formule.complement
      return brouillon
    })
  }
}

/** Les Formules préférées d'un moment ; toutes celles du moment si le Profil n'en retient aucune. */
function preferees(moment: MomentFormule, ids: readonly string[]): Formule[] {
  const duMoment = FORMULES.filter((f) => f.moment === moment)
  const retenues = duMoment.filter((f) => ids.includes(f.id))
  return retenues.length > 0 ? retenues : duMoment
}

/** L'option de chaque ingrédient, et le fruit parmi ceux de saison, selon le rang du jour. */
function choisir(formule: Formule, rang: number, mois: Mois): Choix[] {
  return formule.composants.map((composant: Composant) => {
    if (estComposantFruit(composant)) {
      const deSaison = FRUITS_FRAIS.filter((f) => estDeSaison(INGREDIENTS[f.ingredient], mois))
      const fruit = deSaison[rang % deSaison.length]!
      return { ingredient: fruit.ingredient, mesure: fruit.mesure, min: fruit.quantite, max: fruit.quantite, pas: 1 }
    }
    const { options, ...quantites } = composant
    return { ingredient: options[rang % options.length]!, ...quantites }
  })
}

function pauvre(brouillon: Brouillon): boolean {
  const { kcal, proteinesG } = valeursBrouillon({ ...brouillon, complement: undefined }, 0.5)
  return (proteinesG / kcal) * 100 < SEUIL_PAUVRE_EN_PROTEINES
}

/** La quantité d'un ingrédient pour un réglage de 0 (minimum) à 1 (maximum), arrondie au pas. */
function quantite({ min, max, pas }: Choix, reglage: number): number {
  const crans = Math.round((reglage * (max - min)) / pas)
  return Math.min(max, min + crans * pas)
}

function quantitesAuReglage(brouillon: Brouillon, reglage: number): number[] {
  return brouillon.choix.map((c) => quantite(c, reglage))
}

/** Les aliments de la Formule, avec une quantité par ingrédient, dans l'ordre de ses choix. */
function aliments(brouillon: Brouillon, quantites: readonly number[]): AlimentDeFormule[] {
  const portions: Portion[] = brouillon.choix.map((c, i) => ({
    ingredient: c.ingredient,
    quantite: quantites[i]!,
    mesure: c.mesure,
  }))
  if (brouillon.complement !== undefined) portions.push(COMPLEMENTS[brouillon.complement].portion)
  return portions.map((p) => ({ ...p, valeurs: valeursPour(INGREDIENTS[p.ingredient], enGrammes(p.quantite, p.mesure)) }))
}

function valeursBrouillon(brouillon: Brouillon, reglage: number): ValeursNutritionnelles {
  return valeursAvec(brouillon, quantitesAuReglage(brouillon, reglage))
}

function valeursAvec(brouillon: Brouillon, quantites: readonly number[]): ValeursNutritionnelles {
  return aliments(brouillon, quantites).reduce((somme, a) => additionnerValeurs(somme, a.valeurs), VALEURS_NULLES)
}

function total(brouillons: readonly Brouillon[], reglage: number, fixe: ValeursNutritionnelles): ValeursNutritionnelles {
  return brouillons.reduce((somme, b) => additionnerValeurs(somme, valeursBrouillon(b, reglage)), fixe)
}

/** Le réglage commun dont le total approche le plus les calories visées ; le plus petit à égalité. */
function meilleurReglage(brouillons: readonly Brouillon[], cibleKcal: number, fixe: ValeursNutritionnelles): number {
  let meilleur = 0
  let ecartMin = Infinity
  for (let cran = 0; cran <= CRANS; cran++) {
    const reglage = cran / CRANS
    const ecart = Math.abs(total(brouillons, reglage, fixe).kcal - cibleKcal)
    if (ecart < ecartMin) {
      meilleur = reglage
      ecartMin = ecart
    }
  }
  return meilleur
}

/**
 * Le réglage commun fait bouger les Formules ensemble, par à-coups (deux
 * bananes au lieu d'une, partout à la fois). On affine ensuite ingrédient par
 * ingrédient, d'un pas à la fois, tant que le total se rapproche des calories
 * visées, sans passer sous l'objectif de protéines s'il était atteint.
 */
function affiner(
  brouillons: readonly Brouillon[],
  depart: readonly (readonly number[])[],
  cible: { kcal: number; proteinesG: number },
  fixe: ValeursNutritionnelles,
): number[][] {
  const quantites = depart.map((q) => [...q])
  const totalAvec = () =>
    brouillons.reduce((somme, b, i) => additionnerValeurs(somme, valeursAvec(b, quantites[i]!)), fixe)
  const proteinesAtteintes = totalAvec().proteinesG >= cible.proteinesG

  for (;;) {
    let ecart = Math.abs(totalAvec().kcal - cible.kcal)
    let meilleur: { formule: number; choix: number; quantite: number } | undefined
    brouillons.forEach((b, i) => {
      b.choix.forEach((c, j) => {
        const actuelle = quantites[i]![j]!
        for (const essai of [actuelle + c.pas, actuelle - c.pas]) {
          if (essai < c.min || essai > c.max) continue
          quantites[i]![j] = essai
          const total = totalAvec()
          quantites[i]![j] = actuelle
          const ecartEssai = Math.abs(total.kcal - cible.kcal)
          if (ecartEssai < ecart && (!proteinesAtteintes || total.proteinesG >= cible.proteinesG)) {
            ecart = ecartEssai
            meilleur = { formule: i, choix: j, quantite: essai }
          }
        }
      })
    })
    if (meilleur === undefined) return quantites
    quantites[meilleur.formule]![meilleur.choix] = meilleur.quantite
  }
}

function servir(brouillon: Brouillon, quantites: readonly number[]): FormuleDuJour {
  const servis = aliments(brouillon, quantites)
  return {
    moment: brouillon.moment,
    formule: brouillon.formule,
    aliments: servis,
    ...(brouillon.complement !== undefined && { complement: brouillon.complement }),
    ...(brouillon.sportAnnexe !== undefined && { sportAnnexe: brouillon.sportAnnexe }),
    valeurs: servis.reduce((somme, a) => additionnerValeurs(somme, a.valeurs), VALEURS_NULLES),
  }
}

/** Le numéro du jour civil local, pour faire alterner les Formules d'un jour à l'autre. */
export function numeroDuJour(date: Date): number {
  return Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000)
}

function moisDe(date: Date): Mois {
  return (date.getMonth() + 1) as Mois
}
