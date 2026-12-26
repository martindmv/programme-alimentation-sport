import { ajouterJours, jourDeLaSemaine, joursEntre, moisDuJour, type JourIso } from '../dates'
import type { Jour, LimiteDeFrequence, Profil } from '../profil/profil'
import { RECETTES } from './base-recettes'
import { INGREDIENTS, type IdIngredient } from './catalogue-ingredients'
import { estIngredientExclu, estRecetteExclue, ingredientsLimites, legumesPossibles } from './correspondance'
import { estDeSaison, type Mois } from './ingredients'
import type { MomentRepas } from './journee'
import { calculerObjectifNutritionnel, type DonneesObjectif, type ObjectifNutritionnel } from './objectif'
import { BATCH_MIN, aProduitFrais, type Recette } from './recettes'

/**
 * Le Menu de la semaine : les Batchs qui couvrent les Repas principaux, du
 * dîner du jour des courses au déjeuner du jour des courses suivant.
 *
 * Ce qui n'est jamais enfreint :
 * - les Exclusions, les Limites de fréquence et le Temps actif max du Profil ;
 * - une Recette ne revient pas avant ECART_REPETITION_JOURS jours ;
 * - pas plus d'un Batch de poisson ;
 * - chaque portion est mangée dans les FRIGO_MAX_JOURS jours qui suivent la
 *   Date limite de cuisson, ou moins si la Recette se garde moins longtemps.
 *
 * Les derniers repas de la semaine sont d'abord couverts par la Réserve, s'il y
 * a de quoi (voir PORTIONS_RESERVE_MAX et suivants) ; les Batchs font le reste.
 *
 * Le reste est une affaire de coûts (COUTS) : on retient le Menu le moins
 * coûteux. La saison en fait partie : elle départage, elle n'écarte rien.
 */

/** Une portion se mange au plus tard 3 jours après la cuisson. */
export const FRIGO_MAX_JOURS = 3

/** Deux Batchs d'une même Recette sont séparés d'au moins 2 semaines. */
export const ECART_REPETITION_JOURS = 14

/** La taille à partir de laquelle un Batch vaut vraiment le temps passé en cuisine. */
export const BATCH_PREFERE = 4

/** Un Menu prend au plus tant de portions dans la Réserve : l'équivalent d'un Batch de moins à cuisiner. */
export const PORTIONS_RESERVE_MAX = 4

/** Au-delà de 3 mois au congélateur, une portion perd en goût : le Menu ne la propose plus. */
export const GARDE_RESERVE_JOURS = 90

/** Un Batch plus gros n'est suggéré que si la Réserve compte moins de portions que cela. */
export const RESERVE_BASSE = 4

/** Ce qu'un Batch plus gros ajoute, pour la Réserve. */
export const PORTIONS_POUR_LA_RESERVE = 2

/** Nombre de jours après les courses où un produit frais se cuisine encore sans passer par le congélateur. */
export const FRAIS_MAX_JOURS = { viande: 2, poisson: 1 } as const

/** À partir de tant de jours après les courses, un légume surgelé est préférable à un frais. */
const FIN_DE_SEMAINE_JOURS = 3

const COUTS = {
  /** Un Repas principal que rien ne couvre. */
  repasNonCouvert: 10_000,
  /** Pas de Batch de poisson dans la semaine. */
  sansPoisson: 1_000,
  /** Un Batch avec du frais après un Batch qui n'en a pas. */
  fraisApresConserve: 300,
  /** Une Recette dont l'utilisateur vient de dire qu'il n'en veut pas. */
  refusee: 60,
  /** Une portion de trop, à congeler. */
  portionEnTrop: 50,
  /** Du frais cuisiné trop longtemps après les courses. */
  fraisTardif: 30,
  /** Un Batch de 3 portions. */
  petitBatch: 20,
  horsSaison: 10,
  /** Le hasard, pour ne pas proposer toujours les mêmes Menus : il départage, il ne l'emporte sur rien. */
  hasard: 3,
  /**
   * Un repas couvert par la Réserve : moins de cuisine et de courses. Moins fort
   * que `portionEnTrop` : on ne congèle pas des portions neuves pour en sortir d'anciennes.
   */
  portionDeReserve: -30,
} as const

/** Au-delà, la recherche s'arrête sur le meilleur Menu trouvé. */
const ETAPES_MAX = 600

export type MomentPrincipal = Extract<MomentRepas, 'dejeuner' | 'diner'>

/** Un déjeuner ou un dîner d'un jour donné. */
export interface RepasPrincipal {
  date: JourIso
  moment: MomentPrincipal
}

