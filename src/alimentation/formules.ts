import type { IdIngredient } from './catalogue-ingredients'

/**
 * Catalogue des Formules par défaut, sans cuisine. Le Profil retient celles
 * que l'on aime (Formules préférées) par leur identifiant : on ne change donc
 * jamais l'identifiant d'une Formule publiée.
 *
 * Le goûter et les collations puisent dans les mêmes Formules (« collation »).
 * Les quantités de chaque Formule varient entre un minimum et un maximum :
 * c'est formules-du-jour.ts qui les fixe, jour par jour, pour atteindre
 * l'Objectif nutritionnel. Pas d'oléagineux.
 */
export type MomentFormule = 'petit-dej' | 'collation'

/**
 * L'unité dans laquelle on compte un ingrédient de Formule : grammes,
 * millilitres (lait) ou pièces (banane, œuf), avec leur poids en grammes.
 */
export type Mesure =
  | { unite: 'g' }
  | { unite: 'ml'; gParMl: number }
  | { unite: 'piece'; g: number; mots: readonly [singulier: string, pluriel: string] }

const GRAMMES: Mesure = { unite: 'g' }
/** Le lait demi-écrémé pèse 1,03 g par ml. */
const MILLILITRES_LAIT: Mesure = { unite: 'ml', gParMl: 1.03 }
const piece = (g: number, genre: 'f' | 'm'): Mesure => ({
  unite: 'piece',
  g,
  mots: genre === 'f' ? ['entière', 'entières'] : ['entier', 'entiers'],
})

/**
 * Un ingrédient de Formule, dont la quantité suit l'ajustement entre `min`
 * et `max`, par `pas`, dans l'unité de sa mesure ; fixe quand min = max.
 * Avec plusieurs options (« pâte à tartiner ou confiture »), les jours
 * alternent entre elles.
 */
export interface ComposantAjustable {
  options: readonly IdIngredient[]
  mesure: Mesure
  min: number
  max: number
  pas: number
}

/** Un fruit frais de saison, en portion fixe, pris dans FRUITS_FRAIS. */
export interface ComposantFruit {
  fruit: 'de-saison'
}

export type Composant = ComposantAjustable | ComposantFruit

export function estComposantFruit(composant: Composant): composant is ComposantFruit {
  return 'fruit' in composant
}

/** Une quantité fixe d'un ingrédient, comptée dans sa mesure. */
export interface Portion {
  ingredient: IdIngredient
  quantite: number
  mesure: Mesure
}

/**
 * Complément protéiné : ajouté à une Formule pauvre en protéines, ou à une
 * autre quand la journée n'atteint pas l'objectif de protéines.
 */
export const COMPLEMENTS = {
  skyr: { nom: 'un skyr', portion: { ingredient: 'skyr', quantite: 150, mesure: GRAMMES } },
  oeufs: { nom: 'deux œufs', portion: { ingredient: 'oeuf', quantite: 2, mesure: piece(50, 'm') } },
  lait: { nom: 'un verre de lait', portion: { ingredient: 'lait-demi-ecreme', quantite: 250, mesure: MILLILITRES_LAIT } },
} as const satisfies Record<string, { nom: string; portion: Portion }>
export type IdComplement = keyof typeof COMPLEMENTS

/**
 * Les fruits frais des Formules, une portion chacun. On choisit parmi ceux
 * de saison ; la banane l'est toute l'année.
 */
export const FRUITS_FRAIS: readonly Portion[] = [
  { ingredient: 'banane', quantite: 1, mesure: piece(120, 'f') },
  { ingredient: 'pomme', quantite: 1, mesure: piece(150, 'f') },
  { ingredient: 'poire', quantite: 1, mesure: piece(170, 'f') },
  { ingredient: 'clementine', quantite: 2, mesure: piece(60, 'f') },
  { ingredient: 'kiwi', quantite: 2, mesure: piece(75, 'm') },
  { ingredient: 'orange', quantite: 1, mesure: piece(150, 'f') },
  { ingredient: 'fraise', quantite: 150, mesure: GRAMMES },
  { ingredient: 'cerise', quantite: 150, mesure: GRAMMES },
  { ingredient: 'abricot', quantite: 3, mesure: piece(40, 'm') },
  { ingredient: 'peche', quantite: 1, mesure: piece(150, 'f') },
  { ingredient: 'prune', quantite: 3, mesure: piece(35, 'f') },
  { ingredient: 'raisin', quantite: 150, mesure: GRAMMES },
]

