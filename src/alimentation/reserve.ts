import { ajouterJours, type JourIso } from '../dates'
import type { IdIngredient } from './catalogue-ingredients'
import type { PortionsEnTrop } from './du-jour'
import { recetteDuBatch, repasDuLot, suivreMenus, type Cuisson, type LotReserve, type Suivi } from './glissement'
import { ECART_REPETITION_JOURS, estTropVieux, type MenuSemaine, type RepasPrincipal, type ReservePourMenu } from './menu'
import type { Recette } from './recettes'

/**
 * La Réserve : les portions de Batch surgelées. Une portion y entre quand
 * l'utilisateur confirme l'avoir congelée, et en sort quand un Menu validé la
 * sert, ou par une correction à la main.
 *
 * Seuls les lots congelés et leurs corrections sont stockés. Ce qui reste se
 * déduit des Menus tels qu'ils se déroulent : une portion que le glissement
 * laisse sans repas redevient donc disponible d'elle-même.
 */

const capacite = (lot: LotReserve) => lot.portions + lot.correction

/** Vrai si ces portions viennent du Batch qu'a donné cette cuisson. */
export function vientDuBatch(lot: LotReserve, { dateCourses, recette }: Pick<Cuisson, 'dateCourses' | 'recette'>): boolean {
  return lot.dateCourses === dateCourses && lot.recette === recette
}

/** Met ces portions en Réserve. Leur Batch est cuisiné : on note le jour supposé s'il n'a pas été déclaré. */
export function congeler(
  { dateCourses, batch, portions }: Pick<PortionsEnTrop, 'dateCourses' | 'batch' | 'portions'>,
  suivi: Suivi,
  aujourdhui: JourIso,
): { lot: LotReserve; cuisson?: Cuisson } {
  const { recette, legumes, cuisineLe, dateLimiteCuisson } = batch
  const id = `${dateCourses} ${recette} ${aujourdhui}`
  const deja = suivi.reserve.find((l) => l.id === id)
  return {
    lot: {
      id,
      recette,
      legumes,
      dateCourses,
      cuisineLe: cuisineLe ?? dateLimiteCuisson,
      congeleLe: aujourdhui,
      portions: portions + (deja?.portions ?? 0),
      correction: deja?.correction ?? 0,
    },
    ...(cuisineLe === undefined && { cuisson: { dateCourses, recette, jour: dateLimiteCuisson } }),
  }
}

/** Un lot ajouté à la main : des portions congelées sans que l'app le sache. */
export function lotAjoute(
  { recette, legumes, congeleLe, portions }: Pick<LotReserve, 'recette' | 'legumes' | 'congeleLe' | 'portions'>,
  maintenant: Date = new Date(),
): LotReserve {
  const id = `ajout ${maintenant.toISOString()}`
  return { id, recette, legumes, cuisineLe: congeleLe, congeleLe, portions, correction: 0 }
}

/** Ce que la Réserve offre à un prochain Menu : les portions qu'aucun Menu validé ne sert. */
export function reservePourMenu(menus: readonly MenuSemaine[], suivi: Suivi): ReservePourMenu {
  const suivis = suivreMenus(menus, suivi)
  return {
    lots: suivi.reserve
      .map((lot) => ({ ...lot, portions: capacite(lot) - repasDuLot(suivis, lot.id).length }))
      .filter((lot) => lot.portions > 0),
    servies: suivis.flatMap((m) => m.reserve),
  }
}

/** Un lot tel qu'il se trouve au congélateur. */
export interface LotAuCongelateur {
  lot: LotReserve
  recette: Recette
  legumes: readonly IdIngredient[]
  /** Les portions encore au congélateur ce jour-là, prévues ou non. */
  portions: number
  /** Les repas à venir qu'elles couvrent déjà. */
  prevues: RepasPrincipal[]
  tropVieux: boolean
  /** Le premier jour où un Menu peut les proposer, s'il est à venir. */
  proposeDes?: JourIso
}

/** L'inventaire de la Réserve, du lot le plus ancien au plus récent. La portion d'aujourd'hui est déjà sortie. */
export function inventaire(menus: readonly MenuSemaine[], suivi: Suivi, aujourdhui: JourIso): LotAuCongelateur[] {
  const suivis = suivreMenus(menus, suivi)
  return [...suivi.reserve]
    .sort((a, b) => (a.congeleLe < b.congeleLe ? -1 : a.congeleLe > b.congeleLe ? 1 : 0))
    .map((lot) => {
      const servis = repasDuLot(suivis, lot.id)
      const prevues = servis.filter((r) => r.date > aujourdhui)
      const proposeDes = ajouterJours(lot.cuisineLe, ECART_REPETITION_JOURS)
      return {
        lot,
        recette: recetteDuBatch(lot),
        legumes: lot.legumes,
        portions: capacite(lot) - (servis.length - prevues.length),
        prevues,
        tropVieux: estTropVieux(lot, aujourdhui),
        ...(proposeDes > aujourdhui && { proposeDes }),
      }
    })
    .filter(({ portions }) => portions > 0)
}