export interface BatchDuMenu {
  recette: string
  /** Le légume choisi pour chaque Légume variable, dans l'ordre de la Recette. */
  legumes: IdIngredient[]
  /** Les portions cuisinées ; celles qui dépassent `repas` sont à congeler. */
  portions: number
  /** Les Repas principaux couverts, dans l'ordre. */
  repas: RepasPrincipal[]
  dateLimiteCuisson: JourIso
}

/** Des portions de la Réserve qui couvrent des Repas principaux du Menu ; elles viennent d'un même lot. */
export interface PortionsDeReserve {
  /** L'identifiant du lot (voir reserve.ts). */
  lot: string
  recette: string
  legumes: IdIngredient[]
  /** Les Repas principaux couverts, dans l'ordre : un par portion. */
  repas: RepasPrincipal[]
}

/** Un lot de la Réserve tel qu'un Menu peut y puiser. */
export interface LotDisponible {
  id: string
  recette: string
  legumes: readonly IdIngredient[]
  cuisineLe: JourIso
  congeleLe: JourIso
  /** Les portions que personne d'autre n'attend. */
  portions: number
}

/** Ce que la Réserve offre à un Menu. */
export interface ReservePourMenu {
  lots: readonly LotDisponible[]
  /** Les portions de la Réserve que servent les autres Menus validés : leur Recette ne revient pas trop tôt. */
  servies: readonly Pick<PortionsDeReserve, 'recette' | 'repas'>[]
}

const RESERVE_VIDE: ReservePourMenu = { lots: [], servies: [] }

/** Un Menu de la semaine, proposé tant que `valideLe` est absent, figé ensuite. */
export interface MenuSemaine {
  /** Le jour des courses ; il identifie le Menu. */
  dateCourses: JourIso
  /** Le jour des courses suivant, que ce Menu couvre jusqu'au déjeuner. */
  jusquau: JourIso
  batchs: BatchDuMenu[]
  /** Ce que couvre la Réserve ; absent des Menus d'avant son arrivée. */
  reserve?: PortionsDeReserve[]
  /** Les lots de la Réserve que l'utilisateur garde pour un autre Menu. */
  lotsGardes?: string[]
  /** Les Repas principaux qu'aucun Batch ne peut couvrir en respectant le Profil. */
  repasNonCouverts: RepasPrincipal[]
  /** Les Recettes écartées par « Proposer autre chose ». */
  refusees: string[]
  /** De quoi la proposition dépend : si cela change, elle est à refaire. */
  empreinte: string
  /** Date et heure de la validation, en ISO 8601. */
  valideLe?: string
  /**
   * L'Objectif nutritionnel au moment de la validation : la Liste de courses le
   * garde, même si un Bilan le révise ensuite. Absent d'une proposition, et des
   * Menus validés avant l'arrivée des Bilans.
   */
  objectif?: Pick<ObjectifNutritionnel, 'calories' | 'proteinesG'>
}

/** Le Menu validé, figé avec l'Objectif nutritionnel du moment. */
export function validerMenu(menu: MenuSemaine, profil: DonneesObjectif, maintenant: Date = new Date()): MenuSemaine {
  const { calories, proteinesG } = calculerObjectifNutritionnel(profil)
  return { ...menu, valideLe: maintenant.toISOString(), objectif: { calories, proteinesG } }
}

type PreferencesMenu = Pick<
  Profil,
  'exclusions' | 'limitesDeFrequence' | 'tempsActifMaxMin' | 'congelateur' | 'modifieLe'
>

/** Tout ce dont dépend un Menu. */
export interface ContexteMenu {
  profil: PreferencesMenu
  dateCourses: JourIso
  jusquau: JourIso
  /** Les Repas principaux à couvrir, dans l'ordre. */
  repas: readonly RepasPrincipal[]
  /** Les Batchs des autres Menus validés. */
  historique: readonly BatchDuMenu[]
  reserve: ReservePourMenu
  recettes: readonly Recette[]
}

// ———————————————————— La semaine à couvrir ————————————————————

/** Le jour des courses qui suit `jour`, jamais `jour` lui-même. */
export function coursesSuivantes(jour: JourIso, jourDesCourses: Jour): JourIso {
  let date = ajouterJours(jour, 1)
  while (jourDeLaSemaine(date) !== jourDesCourses) date = ajouterJours(date, 1)
  return date
}

/** Les Repas principaux du dîner du jour des courses au déjeuner du jour des courses suivant : 14 pour une semaine. */
export function repasDeLaSemaine(dateCourses: JourIso, jusquau: JourIso): RepasPrincipal[] {
  const repas: RepasPrincipal[] = []
  for (let date = dateCourses; date <= jusquau; date = ajouterJours(date, 1)) {
    if (date !== dateCourses) repas.push({ date, moment: 'dejeuner' })
    if (date !== jusquau) repas.push({ date, moment: 'diner' })
  }
  return repas
}