const BANANE: ComposantAjustable = { options: ['banane'], mesure: piece(120, 'f'), min: 1, max: 1, pas: 1 }
const lait = (min: number, max: number): ComposantAjustable => ({
  options: ['lait-demi-ecreme'],
  mesure: MILLILITRES_LAIT,
  min,
  max,
  pas: 50,
})
const grammes = (options: readonly IdIngredient[], min: number, max: number, pas: number): ComposantAjustable => ({
  options,
  mesure: GRAMMES,
  min,
  max,
  pas,
})

export interface Formule {
  id: string
  moment: MomentFormule
  nom: string
  composants: readonly Composant[]
  /** Le Complément protéiné qui lui va, s'il en faut un. */
  complement?: IdComplement
}

export const FORMULES: readonly Formule[] = [
  {
    id: 'tartines-fromage',
    moment: 'petit-dej',
    nom: 'Tartines de fromage',
    composants: [grammes(['baguette'], 60, 160, 10), grammes(['emmental'], 30, 80, 10)],
    complement: 'oeufs',
  },
  {
    id: 'tartines-sucrees',
    moment: 'petit-dej',
    nom: 'Petites tartines de pâte à tartiner ou de confiture',
    // Une ou deux petites tartines, pas plus.
    composants: [grammes(['baguette'], 40, 80, 20), grammes(['pate-a-tartiner', 'confiture'], 15, 30, 5)],
    complement: 'lait',
  },
  {
    id: 'crunchy-lait',
    moment: 'petit-dej',
    nom: 'Bol de crunchy et lait',
    composants: [grammes(['crunchy'], 40, 110, 10), lait(200, 350)],
    complement: 'skyr',
  },
  {
    id: 'avoine-banane-cacahuete',
    moment: 'petit-dej',
    nom: 'Flocons d’avoine, lait, banane et beurre de cacahuète',
    composants: [grammes(['flocons-avoine'], 40, 110, 10), lait(200, 350), BANANE, grammes(['beurre-cacahuete'], 10, 30, 5)],
    complement: 'skyr',
  },
  {
    id: 'skyr-fruit',
    moment: 'collation',
    nom: 'Skyr et fruit',
    composants: [grammes(['skyr'], 150, 400, 50), { fruit: 'de-saison' }],
    complement: 'lait',
  },
  {
    id: 'tartines-cacahuete',
    moment: 'collation',
    nom: 'Tartines de beurre de cacahuète',
    composants: [grammes(['baguette'], 40, 120, 10), grammes(['beurre-cacahuete'], 15, 40, 5)],
    complement: 'lait',
  },
  {
    id: 'fruit-sec',
    moment: 'collation',
    nom: 'Fruit sec',
    composants: [grammes(['abricot-sec', 'pruneau', 'raisin-sec', 'figue-seche'], 30, 90, 15)],
    complement: 'skyr',
  },
  {
    id: 'lait-banane',
    moment: 'collation',
    nom: 'Verre de lait et banane',
    composants: [lait(250, 500), { ...BANANE, max: 2 }],
    complement: 'skyr',
  },
]

export function formulesDuMoment(moment: MomentFormule): readonly Formule[] {
  return FORMULES.filter((f) => f.moment === moment)
}

/** La quantité en grammes, pour les valeurs nutritionnelles. */
export function enGrammes(quantite: number, mesure: Mesure): number {
  switch (mesure.unite) {
    case 'g':
      return quantite
    case 'ml':
      return quantite * mesure.gParMl
    case 'piece':
      return quantite * mesure.g
  }
}

/** « 80 g », « 250 ml », « 1 entière », « 2 entiers ». */
export function libelleQuantite(quantite: number, mesure: Mesure): string {
  switch (mesure.unite) {
    case 'g':
      return `${quantite} g`
    case 'ml':
      return `${quantite} ml`
    case 'piece':
      return `${quantite} ${mesure.mots[quantite > 1 ? 1 : 0]}`
  }
}
