import { ajouterJours, joursEntre, type JourIso } from '../dates'
import { RECETTES } from './base-recettes'
import { INGREDIENTS, type IdIngredient } from './catalogue-ingredients'
import { moyenneDesValeurs, type ValeursNutritionnelles } from './ingredients'
import type { RepasDuJour } from './journee'
import { conservationJours } from './liste-de-courses'
import {
  gardeFrigoJours,
  memeRepas,
  repasCouverts,
  repasDeLaSemaine,
  type BatchDuMenu,
  type MenuSemaine,
  type MomentPrincipal,
  type PortionsDeReserve,
  type RepasPrincipal,
} from './menu'
import { valeursParPortion, type Recette } from './recettes'

/**
 * Le glissement des portions de Batch : ce que devient un Menu validé une fois
 * vécu. Le Menu et sa Liste de courses restent figés ; le Menu suivi se
 * recalcule depuis ce qui a été déclaré (Suivi), donc annuler une déclaration
 * remet tout en place.
 *
 * On parcourt les Repas principaux de la semaine dans l'ordre, avec la file des
 * portions prévues :
 *
 * 1. Un Repas hors plan ne prend pas de portion : la file attend, et toutes les
 *    portions suivantes glissent. Un repas laissé sans Batch absorbe le retard.
 * 2. Une portion n'est jamais avancée : elle attend au moins son repas prévu.
 * 3. Celle qui aurait passé trop de jours au frigo quitte la file, et celles
 *    d'après reprennent leur place.
 * 4. À la fin du Menu (le déjeuner du jour des courses suivant), les portions
 *    qui restent n'entrent pas dans le Menu suivant.
 * 5. Un repas déjà coché « Mangé » garde ce qui a été mangé, même si une
 *    déclaration après coup fait glisser les portions qui l'entourent.
 *
 * Les portions de 3 et 4 sont « à congeler » : comme celles cuisinées en trop,
 * ce sont les `portions` d'un Batch qui dépassent ses `repas`. Une fois mises en
 * Réserve, elles quittent le Batch et n'y reviennent plus.
 *
 * Les portions de la Réserve ferment la file. Elles se gardent : quand un Batch
 * glisse sur leurs repas, elles laissent leur place et restent en Réserve.
 */

/** Un repas coché « Mangé », tel qu'il a été mangé. */
export interface RepasMange extends Omit<RepasDuJour, 'mange' | 'sansPortion'> {
  date: JourIso
}

/** Le jour où un Batch a vraiment été cuisiné. */
export interface Cuisson {
  dateCourses: JourIso
  recette: string
  jour: JourIso
}

/** Des portions d'un même Batch mises au congélateur le même jour. */
export interface LotReserve {
  id: string
  recette: string
  /** Le légume choisi pour chaque Légume variable, dans l'ordre de la Recette. */
  legumes: IdIngredient[]
  /** Le jour des courses du Menu d'où vient le Batch ; absent d'un lot ajouté à la main. */
  dateCourses?: JourIso
  cuisineLe: JourIso
  congeleLe: JourIso
  /** Les portions congelées ce jour-là. */
  portions: number
  /** Ce que l'utilisateur a corrigé depuis, en plus ou en moins. */
  correction: number
}

/** Ce qui a été déclaré au fil des jours. */
export interface Suivi {
  repasHorsPlan: readonly RepasPrincipal[]
  manges: readonly RepasMange[]
  cuissons: readonly Cuisson[]
  /** Les portions mises en Réserve, dans l'ordre où elles ont été congelées. */
  reserve: readonly LotReserve[]
}

/** Un Batch avec ses repas et sa Date limite de cuisson après glissement. */
export interface BatchSuivi extends BatchDuMenu {
  /** Le jour de cuisson, une fois déclaré ; la Date limite de cuisson est alors ce jour-là. */
  cuisineLe?: JourIso
  /** Les portions de ce Batch déjà mises en Réserve. */
  congelees?: number
}

export interface MenuSuivi extends MenuSemaine {
  batchs: BatchSuivi[]
  /** Les portions de la Réserve avec leurs repas après glissement ; un lot qui ne sert plus n'y est pas. */
  reserve: PortionsDeReserve[]
}

export function recetteDuBatch(batch: Pick<BatchDuMenu, 'recette'>): Recette {
  return RECETTES.find((r) => r.id === batch.recette)!
}

