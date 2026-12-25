import { ajouterJours, joursEntre, type JourIso } from '../dates'
import { RECETTES } from './base-recettes'
import { INGREDIENTS } from './catalogue-ingredients'
import { moyenneDesValeurs, type ValeursNutritionnelles } from './ingredients'
import type { RepasDuJour } from './journee'
import { conservationJours } from './liste-de-courses'
import {
  gardeFrigoJours,
  memeRepas,
  repasDeLaSemaine,
  type BatchDuMenu,
  type MenuSemaine,
  type MomentPrincipal,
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
 * ce sont les `portions` d'un Batch qui dépassent ses `repas`.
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

/** Ce qui a été déclaré au fil des jours. */
export interface Suivi {
  repasHorsPlan: readonly RepasPrincipal[]
  manges: readonly RepasMange[]
  cuissons: readonly Cuisson[]
}

/** Un Batch avec ses repas et sa Date limite de cuisson après glissement. */
export interface BatchSuivi extends BatchDuMenu {
  /** Le jour de cuisson, une fois déclaré ; la Date limite de cuisson est alors ce jour-là. */
  cuisineLe?: JourIso
}

export interface MenuSuivi extends MenuSemaine {
  batchs: BatchSuivi[]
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
    .flatMap((m) => m.batchs.flatMap((b) => b.repas))
  return repasDeLaSemaine(menu.dateCourses, menu.jusquau).filter((r) => !parmi(ailleurs, r))
}

/** Les Menus validés tels qu'ils se déroulent, du plus ancien au plus récent. */
export function suivreMenus(menus: readonly MenuSemaine[], suivi: Suivi): MenuSuivi[] {
  const suivis: MenuSuivi[] = []
  for (const menu of valides(menus)) {
    // Un repas laissé libre par deux Menus ne sert qu'une portion.
    const dejaServis = suivis.flatMap((m) => m.batchs.flatMap((b) => b.repas))
    suivis.push(suivreMenu(menu, repasDuMenu(menu, menus).filter((r) => !parmi(dejaServis, r)), suivi))
  }
  return suivis
}

function suivreMenu(menu: MenuSemaine, repasPossibles: readonly RepasPrincipal[], suivi: Suivi): MenuSuivi {
  const batchs = menu.batchs.map((prevu) => {
    const cuisineLe = suivi.cuissons.find((c) => c.dateCourses === menu.dateCourses && c.recette === prevu.recette)?.jour
    return { prevu, cuisineLe, cuisson: cuisineLe, garde: gardeFrigoJours(recetteDuBatch(prevu)), repas: [] as RepasPrincipal[] }
  })
  const file = batchs.flatMap((batch) => batch.prevu.repas.map((prevu) => ({ batch, prevu })))

  for (const repas of repasPossibles) {
    if (parmi(suivi.repasHorsPlan, repas)) continue

    const mange = suivi.manges.find((m) => m.date === repas.date && m.moment === repas.moment)
    if (mange) {
      const place = file.findIndex((p) => p.batch.prevu.recette === mange.recette)
      if (place < 0) continue
      const [{ batch }] = file.splice(place, 1) as [(typeof file)[number]]
      batch.cuisson ??= jourDeCuisson(batch.prevu, menu, repas)
      batch.repas.push(repas)
      continue
    }

    while (file.length > 0 && comparerRepas(file[0]!.prevu, repas) <= 0) {
      const { batch } = file.shift()!
      batch.cuisson ??= jourDeCuisson(batch.prevu, menu, repas)
      if (joursEntre(batch.cuisson, repas.date) <= batch.garde) {
        batch.repas.push(repas)
        break
      }
    }
  }

  const servis = batchs.flatMap((b) => b.repas)
  return {
    ...menu,
    batchs: batchs.map(({ prevu, cuisineLe, cuisson, repas }) => ({
      ...prevu,
      repas,
      dateLimiteCuisson: cuisson ?? prevu.dateLimiteCuisson,
      ...(cuisineLe !== undefined && { cuisineLe }),
    })),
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
  batch: BatchSuivi
  recette: Recette
  /** « portion 2 sur 4 » : 2. */
  numero: number
}

/** La portion de Batch prévue à ce repas. */
export function portionDuRepas(suivis: readonly MenuSuivi[], repas: RepasPrincipal): PortionPrevue | undefined {
  for (const batch of suivis.flatMap((m) => m.batchs)) {
    const place = batch.repas.findIndex((r) => memeRepas(r, repas))
    if (place >= 0) return { batch, recette: recetteDuBatch(batch), numero: place + 1 }
  }
  return undefined
}

export interface Surplus {
  /** Les portions qui n'ont pas de repas dans ce Menu. */
  portions: number
  /** Vrai si on peut les congeler ; sinon elles sont à manger en plus. */
  aCongeler: boolean
  /** Le dernier jour où les manger ou les congeler. */
  jusquau: JourIso
}

/** Les portions d'un Batch qui n'ont pas de repas : cuisinées en trop, ou qui ne tiendraient pas au frigo. */
export function surplusDuBatch(batch: BatchSuivi, congelateur: boolean): Surplus | undefined {
  const portions = batch.portions - batch.repas.length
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
    if (portion) return { valeurs: valeursParPortion(portion.recette, portion.batch.legumes), portion: true }
    return { valeurs: portionMoyenne(menuDuRepas(menus, repas)?.batchs ?? []), portion: false }
  }
  return { dejeuner: reference('dejeuner'), diner: reference('diner') }
}

/** Le Menu validé dont la semaine contient ce repas. */
export function menuDuRepas(menus: readonly MenuSemaine[], repas: RepasPrincipal): MenuSemaine | undefined {
  return valides(menus).find((m) => parmi(repasDeLaSemaine(m.dateCourses, m.jusquau), repas))
}

function portionMoyenne(batchs: readonly BatchDuMenu[]): ValeursNutritionnelles {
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
      repasHorsPlan: horsPlan ? [...autres, { date: repas.date, moment: repas.moment }] : autres,
      manges: horsPlan ? suivi.manges.filter((m) => m.date !== repas.date || m.moment !== repas.moment) : suivi.manges,
      cuissons: [...suivi.cuissons, ...cuissons],
    },
  }
}