/** Tous les Repas principaux que couvre un Menu, par un Batch ou par la Réserve. */
export function repasCouverts({ batchs, reserve = [] }: Pick<MenuSemaine, 'batchs' | 'reserve'>): RepasPrincipal[] {
  return [...batchs, ...reserve].flatMap((b) => b.repas)
}

export function memeRepas(a: RepasPrincipal, b: RepasPrincipal): boolean {
  return a.date === b.date && a.moment === b.moment
}

/**
 * Les jours de courses que l'on peut préparer aujourd'hui : le prochain, et
 * aujourd'hui même si aucun Menu validé ne couvre déjà la semaine. Faire les
 * courses un autre jour que prévu donne une semaine plus courte, jusqu'au
 * prochain jour des courses.
 */
export function datesDeCourses(aujourdhui: JourIso, jourDesCourses: Jour, menus: readonly MenuSemaine[]): JourIso[] {
  const suivantes = coursesSuivantes(aujourdhui, jourDesCourses)
  const dejaCouvert = menuEnCours(aujourdhui, menus) !== undefined
  const assezDeRepas = repasDeLaSemaine(aujourdhui, suivantes).length >= BATCH_MIN
  return !dejaCouvert && assezDeRepas ? [aujourdhui, suivantes] : [suivantes]
}

/** Le Menu validé de la semaine où l'on est ; il s'arrête le jour des courses suivant, à refaire ce jour-là. */
export function menuEnCours(aujourdhui: JourIso, menus: readonly MenuSemaine[]): MenuSemaine | undefined {
  return menus.find((m) => m.valideLe !== undefined && m.dateCourses <= aujourdhui && aujourdhui < m.jusquau)
}

/** Les Menus validés dont la Liste de courses sert encore : la semaine en cours et celles à venir. */
export function menusPourLesCourses(aujourdhui: JourIso, menus: readonly MenuSemaine[]): MenuSemaine[] {
  return menus.filter((m) => m.valideLe !== undefined && aujourdhui < m.jusquau)
}

/** Le contexte d'un Menu : ce qui reste à couvrir une fois retirés les Repas hors plan et les Menus déjà validés. */
export function contexteMenu({
  profil,
  dateCourses,
  repasHorsPlan,
  menus,
  reserve = RESERVE_VIDE,
  recettes = RECETTES,
}: {
  profil: PreferencesMenu & Pick<Profil, 'jourDesCourses'>
  dateCourses: JourIso
  repasHorsPlan: readonly RepasPrincipal[]
  menus: readonly MenuSemaine[]
  reserve?: ReservePourMenu
  recettes?: readonly Recette[]
}): ContexteMenu {
  const jusquau = coursesSuivantes(dateCourses, profil.jourDesCourses)
  const autres = menus.filter((m) => m.valideLe !== undefined && m.dateCourses !== dateCourses)
  const pris = [...repasHorsPlan, ...autres.flatMap(repasCouverts)]
  return {
    profil,
    dateCourses,
    jusquau,
    repas: repasDeLaSemaine(dateCourses, jusquau).filter((r) => !pris.some((p) => memeRepas(p, r))),
    historique: autres.flatMap((m) => m.batchs),
    reserve,
    recettes,
  }
}

function empreinte({ profil, jusquau, repas, historique, reserve }: ContexteMenu): string {
  return JSON.stringify([
    profil.modifieLe,
    jusquau,
    repas.map((r) => `${r.date} ${r.moment}`),
    historique.map((b) => `${b.recette} ${b.dateLimiteCuisson}`),
    reserve.lots.map((l) => `${l.id} ${l.portions}`),
    reserve.servies.map((s) => `${s.recette} ${s.repas[0]?.date}`),
  ])
}

/** La proposition tient compte du Profil, des Repas hors plan, de la Réserve et des Menus validés tels qu'ils sont maintenant. */
export function estAJour(menu: MenuSemaine, contexte: ContexteMenu): boolean {
  return menu.empreinte === empreinte(contexte)
}

// ———————————————————— Puiser dans la Réserve ————————————————————

/** Un lot congelé depuis plus de GARDE_RESERVE_JOURS jours est à manger vite, hors Menu. */
export function estTropVieux({ congeleLe }: Pick<LotDisponible, 'congeleLe'>, jour: JourIso): boolean {
  return joursEntre(congeleLe, jour) > GARDE_RESERVE_JOURS
}