const parmi = (liste: readonly RepasPrincipal[], repas: RepasPrincipal) => liste.some((r) => memeRepas(r, repas))

const rang = ({ date, moment }: RepasPrincipal) => `${date} ${moment === 'dejeuner' ? 1 : 2}`

/** Négatif si `a` est avant `b`. */
function comparerRepas(a: RepasPrincipal, b: RepasPrincipal): number {
  return rang(a) < rang(b) ? -1 : rang(a) > rang(b) ? 1 : 0
}

const valides = (menus: readonly MenuSemaine[]) =>
  menus.filter((m) => m.valideLe !== undefined).sort((a, b) => (a.dateCourses < b.dateCourses ? -1 : 1))

/** Les Repas principaux de la semaine de ce Menu, sauf ceux qu'un autre Menu validé couvre. */
export function repasDuMenu(menu: MenuSemaine, menus: readonly MenuSemaine[]): RepasPrincipal[] {
  const ailleurs = valides(menus)
    .filter((m) => m.dateCourses !== menu.dateCourses)
    .flatMap(repasCouverts)
  return repasDeLaSemaine(menu.dateCourses, menu.jusquau).filter((r) => !parmi(ailleurs, r))
}

/** Les Menus validés tels qu'ils se déroulent, du plus ancien au plus récent. */
export function suivreMenus(menus: readonly MenuSemaine[], suivi: Suivi): MenuSuivi[] {
  const suivis: MenuSuivi[] = []
  for (const menu of valides(menus)) {
    // Un repas laissé libre par deux Menus ne sert qu'une portion.
    const dejaServis = suivis.flatMap(repasCouverts)
    const resteDuLot = (id: string) => {
      const lot = suivi.reserve.find((l) => l.id === id)
      return lot ? Math.max(0, lot.portions + lot.correction - repasDuLot(suivis, id).length) : 0
    }
    suivis.push(suivreMenu(menu, repasDuMenu(menu, menus).filter((r) => !parmi(dejaServis, r)), suivi, resteDuLot))
  }
  return suivis
}

/** Les Repas principaux que sert ce lot de la Réserve, tous Menus confondus. */
export function repasDuLot(suivis: readonly MenuSuivi[], lot: string): RepasPrincipal[] {
  return suivis.flatMap((m) => m.reserve.filter((r) => r.lot === lot).flatMap((r) => r.repas))
}

/** Une portion de la file, et ce qui se passe quand son tour vient. */
interface PortionEnFile {
  recette: string
  prevu: RepasPrincipal
  /** Sert la portion à ce repas ; faux si elle ne tient pas jusque-là. Un repas déjà mangé est servi quoi qu'il en soit. */
  servir: (repas: RepasPrincipal, mange: boolean) => boolean
}

