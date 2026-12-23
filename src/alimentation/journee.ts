/**
 * La journée telle que l'écran Aujourd'hui l'affiche : les repas prévus, dans
 * l'ordre, et ce qui en a été mangé. Forme provisoire, en attendant que le
 * Menu (Batchs et Formules quantifiées) la produise.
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

export interface RepasDuJour {
  id: string
  moment: MomentRepas
  /** Le nom de la Recette ou de la Formule. */
  plat: string
  /** Une précision : « portion 2 sur 4 », « jour de tennis »… */
  precision?: string
  aliments: readonly AlimentServi[]
  mange: boolean
}

export interface Journee {
  repas: readonly RepasDuJour[]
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

/** Le premier repas pas encore mangé : c'est lui que l'on propose de cocher. */
export function prochainRepas(journee: Journee): RepasDuJour | undefined {
  return journee.repas.find((r) => !r.mange)
}