const tropProche = (a: JourIso, b: JourIso) => Math.abs(joursEntre(a, b)) < ECART_REPETITION_JOURS

/**
 * Couvre jusqu'à `max` des derniers repas de la semaine avec la Réserve, les
 * portions les plus anciennes d'abord. Jamais le jour des courses : une portion
 * se décongèle la veille. Une Recette cuisinée ou mangée il y a moins de
 * ECART_REPETITION_JOURS jours attend un Menu suivant, comme pour un Batch. Les
 * Limites de fréquence, elles, ont déjà compté le Batch d'où vient la portion.
 */
function puiserDansLaReserve(
  { profil, dateCourses, repas, historique, reserve, recettes }: ContexteMenu,
  max: number,
  lotsGardes: readonly string[],
): PortionsDeReserve[] {
  if (!profil.congelateur) return []
  const lots = reserve.lots
    .filter((lot) => {
      const recette = trouverRecette(lot.recette, recettes)
      return (
        recette !== undefined &&
        !lotsGardes.includes(lot.id) &&
        !estTropVieux(lot, dateCourses) &&
        !estRecetteExclue(recette, profil.exclusions) &&
        !lot.legumes.some((id) => estIngredientExclu(id, profil.exclusions))
      )
    })
    .sort((a, b) => (a.congeleLe < b.congeleLe ? -1 : a.congeleLe > b.congeleLe ? 1 : 0))
    .map((lot) => ({ lot, restantes: lot.portions, repas: [] as RepasPrincipal[] }))

  const convient = ({ lot, restantes }: (typeof lots)[number], { date }: RepasPrincipal) =>
    restantes > 0 &&
    !tropProche(lot.cuisineLe, date) &&
    !historique.some((b) => b.recette === lot.recette && tropProche(b.dateLimiteCuisson, date)) &&
    !reserve.servies.some((s) => s.recette === lot.recette && s.repas.some((r) => tropProche(r.date, date)))

  // Du dernier repas vers le premier : la Réserve ferme la semaine, sans trou.
  const possibles = repas.filter((r) => r.date > dateCourses).reverse()
  let courant: (typeof lots)[number] | undefined
  for (const r of possibles.slice(0, max)) {
    // Les portions d'un même lot se mangent à la suite.
    if (!courant || !convient(courant, r)) courant = lots.find((l) => convient(l, r))
    if (!courant) break
    courant.repas.unshift(r)
    courant.restantes--
  }
  return lots
    .filter((l) => l.repas.length > 0)
    .sort((a, b) => repas.indexOf(a.repas[0]!) - repas.indexOf(b.repas[0]!))
    .map((l) => ({ lot: l.lot.id, recette: l.lot.recette, legumes: [...l.lot.legumes], repas: l.repas }))
}

// ———————————————————— Placer un Batch ————————————————————

/** Une Recette que le Profil permet, avec les options qu'il laisse à ses Légumes variables. */
interface Candidate {
  recette: Recette
  options: readonly (readonly IdIngredient[])[]
  frais: boolean
  poisson: boolean
}

export function estPoisson(recette: Recette): boolean {
  return recette.etiquettes.includes('poisson')
}

function versCandidate(recette: Recette, { profil }: ContexteMenu): Candidate {
  const limites = new Set(profil.limitesDeFrequence.flatMap((l) => [...ingredientsLimites(l)]))
  return {
    recette,
    // Un légume limité n'est choisi d'office que s'il n'y en a pas d'autre.
    options: legumesPossibles(recette, profil.exclusions).map((options) => {
      const libres = options.filter((id) => !limites.has(id))
      return libres.length > 0 ? libres : options
    }),
    frais: aProduitFrais(recette),
    poisson: estPoisson(recette),
  }
}

function candidates(contexte: ContexteMenu): Candidate[] {
  const { profil, recettes } = contexte
  return recettes
    .filter((r) => r.tempsActifMin <= profil.tempsActifMaxMin && !estRecetteExclue(r, profil.exclusions))
    .map((r) => versCandidate(r, contexte))
}

/** Le nombre de jours, après la cuisson, où une portion peut encore se manger. */
export function gardeFrigoJours(recette: Recette): number {
  return Math.min(FRIGO_MAX_JOURS, recette.conservationFrigoJours)
}

/**
 * Un Batch de ce Menu peut-il se cuisiner la veille de sa Date limite de
 * cuisson ? Oui si les courses sont faites et que la dernière portion tient
 * jusqu'à son repas.
 */