function suivreMenu(
  menu: MenuSemaine,
  repasPossibles: readonly RepasPrincipal[],
  suivi: Suivi,
  resteDuLot: (lot: string) => number,
): MenuSuivi {
  const batchs = menu.batchs.map((prevu) => {
    const duBatch = (x: Pick<Cuisson, 'recette'> & { dateCourses?: JourIso }) =>
      x.dateCourses === menu.dateCourses && x.recette === prevu.recette
    const cuisineLe = suivi.cuissons.find(duBatch)?.jour
    const congelees = suivi.reserve.filter(duBatch).reduce((somme, lot) => somme + lot.portions, 0)
    return { prevu, cuisineLe, congelees, cuisson: cuisineLe, repas: [] as RepasPrincipal[] }
  })
  const reserve = (menu.reserve ?? []).map((prevu) => ({ prevu, repas: [] as RepasPrincipal[] }))

  const file: PortionEnFile[] = [
    ...batchs.flatMap((batch) => {
      const { prevu, congelees, repas: servis } = batch
      const garde = gardeFrigoJours(recetteDuBatch(prevu))
      const servir: PortionEnFile['servir'] = (repas, mange) => {
        batch.cuisson ??= jourDeCuisson(prevu, menu, repas)
        const tient = mange || joursEntre(batch.cuisson, repas.date) <= garde
        if (tient) servis.push(repas)
        return tient
      }
      const fraiches = Math.max(0, prevu.portions - congelees)
      return prevu.repas.slice(0, fraiches).map((repas) => ({ recette: prevu.recette, prevu: repas, servir }))
    }),
    // Une portion retirée de la Réserve depuis la validation ne sert plus.
    ...reserve.flatMap(({ prevu, repas: servis }) =>
      prevu.repas.slice(0, resteDuLot(prevu.lot)).map((repas) => ({
        recette: prevu.recette,
        prevu: repas,
        servir: (r: RepasPrincipal) => servis.push(r) > 0,
      })),
    ),
  ]

  for (const repas of repasPossibles) {
    if (parmi(suivi.repasHorsPlan, repas)) continue

    const mange = suivi.manges.find((m) => m.date === repas.date && m.moment === repas.moment)
    if (mange) {
      const place = file.findIndex((p) => p.recette === mange.recette)
      if (place >= 0) file.splice(place, 1)[0]!.servir(repas, true)
      continue
    }

    while (file.length > 0 && comparerRepas(file[0]!.prevu, repas) <= 0) {
      if (file.shift()!.servir(repas, false)) break
    }
  }

  const suivis = {
    batchs: batchs.map(({ prevu, cuisineLe, congelees, cuisson, repas }) => ({
      ...prevu,
      repas,
      dateLimiteCuisson: cuisson ?? prevu.dateLimiteCuisson,
      ...(cuisineLe !== undefined && { cuisineLe }),
      ...(congelees > 0 && { congelees }),
    })),
    reserve: reserve.filter((r) => r.repas.length > 0).map(({ prevu, repas }) => ({ ...prevu, repas })),
  }
  const servis = repasCouverts(suivis)
  return {
    ...menu,
    ...suivis,
    repasNonCouverts: menu.repasNonCouverts.filter((r) => !parmi(suivi.repasHorsPlan, r) && !parmi(servis, r)),
  }
}

/**
 * Le dernier jour où cuisiner ce Batch si sa première portion se mange à ce
 * repas. Il suit le glissement, sauf si de la viande ou du poisson cru attend
 * au frigo depuis les courses : on ne le fait pas attendre plus que sa
 * conservation. Congelé en rentrant, il peut attendre.
 */
function jourDeCuisson(prevu: BatchDuMenu, { dateCourses }: MenuSemaine, premier: RepasPrincipal): JourIso {
  const date = prevu.dateLimiteCuisson
  if (comparerRepas(premier, prevu.repas[0]!) <= 0) return premier.date < date ? premier.date : date
  const auPlusTard = premier.moment === 'dejeuner' ? ajouterJours(premier.date, -1) : premier.date
  const cruJours = Math.min(...recetteDuBatch(prevu).ingredients.map((q) => conservationJours(INGREDIENTS[q.ingredient])))
  const auFrigo = joursEntre(dateCourses, date) <= cruJours
  const attente = Math.min(joursEntre(dateCourses, auPlusTard), auFrigo ? cruJours : Infinity)
  return ajouterJours(dateCourses, Math.max(attente, joursEntre(dateCourses, date)))
}

// ———————————————————— Lire un Menu suivi ————————————————————

export interface PortionPrevue {
  recette: Recette
  legumes: readonly IdIngredient[]
  /** « portion 2 sur 4 », ou « de la Réserve ». */
  precision: string
}

/** La portion prévue à ce repas : d'un Batch de la semaine, ou de la Réserve. */
export function portionDuRepas(suivis: readonly MenuSuivi[], repas: RepasPrincipal): PortionPrevue | undefined {
  for (const batch of suivis.flatMap((m) => m.batchs)) {
    const place = batch.repas.findIndex((r) => memeRepas(r, repas))
    if (place >= 0) {
      return { recette: recetteDuBatch(batch), legumes: batch.legumes, precision: `portion ${place + 1} sur ${batch.portions}` }
    }
  }
  const enReserve = suivis.flatMap((m) => m.reserve).find((r) => parmi(r.repas, repas))
  return enReserve && { recette: recetteDuBatch(enReserve), legumes: enReserve.legumes, precision: 'de la Réserve' }
}

export interface Surplus {
  /** Les portions qui n'ont pas de repas dans ce Menu. */
  portions: number
  /** Vrai si on peut les congeler ; sinon elles sont à manger en plus. */
  aCongeler: boolean
  /** Le dernier jour où les manger ou les congeler. */
  jusquau: JourIso
}

/**
 * Les portions d'un Batch qui n'ont pas de repas : cuisinées en trop, ou qui ne
 * tiendraient pas au frigo. Celles déjà mises en Réserve n'en sont plus.
 */
