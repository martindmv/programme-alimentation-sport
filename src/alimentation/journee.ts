import { INGREDIENTS, type IdIngredient } from './catalogue-ingredients'
import { COMPLEMENTS, libelleQuantite } from './formules'
import type { FormuleDuJour, FormulesDuJour } from './formules-du-jour'
import { valeursPour } from './ingredients'
import type { Recette } from './recettes'

/**
 * La journée telle que l'écran Aujourd'hui l'affiche : les repas prévus, dans
 * l'ordre, et ce qui en a été mangé. Les Formules et leurs quantités viennent
 * de formules-du-jour.ts, les portions de Batch du Menu (voir du-jour.ts).
 */

export type MomentRepas = 'petit-dej' | 'dejeuner' | 'gouter' | 'diner' | 'collation'

export const MOMENTS_REPAS: Record<MomentRepas, string> = {
  'petit-dej': 'Petit-déjeuner',
  dejeuner: 'Déjeuner',
  gouter: 'Goûter',
  diner: 'Dîner',
  collation: 'Collation',
}

export interface AlimentServi {
  nom: string
  /** Quantité lisible : « 100 g », « 1 », « 300 ml ». */
  quantite: string
  kcal: number
}

/**
 * Pourquoi un Repas principal n'a pas de portion de Batch : c'est un Repas hors
 * plan, le Menu ne le couvre pas, ou il n'y a pas de Menu validé.
 */
export type SansPortion = 'hors-plan' | 'sans-batch' | 'sans-menu'

export interface RepasDuJour {
  /** Unique dans la journée, et stable quand une collation de Sport annexe s'y ajoute. */
  id: string
  moment: MomentRepas
  /** Le nom de la Recette ou de la Formule. */
  plat: string
  /** Une précision : « portion 2 sur 4 », « jour de tennis »… */
  precision?: string
  aliments: readonly AlimentServi[]
  mange: boolean
  /** L'identifiant de la Recette, pour une portion de Batch. */
  recette?: string
  /** Un Repas principal sans portion : ses aliments sont inconnus, il n'entre pas dans les calories du jour. */
  sansPortion?: SansPortion
}

export interface Journee {
  repas: readonly RepasDuJour[]
  /**
   * Les calories visées ce jour-là : plus que l'Objectif un jour de Sport
   * annexe, moins quand un Repas principal n'a pas de portion. Absentes, c'est l'Objectif.
   */
  cibleKcal?: number
}

export function kcalRepas(repas: RepasDuJour): number {
  return repas.aliments.reduce((total, a) => total + a.kcal, 0)
}

export interface AlimentMange extends AlimentServi {
  /** Stable d'un affichage à l'autre : le repas et la place de l'aliment dans ce repas. */
  cle: string
}

/** Les aliments mangés, dans l'ordre de la journée. */
export function alimentsManges(journee: Journee): AlimentMange[] {
  return journee.repas
    .filter((r) => r.mange)
    .flatMap((r) => r.aliments.map((a, i) => ({ ...a, cle: `${r.id}-${i}` })))
}

/** Le premier repas pas encore mangé : c'est lui que l'on propose de cocher. Un repas sans portion n'est pas à cocher. */
export function prochainRepas(journee: Journee): RepasDuJour | undefined {
  return journee.repas.find((r) => !r.mange && r.sansPortion === undefined)
}

/** Un Repas principal tel qu'il s'affiche : une portion de Batch, ou la raison de son absence. */
export type RepasPrincipalServi = Omit<RepasDuJour, 'id' | 'moment' | 'mange'>

/** Les aliments d'une portion de Recette, Légumes variables compris, dans l'ordre de la Recette. */
export function alimentsDePortion(recette: Recette, legumesChoisis: readonly IdIngredient[]): AlimentServi[] {
  const variables = recette.legumesVariables.map((emplacement, i) => ({ ingredient: legumesChoisis[i]!, g: emplacement.g }))
  return [...recette.ingredients, ...variables].map(({ ingredient, g }) => ({
    nom: INGREDIENTS[ingredient].nom,
    quantite: `${g} g`,
    kcal: Math.round(valeursPour(INGREDIENTS[ingredient], g).kcal),
  }))
}

/** La journée complète : petit-déjeuner, déjeuner, goûter, dîner, puis les collations. */
export function composerJournee({
  dejeuner,
  diner,
  formules,
}: {
  dejeuner: RepasPrincipalServi
  diner: RepasPrincipalServi
  formules: FormulesDuJour
}): Journee {
  const duMoment = (moment: FormuleDuJour['moment']) => formules.formules.filter((f) => f.moment === moment)
  const principal = (id: 'dejeuner' | 'diner', repas: RepasPrincipalServi): RepasDuJour => ({
    id,
    moment: id,
    ...repas,
    mange: false,
  })
  return {
    repas: [
      ...duMoment('petit-dej').map((f) => repasDeFormule(f, 'petit-dej')),
      principal('dejeuner', dejeuner),
      ...duMoment('gouter').map((f) => repasDeFormule(f, 'gouter')),
      principal('diner', diner),
      ...duMoment('collation').map((f, i) => repasDeFormule(f, `collation-${i + 1}`)),
    ],
    cibleKcal: formules.cibleKcal,
  }
}

function repasDeFormule(formule: FormuleDuJour, id: string): RepasDuJour {
  const precisions = [
    formule.sportAnnexe !== undefined && `jour de ${formule.sportAnnexe}`,
    formule.complement !== undefined && `avec ${COMPLEMENTS[formule.complement].nom}`,
  ].filter((p) => p !== false)
  return {
    id,
    moment: formule.moment,
    plat: formule.formule.nom,
    ...(precisions.length > 0 && { precision: precisions.join(', ') }),
    aliments: alimentsDeFormule(formule),
    mange: false,
  }
}

/** Les aliments d'une Formule à leurs quantités du jour, Complément protéiné compris. */
export function alimentsDeFormule(formule: FormuleDuJour): AlimentServi[] {
  return formule.aliments.map((a) => ({
    nom: INGREDIENTS[a.ingredient].nom,
    quantite: libelleQuantite(a.quantite, a.mesure),
    kcal: Math.round(a.valeurs.kcal),
  }))
}