export function peutSeCuisinerLaVeille(
  { recette: id, repas, dateLimiteCuisson }: BatchDuMenu,
  { dateCourses }: Pick<MenuSemaine, 'dateCourses'>,
): boolean {
  const recette = trouverRecette(id, RECETTES)
  const veille = ajouterJours(dateLimiteCuisson, -1)
  return recette !== undefined && veille >= dateCourses && joursEntre(veille, repas.at(-1)!.date) <= gardeFrigoJours(recette)
}

/**
 * Le dernier jour où cuisiner pour ces repas : la veille d'un déjeuner (on
 * l'emporte), le jour même d'un dîner. Le premier Batch se cuisine le jour des
 * courses, tant que ses portions tiennent jusqu'à la dernière.
 * undefined si une portion passerait trop de jours au frigo.
 */
function dateLimiteCuisson(
  recette: Recette,
  repas: readonly RepasPrincipal[],
  premier: boolean,
  dateCourses: JourIso,
): JourIso | undefined {
  const tient = (cuisson: JourIso) => joursEntre(cuisson, repas.at(-1)!.date) <= gardeFrigoJours(recette)
  if (premier && tient(dateCourses)) return dateCourses
  const debut = repas[0]!
  const auPlusTard = debut.moment === 'dejeuner' ? ajouterJours(debut.date, -1) : debut.date
  return tient(auPlusTard) ? auPlusTard : undefined
}

/**
 * Le légume de chaque Légume variable : de saison avant tout, puis surgelé en
 * fin de semaine et frais au début, en évitant ceux que le Menu a déjà.
 */
function choisirLegumes(
  options: Candidate['options'],
  mois: Mois,
  finDeSemaine: boolean,
  dejaDansLeMenu: readonly IdIngredient[],
): IdIngredient[] {
  const pris = [...dejaDansLeMenu]
  return options.map((possibles) => {
    const interet = (id: IdIngredient) => {
      const surgele = INGREDIENTS[id].saison === 'surgele'
      return (
        (estDeSaison(INGREDIENTS[id], mois) ? 10 : 0) + (surgele === finDeSemaine ? 2 : 0) - (pris.includes(id) ? 3 : 0)
      )
    }
    const choisi = possibles.reduce((meilleur, id) => (interet(id) > interet(meilleur) ? id : meilleur))
    pris.push(choisi)
    return choisi
  })
}

/** Le Batch de cette Recette pour ces repas, ou undefined si elle ne peut pas les couvrir. */
function placer(
  { recette, options }: Candidate,
  repas: readonly RepasPrincipal[],
  premier: boolean,
  legumesDuMenu: readonly IdIngredient[],
  { profil, dateCourses }: ContexteMenu,
): BatchDuMenu | undefined {
  const portions = Math.max(BATCH_MIN, repas.length)
  if (portions > recette.batchMax) return undefined
  if (portions > repas.length && !(profil.congelateur && recette.congelable)) return undefined
  const cuisson = dateLimiteCuisson(recette, repas, premier, dateCourses)
  if (cuisson === undefined) return undefined
  const finDeSemaine = joursEntre(dateCourses, cuisson) >= FIN_DE_SEMAINE_JOURS
  return {
    recette: recette.id,
    legumes: choisirLegumes(options, moisDuJour(cuisson), finDeSemaine, legumesDuMenu),
    portions,
    repas: [...repas],
    dateLimiteCuisson: cuisson,
  }
}

// ———————————————————— Contraintes entre Batchs ————————————————————

function trouverRecette(id: string, recettes: readonly Recette[]): Recette | undefined {
  return recettes.find((r) => r.id === id)
}

function contient(batch: BatchDuMenu, ids: ReadonlySet<IdIngredient>, recettes: readonly Recette[]): boolean {
  const recette = trouverRecette(batch.recette, recettes)
  return batch.legumes.some((id) => ids.has(id)) || (recette?.ingredients.some((q) => ids.has(q.ingredient)) ?? false)
}

/** Aucune période de `semaines` semaines contenant ce Batch n'en compte plus de `batchs` avec l'ingrédient. */
function respecteLimite(
  batch: BatchDuMenu,
  autres: readonly BatchDuMenu[],
  limite: LimiteDeFrequence,
  recettes: readonly Recette[],
): boolean {
  const ids = ingredientsLimites(limite)
  if (!contient(batch, ids, recettes)) return true
  const date = batch.dateLimiteCuisson
  const dates = [date, ...autres.filter((b) => contient(b, ids, recettes)).map((b) => b.dateLimiteCuisson)].sort()
  return dates.every((debut, i) => {
    const fin = dates[i + limite.batchs]
    if (fin === undefined || date < debut || date > fin) return true
    return joursEntre(debut, fin) >= limite.semaines * 7
  })
}