export function surplusDuBatch(batch: BatchSuivi, congelateur: boolean): Surplus | undefined {
  const portions = batch.portions - batch.repas.length - (batch.congelees ?? 0)
  if (portions <= 0) return undefined
  const recette = recetteDuBatch(batch)
  return {
    portions,
    aCongeler: congelateur && recette.congelable,
    jusquau: ajouterJours(batch.dateLimiteCuisson, gardeFrigoJours(recette)),
  }
}

/** Un Repas principal sert de repère pour calculer les Formules du jour. */
export interface RepasDeReference {
  valeurs: ValeursNutritionnelles
  /** Vrai si c'est une vraie portion ; faux pour une portion moyenne. */
  portion: boolean
}

/**
 * Ce que comptent le déjeuner et le dîner d'un jour dans le calcul de ses
 * Formules. Un Repas hors plan compte comme la portion qu'il remplace : il
 * n'est ni compensé ni estimé, les Formules du jour ne bougent donc pas. Un
 * repas sans Batch compte comme une portion moyenne du Menu, ou de la base de
 * Recettes s'il n'y a pas de Menu.
 */
export function repasDeReference(
  menus: readonly MenuSemaine[],
  suivi: Suivi,
  jour: JourIso,
): Record<MomentPrincipal, RepasDeReference> {
  const suivis = suivreMenus(menus, { ...suivi, repasHorsPlan: suivi.repasHorsPlan.filter((r) => r.date !== jour) })
  const reference = (moment: MomentPrincipal): RepasDeReference => {
    const repas = { date: jour, moment }
    const portion = portionDuRepas(suivis, repas)
    if (portion) return { valeurs: valeursParPortion(portion.recette, portion.legumes), portion: true }
    const menu = menuDuRepas(menus, repas)
    return { valeurs: portionMoyenne([...(menu?.batchs ?? []), ...(menu?.reserve ?? [])]), portion: false }
  }
  return { dejeuner: reference('dejeuner'), diner: reference('diner') }
}

/** Le Menu validé dont la semaine contient ce repas. */
export function menuDuRepas(menus: readonly MenuSemaine[], repas: RepasPrincipal): MenuSemaine | undefined {
  return valides(menus).find((m) => parmi(repasDeLaSemaine(m.dateCourses, m.jusquau), repas))
}

function portionMoyenne(batchs: readonly Pick<BatchDuMenu, 'recette' | 'legumes'>[]): ValeursNutritionnelles {
  return moyenneDesValeurs(
    batchs.length > 0
      ? batchs.map((b) => valeursParPortion(recetteDuBatch(b), b.legumes))
      : RECETTES.map((r) => valeursParPortion(r, r.legumesVariables.map((e) => e.options[0]!))),
  )
}

// ———————————————————— Déclarer ————————————————————

/**
 * Déclare un Repas hors plan, ou annule cette déclaration. Le repas n'est plus
 * « Mangé ». Les Batchs dont la Date limite de cuisson est passée sont supposés
 * cuisinés ce jour-là : on le note (`cuissons`) avant de faire glisser les
 * portions, sinon leur cuisson glisserait aussi et ils paraîtraient plus frais
 * qu'ils ne le sont.
 */
export function declarerHorsPlan(
  menus: readonly MenuSemaine[],
  suivi: Suivi,
  repas: RepasPrincipal,
  horsPlan: boolean,
  aujourdhui: JourIso,
): { suivi: Suivi; cuissons: Cuisson[] } {
  const cuissons = suivreMenus(menus, suivi).flatMap((menu) =>
    menu.batchs
      .filter((b) => b.cuisineLe === undefined && b.dateLimiteCuisson < aujourdhui)
      .map((b) => ({ dateCourses: menu.dateCourses, recette: b.recette, jour: b.dateLimiteCuisson })),
  )
  const autres = suivi.repasHorsPlan.filter((r) => !memeRepas(r, repas))
  return {
    cuissons,
    suivi: {
      ...suivi,
      repasHorsPlan: horsPlan ? [...autres, { date: repas.date, moment: repas.moment }] : autres,
      manges: horsPlan ? suivi.manges.filter((m) => m.date !== repas.date || m.moment !== repas.moment) : suivi.manges,
      cuissons: [...suivi.cuissons, ...cuissons],
    },
  }
}
