import type { Exclusion, LimiteDeFrequence } from '../profil/profil'
import { INGREDIENTS, type IdIngredient } from './catalogue-ingredients'
import type { Recette } from './recettes'

/**
 * Les Exclusions et les Limites de fréquence nomment un ingrédient en texte
 * libre (« bœuf », « pommes de terre ») : ce module dit quels ingrédients du
 * catalogue ce texte désigne.
 *
 * Un texte désigne un ingrédient quand ses mots se suivent dans le nom de
 * celui-ci, sans tenir compte des accents, des majuscules ni du pluriel :
 * « bœuf » désigne « Bœuf haché 5 % », « ail » ne désigne pas « volaille ».
 * S'y ajoutent des noms propres et des familles, écrits ci-dessous.
 */

/** Les seuls textes qui désignent ces ingrédients, dont le nom contient celui d'un autre aliment. */
const NOMS_PROPRES: Partial<Record<IdIngredient, readonly string[]>> = {
  // « pomme » n'est pas la pomme de terre, « lait » n'est pas le lait de coco, « olive » n'est pas l'huile.
  'pomme-de-terre': ['pomme de terre', 'patate'],
  'patate-douce': ['patate douce'],
  'lait-coco': ['lait de coco', 'noix de coco', 'coco'],
  'huile-olive': ["huile d'olive", 'huile'],
  sardines: ['sardine'],
}

const PORC: readonly IdIngredient[] = ['filet-mignon-porc', 'echine-porc', 'saute-porc', 'jambon-blanc', 'lardons']
const VOLAILLE: readonly IdIngredient[] = ['filet-poulet', 'haut-cuisse-poulet', 'escalope-dinde', 'bouillon-volaille']
const BOEUF: readonly IdIngredient[] = ['boeuf-hache', 'boeuf-a-braiser']
const FROMAGE: readonly IdIngredient[] = ['emmental', 'emmental-rape', 'parmesan', 'mozzarella', 'feta']

/** Les familles que le nom des ingrédients ne dit pas : le jambon est du porc. */
const FAMILLES: Readonly<Record<string, readonly IdIngredient[]>> = {
  porc: PORC,
  volaille: VOLAILLE,
  viande: [...PORC, ...VOLAILLE, ...BOEUF],
  'viande hachée': ['boeuf-hache'],
  poisson: [
    'saumon',
    'truite',
    'maquereau',
    'cabillaud',
    'colin',
    'lieu-noir-surgele',
    'merlu-surgele',
    'crevettes-surgelees',
    'thon-naturel',
    'sardines',
    'nuoc-mam',
  ],
  'fruits de mer': ['crevettes-surgelees'],
  crustacés: ['crevettes-surgelees'],
  fromage: FROMAGE,
  'produits laitiers': [...FROMAGE, 'lait-demi-ecreme', 'creme-legere', 'beurre', 'yaourt-nature', 'skyr'],
  alcool: ['vin-blanc', 'cidre'],
  couscous: ['semoule'],
}

/** « Pommes de terre » → « pomme de terre » : sans accent, majuscule, ponctuation ni marque du pluriel. */
function simplifier(texte: string): string {
  return texte
    .toLowerCase()
    .replace(/œ/g, 'oe')
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .split(/[^a-z0-9]+/)
    .filter((mot) => mot !== '')
    .map((mot) => (mot.length > 3 ? mot.replace(/[sx]$/, '') : mot))
    .join(' ')
}

const FAMILLES_SIMPLIFIEES = new Map(Object.entries(FAMILLES).map(([nom, ids]) => [simplifier(nom), ids]))

const IDS = Object.keys(INGREDIENTS) as IdIngredient[]

/** Ce texte simplifié désigne-t-il l'ingrédient par son nom ? */
function nomme(cherche: string, id: IdIngredient): boolean {
  const propres = NOMS_PROPRES[id]
  if (propres) return propres.some((nom) => simplifier(nom) === cherche)
  return ` ${simplifier(INGREDIENTS[id].nom)} `.includes(` ${cherche} `)
}

const dejaCherches = new Map<string, ReadonlySet<IdIngredient>>()

/** Les ingrédients du catalogue que ce texte désigne ; aucun si l'app ne le reconnaît pas. */
export function ingredientsDesignes(texte: string): ReadonlySet<IdIngredient> {
  const cherche = simplifier(texte)
  let trouves = dejaCherches.get(cherche)
  if (!trouves) {
    const parLeNom = cherche === '' ? [] : IDS.filter((id) => nomme(cherche, id))
    trouves = new Set([...parLeNom, ...(FAMILLES_SIMPLIFIEES.get(cherche) ?? [])])
    dejaCherches.set(cherche, trouves)
  }
  return trouves
}

/** Des assaisonnements tirés d'une viande ou d'un poisson : ils comptent pour une Exclusion, pas pour une Limite. */
const ASSAISONNEMENTS: readonly IdIngredient[] = ['bouillon-volaille', 'nuoc-mam']

/**
 * Les ingrédients que plafonne une Limite de fréquence. Un cube de bouillon ne
 * fait pas un Batch de volaille : il ne compte que s'il est seul désigné.
 */
export function ingredientsLimites(limite: LimiteDeFrequence): ReadonlySet<IdIngredient> {
  const designes = ingredientsDesignes(limite.ingredient)
  const principaux = [...designes].filter((id) => !ASSAISONNEMENTS.includes(id))
  return principaux.length > 0 ? new Set(principaux) : designes
}

export function estIngredientExclu(id: IdIngredient, exclusions: readonly Exclusion[]): boolean {
  return exclusions.some((e) => e.type === 'ingredient' && ingredientsDesignes(e.valeur).has(id))
}

/** Les options encore possibles de chaque Légume variable, une fois les Exclusions retirées. */
export function legumesPossibles(recette: Recette, exclusions: readonly Exclusion[]): IdIngredient[][] {
  return recette.legumesVariables.map((e) => e.options.filter((id) => !estIngredientExclu(id, exclusions)))
}

/**
 * Une Recette est exclue par une de ses étiquettes, par un ingrédient fixe, ou
 * quand il ne reste aucune option à l'un de ses Légumes variables.
 */
export function estRecetteExclue(recette: Recette, exclusions: readonly Exclusion[]): boolean {
  const etiquettes = recette.etiquettes.map(simplifier)
  return (
    exclusions.some((e) => e.type === 'etiquette' && etiquettes.includes(simplifier(e.valeur))) ||
    recette.ingredients.some((q) => estIngredientExclu(q.ingredient, exclusions)) ||
    legumesPossibles(recette, exclusions).some((options) => options.length === 0)
  )
}

/** Les ingrédients exclus ou limités que l'app ne reconnaît pas : ces préférences n'écartent rien. */
export function ingredientsInconnus(profil: {
  exclusions: readonly Exclusion[]
  limitesDeFrequence: readonly LimiteDeFrequence[]
}): string[] {
  const textes = [
    ...profil.exclusions.filter((e) => e.type === 'ingredient').map((e) => e.valeur),
    ...profil.limitesDeFrequence.map((l) => l.ingredient),
  ]
  return [...new Set(textes)].filter((t) => ingredientsDesignes(t).size === 0)
}