/** Le Batch peut côtoyer les autres du Menu, ses portions de la Réserve, et les Menus déjà validés. */
function estCompatible(
  batch: BatchDuMenu,
  autresDuMenu: readonly BatchDuMenu[],
  reserveDuMenu: readonly PortionsDeReserve[],
  { profil, historique, reserve, recettes }: ContexteMenu,
): boolean {
  const autres = [...autresDuMenu, ...historique]
  const repetee =
    autres.some((b) => b.recette === batch.recette && tropProche(b.dateLimiteCuisson, batch.dateLimiteCuisson)) ||
    [...reserveDuMenu, ...reserve.servies].some(
      (s) => s.recette === batch.recette && s.repas.some((r) => tropProche(r.date, batch.dateLimiteCuisson)),
    )
  if (repetee) return false
  const poisson = (b: BatchDuMenu) => estPoisson(trouverRecette(b.recette, recettes)!)
  if (poisson(batch) && autresDuMenu.some(poisson)) return false
  return profil.limitesDeFrequence.every((l) => respecteLimite(batch, autres, l, recettes))
}

// ———————————————————— Coûts ————————————————————

/** Ce que coûte le Batch en lui-même, sans regarder les autres. */
function coutBatch({ recette, frais, poisson }: Candidate, batch: BatchDuMenu, dateCourses: JourIso): number {
  const mois = moisDuJour(batch.dateLimiteCuisson)
  const deSaison = [...recette.ingredients.map((q) => q.ingredient), ...batch.legumes].every((id) =>
    estDeSaison(INGREDIENTS[id], mois),
  )
  const attente = joursEntre(dateCourses, batch.dateLimiteCuisson)
  return (
    (deSaison ? 0 : COUTS.horsSaison) +
    (frais && attente > FRAIS_MAX_JOURS[poisson ? 'poisson' : 'viande'] ? COUTS.fraisTardif : 0) +
    (batch.portions < BATCH_PREFERE ? COUTS.petitBatch : 0) +
    (batch.portions - batch.repas.length) * COUTS.portionEnTrop
  )
}

// ———————————————————— Proposer ————————————————————

export interface OptionsProposition {
  /** Un nombre de 0 à 1 (exclu), pour varier les Menus. */
  hasard?: () => number
  /** La proposition que celle-ci remplace : on garde ses Recettes et ses Batchs agrandis si possible, et ses refus. */
  precedente?: MenuSemaine
}

/**
 * Propose un Menu de la semaine. Il y en a toujours un : les repas que rien ne
 * peut couvrir sans enfreindre une règle sont dans `repasNonCouverts`.
 */
export function proposerMenu(
  contexte: ContexteMenu,
  { hasard = Math.random, precedente }: OptionsProposition = {},
): MenuSemaine {
  const { dateCourses, repas } = contexte
  const refusees = precedente?.refusees ?? []
  const lotsGardes = precedente?.lotsGardes ?? []
  const possibles = candidates(contexte)
  const gardees = new Set(precedente?.batchs.map((b) => b.recette))
  const envie = new Map(
    possibles.map(({ recette: { id } }) => [
      id,
      (gardees.has(id) ? 0 : hasard() * COUTS.hasard) + (refusees.includes(id) ? COUTS.refusee : 0),
    ]),
  )

  // Le plus de portions de la Réserve d'abord ; moins, si les Batchs s'en trouvent mieux.
  let meilleur: (Couverture & { reserve: PortionsDeReserve[] }) | undefined
  const essayees = new Set<number>()
  for (let max = PORTIONS_RESERVE_MAX; max >= 0; max--) {
    const reserve = puiserDansLaReserve(contexte, max, lotsGardes)
    const servis = reserve.flatMap((r) => r.repas)
    if (essayees.has(servis.length)) continue
    essayees.add(servis.length)
    const reste = repas.filter((r) => !servis.some((s) => memeRepas(s, r)))
    const gain = servis.length * COUTS.portionDeReserve
    const essai = couvrirParDesBatchs(reste, reserve, possibles, envie, contexte, (meilleur?.cout ?? Infinity) - gain)
    if (essai) meilleur = { ...essai, cout: essai.cout + gain, reserve }
  }

  return {
    dateCourses,
    jusquau: contexte.jusquau,
    batchs: meilleur!.batchs.map((batch) => {
      const agrandi = precedente?.batchs.some((b) => b.recette === batch.recette && estAgrandi(b))
      return agrandi && peutGrandir(batch, contexte) ? agrandir(batch) : batch
    }),
    reserve: meilleur!.reserve,
    ...(lotsGardes.length > 0 && { lotsGardes: [...lotsGardes] }),
    repasNonCouverts: meilleur!.nonCouverts,
    refusees: [...refusees],
    empreinte: empreinte(contexte),
  }
}

interface Couverture {
  cout: number
  batchs: BatchDuMenu[]
  nonCouverts: RepasPrincipal[]
}

/** Les Batchs les moins coûteux pour ces repas, à côté de ce que couvre la Réserve ; undefined s'ils coûtent `plafond` ou plus. */
function couvrirParDesBatchs(
  repas: readonly RepasPrincipal[],
  reserve: readonly PortionsDeReserve[],
  possibles: readonly Candidate[],
  envie: ReadonlyMap<string, number>,
  contexte: ContexteMenu,
  plafond: number,
): Couverture | undefined {
  const { dateCourses } = contexte
  const parId = new Map(possibles.map((c) => [c.recette.id, c]))
  const tailleMax = Math.max(0, ...possibles.map((c) => c.recette.batchMax))

  let meilleur: Couverture | undefined
  const aBattre = () => meilleur?.cout ?? plafond
  let etapes = 0
  // Sans aucune Recette de poisson possible, son absence ne coûte rien.
  const sansPoisson = possibles.some((c) => c.poisson) ? COUTS.sansPoisson : 0

  /**
   * Couvre les repas à partir du i-ième, le moins coûteux d'abord. Le manque de
   * poisson est compté d'avance et rendu par le Batch de poisson : `minimum` est
   * ce que coûtera au moins le Menu, et l'on abandonne s'il ne bat pas `aBattre`.
   */
  const explorer = (i: number, batchs: BatchDuMenu[], nonCouverts: RepasPrincipal[], cout: number): void => {
    const avecPoisson = batchs.some((b) => parId.get(b.recette)!.poisson)
    const fini = i === repas.length
    const minimum = avecPoisson || fini ? cout : cout - sansPoisson
    if (minimum >= aBattre()) return
    if (fini) {
      meilleur = { cout, batchs, nonCouverts }
      return
    }
    if (etapes++ >= ETAPES_MAX && aBattre() < Infinity) return

    const conserveAvant = batchs.some((b) => !parId.get(b.recette)!.frais)
    const legumes = batchs.flatMap((b) => b.legumes)
    const suites: { batch: BatchDuMenu; cout: number }[] = []
    for (let n = 1; n <= Math.min(tailleMax, repas.length - i); n++) {
      const couverts = repas.slice(i, i + n)
      for (const candidate of possibles) {
        const batch = placer(candidate, couverts, batchs.length === 0, legumes, contexte)
        if (!batch || !estCompatible(batch, batchs, reserve, contexte)) continue
        suites.push({
          batch,
          cout:
            cout +
            coutBatch(candidate, batch, dateCourses) +
            envie.get(batch.recette)! +
            (candidate.frais && conserveAvant ? COUTS.fraisApresConserve : 0) -
            (candidate.poisson ? sansPoisson : 0),
        })
      }
    }
    suites.sort((a, b) => a.cout - b.cout)
    for (const suite of suites) {
      explorer(i + suite.batch.repas.length, [...batchs, suite.batch], nonCouverts, suite.cout)
    }
    explorer(i + 1, batchs, [...nonCouverts, repas[i]!], cout + COUTS.repasNonCouvert)
  }
  explorer(0, [], [], sansPoisson)
  return meilleur
}

// ———————————————————— Modifier la proposition ————————————————————

/**
 * « Proposer autre chose » : une autre Recette pour les mêmes repas, sans
 * toucher aux autres Batchs. Une Recette refusée ne revient qu'une fois toutes
 * les autres proposées. undefined si aucune autre ne respecte les règles.
 */
export function remplacerBatch(
  menu: MenuSemaine,
  index: number,
  contexte: ContexteMenu,
  hasard: () => number = Math.random,
): MenuSemaine | undefined {
  const actuel = menu.batchs[index]!
  const autres = menu.batchs.filter((_, i) => i !== index)
  const recetteDe = (b: BatchDuMenu) => trouverRecette(b.recette, contexte.recettes)!
  const poissonAilleurs = autres.some((b) => estPoisson(recetteDe(b)))
  const conserveAvant = menu.batchs.slice(0, index).some((b) => !aProduitFrais(recetteDe(b)))
  const fraisApres = menu.batchs.slice(index + 1).some((b) => aProduitFrais(recetteDe(b)))

  const suites = candidates(contexte).flatMap((candidate) => {
    if (candidate.recette.id === actuel.recette) return []
    const batch = placer(candidate, actuel.repas, index === 0, autres.flatMap((b) => b.legumes), contexte)
    if (!batch || !estCompatible(batch, autres, menu.reserve ?? [], contexte)) return []
    const cout =
      coutBatch(candidate, batch, contexte.dateCourses) +
      hasard() * COUTS.hasard +
      ((candidate.frais ? conserveAvant : fraisApres) ? COUTS.fraisApresConserve : 0) +
      (candidate.poisson || poissonAilleurs ? 0 : COUTS.sansPoisson)
    return [{ batch, cout }]
  })
  if (suites.length === 0) return undefined

  const nouvelles = suites.filter((s) => !menu.refusees.includes(s.batch.recette))
  const { batch } = (nouvelles.length > 0 ? nouvelles : suites).reduce((min, s) => (s.cout < min.cout ? s : min))
  return {
    ...menu,
    batchs: menu.batchs.map((b, i) => (i === index ? batch : b)),
    // Le tour est fait : on repart de zéro, sauf pour la Recette que l'on vient de refuser.
    refusees: [...new Set([...(nouvelles.length > 0 ? menu.refusees : []), actuel.recette])],
  }
}

/** Met ce légume dans un Légume variable du Batch. */
export function changerLegume(
  menu: MenuSemaine,
  index: number,
  emplacement: number,
  legume: IdIngredient,
): MenuSemaine {
  return {
    ...menu,
    batchs: menu.batchs.map((b, i) =>
      i === index ? { ...b, legumes: b.legumes.map((l, j) => (j === emplacement ? legume : l)) } : b,
    ),
  }
}

/** « Garder pour un autre Menu » : refait la proposition sans ce lot de la Réserve, en gardant ses Recettes si possible. */
export function garderLot(menu: MenuSemaine, lot: string, contexte: ContexteMenu, hasard?: () => number): MenuSemaine {
  return proposerMenu(contexte, { hasard, precedente: { ...menu, lotsGardes: [...(menu.lotsGardes ?? []), lot] } })
}

/** Remet à disposition du Menu tous les lots gardés pour un autre. */
export function reprendreLots(menu: MenuSemaine, contexte: ContexteMenu, hasard?: () => number): MenuSemaine {
  return proposerMenu(contexte, { hasard, precedente: { ...menu, lotsGardes: [] } })
}

// ———————————————————— Cuisiner plus pour la Réserve ————————————————————

const taillePrevue = (batch: BatchDuMenu) => Math.max(BATCH_MIN, batch.repas.length)

/** Le Batch a été agrandi pour la Réserve : il fait plus de portions que ses repas n'en demandent. */
export function estAgrandi(batch: BatchDuMenu): boolean {
  return batch.portions > taillePrevue(batch)
}

function peutGrandir(batch: BatchDuMenu, { profil, recettes }: ContexteMenu): boolean {
  const recette = trouverRecette(batch.recette, recettes)
  return (
    profil.congelateur &&
    recette !== undefined &&
    recette.congelable &&
    batch.portions + PORTIONS_POUR_LA_RESERVE <= recette.batchMax
  )
}

const agrandir = (batch: BatchDuMenu): BatchDuMenu => ({ ...batch, portions: batch.portions + PORTIONS_POUR_LA_RESERVE })

/**
 * Le Batch de cette proposition qui se prête le mieux à en cuisiner plus : sa
 * Recette se congèle bien, et c'est celle qui demande le moins de Temps actif.
 * undefined si la Réserve est assez fournie, ou si ce Menu la remplit déjà.
 */
export function batchAAgrandir(menu: MenuSemaine, contexte: ContexteMenu): number | undefined {
  const enReserve = contexte.reserve.lots
    .filter((l) => !estTropVieux(l, contexte.dateCourses))
    .reduce((somme, l) => somme + l.portions, 0)
  if (enReserve >= RESERVE_BASSE || menu.batchs.some((b) => b.portions > b.repas.length)) return undefined
  const tempsActif = (i: number) => trouverRecette(menu.batchs[i]!.recette, contexte.recettes)!.tempsActifMin
  return menu.batchs
    .flatMap((batch, i) => (peutGrandir(batch, contexte) ? [i] : []))
    .sort((a, b) => tempsActif(a) - tempsActif(b))[0]
}

/** Cuisine PORTIONS_POUR_LA_RESERVE portions de plus dans ce Batch, ou revient à ce que demandent ses repas. */
export function changerTailleBatch(menu: MenuSemaine, index: number, plusGros: boolean): MenuSemaine {
  return {
    ...menu,
    batchs: menu.batchs.map((b, i) =>
      i !== index ? b : plusGros ? agrandir(b) : { ...b, portions: taillePrevue(b) },
    ),
  }
}
