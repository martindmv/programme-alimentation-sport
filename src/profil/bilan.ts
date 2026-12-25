import { priseViseeG } from '../alimentation/objectif'
import { ajouterJours, joursEntre, versDate, type JourIso } from '../dates'
import { formaterJour, formaterNombre } from '../format'
import { JOURS_TENDANCE, PESEES_MIN, peseesDeLaSemaine, poidsTendance, type Pesee } from './pesees'
import type { Profil } from './profil'

/**
 * Le Bilan : toutes les 2 semaines, il compare l'évolution du Poids tendance à
 * la prise visée et ajuste l'Objectif nutritionnel de ±150 kcal par jour si besoin.
 *
 * - Il part d'un Poids tendance de référence : celui du Bilan précédent, ou
 *   celui de la première semaine de Pesées.
 * - Il se fait un jour de Pesée, dès que 2 semaines ont passé et que la semaine
 *   écoulée compte PESEES_MIN Pesées ; sinon il est reporté jusque-là.
 * - Après REPORT_MAX_JOURS sans avoir pu se faire, la référence est trop
 *   ancienne : les Pesées suivantes en donnent une nouvelle.
 */

export const JOURS_ENTRE_BILANS = 14
export const REPORT_MAX_JOURS = 28
export const AJUSTEMENT_KCAL = 150

/** Un Poids tendance et son jour, en kilos au centième. */
export interface Reference {
  jour: JourIso
  tendanceKg: number
}

export interface Bilan extends Reference {
  /** Le Poids tendance auquel celui du Bilan est comparé. */
  reference: Reference
  /** Ce que ce Bilan change à l'Objectif nutritionnel, en kcal par jour : 0, 150 ou −150. */
  ajustementKcal: number
}

/** L'évolution du Poids tendance en grammes par semaine, arrondie à la dizaine comme la prise visée. */
export function evolutionG({ jour, tendanceKg, reference }: Omit<Bilan, 'ajustementKcal'>): number {
  const semaines = joursEntre(reference.jour, jour) / 7
  const g = (tendanceKg - reference.tendanceKg) * 1000
  return Math.round(g / semaines / 10) * 10
}

/** La prise de poids que ce Bilan attendait, en grammes par semaine. */
export function priseAttendueG({ reference }: Pick<Bilan, 'reference'>): { min: number; max: number } {
  return priseViseeG(reference.tendanceKg)
}

/** Juge l'évolution entre deux Poids tendance. */
export function jugerEvolution(reference: Reference, { jour, tendanceKg }: Reference): Bilan {
  const comparaison = { jour, tendanceKg, reference }
  const evolution = evolutionG(comparaison)
  const { min, max } = priseAttendueG(comparaison)
  const sens = evolution < min ? 1 : evolution > max ? -1 : 0
  return { ...comparaison, ajustementKcal: sens * AJUSTEMENT_KCAL }
}

/** Le Poids tendance de la première semaine : au plus tôt 7 jours après la première Pesée, un jour de Pesée. */
function premiereReference(pesees: readonly Pesee[]): Reference | undefined {
  const premiere = pesees[0]
  if (!premiere) return undefined
  const auPlusTot = ajouterJours(premiere.jour, JOURS_TENDANCE - 1)
  for (const { jour } of pesees) {
    const tendance = jour >= auPlusTot ? poidsTendance(pesees, jour) : undefined
    if (tendance) return { jour, tendanceKg: tendance.poidsKg }
  }
  return undefined
}

/** La référence du prochain Bilan, vue de ce jour ; undefined tant qu'il n'y a pas assez de Pesées. */
function referenceEnCours(
  pesees: readonly Pesee[],
  dernier: Bilan | undefined,
  jour: JourIso,
): Reference | undefined {
  let reference = dernier ? { jour: dernier.jour, tendanceKg: dernier.tendanceKg } : premiereReference(pesees)
  while (reference && joursEntre(reference.jour, jour) > REPORT_MAX_JOURS) {
    const limite = ajouterJours(reference.jour, REPORT_MAX_JOURS)
    reference = premiereReference(pesees.filter((p) => p.jour > limite))
  }
  return reference
}

/** Le Bilan que permet la dernière Pesée, s'il est temps de le faire. `pesees` : dans l'ordre des jours. */
export function faireBilan(pesees: readonly Pesee[], dernier: Bilan | undefined): Bilan | undefined {
  const jour = pesees.at(-1)?.jour
  if (jour === undefined) return undefined
  const reference = referenceEnCours(pesees, dernier, jour)
  if (!reference || joursEntre(reference.jour, jour) < JOURS_ENTRE_BILANS) return undefined
  const tendance = poidsTendance(pesees, jour)
  return tendance && jugerEvolution(reference, { jour, tendanceKg: tendance.poidsKg })
}

/** Ce qui sépare du prochain Bilan. */
export type ProchainBilan =
  /** Pas encore de Poids tendance de référence. */
  | { etat: 'sans-reference' }
  | { etat: 'prevu'; jour: JourIso }
  /** Il se fera à la prochaine Pesée. */
  | { etat: 'attendu' }
  /** Il est temps, mais il manque des Pesées. */
  | { etat: 'reporte' }

export function prochainBilan(
  pesees: readonly Pesee[],
  dernier: Bilan | undefined,
  aujourdhui: JourIso,
): ProchainBilan {
  const reference = referenceEnCours(pesees, dernier, aujourdhui)
  if (!reference) return { etat: 'sans-reference' }
  const prevu = ajouterJours(reference.jour, JOURS_ENTRE_BILANS)
  if (aujourdhui < prevu) return { etat: 'prevu', jour: prevu }
  const peseAujourdhui = pesees.at(-1)?.jour === aujourdhui
  const prochaine = peseAujourdhui ? ajouterJours(aujourdhui, 1) : aujourdhui
  return { etat: peseesDeLaSemaine(pesees, prochaine).length + 1 >= PESEES_MIN ? 'attendu' : 'reporte' }
}

// ———————————————————— Noter une Pesée ————————————————————

/** Les Pesées et les Bilans, chacun dans l'ordre des jours. */
export interface SuiviPoids {
  pesees: readonly Pesee[]
  bilans: readonly Bilan[]
}

/** Ce qu'une Pesée change : le Bilan qu'elle permet révise aussitôt le Profil. */
export interface PeseeNotee extends SuiviPoids {
  profil: Profil
}

/**
 * Note une Pesée, nouvelle ou corrigée. Si elle compte dans le Poids tendance
 * du dernier Bilan, ce Bilan est refait ; les plus anciens ne bougent plus.
 */
export function noterPesee({ pesees, bilans }: SuiviPoids, profil: Profil, pesee: Pesee): PeseeNotee {
  const suite: PeseeNotee = {
    pesees: [...pesees.filter((p) => p.jour !== pesee.jour), pesee].sort((a, b) => (a.jour < b.jour ? -1 : 1)),
    bilans,
    profil,
  }
  const dernier = bilans.at(-1)
  if (dernier && peseesDeLaSemaine([pesee], dernier.jour).length > 0) {
    const tendance = poidsTendance(suite.pesees, dernier.jour)
    if (tendance && tendance.poidsKg !== dernier.tendanceKg) {
      suite.bilans = bilans.slice(0, -1)
      suite.profil = ajuster(profil, -dernier.ajustementKcal)
      ajouter(suite, jugerEvolution(dernier.reference, { jour: dernier.jour, tendanceKg: tendance.poidsKg }))
    }
  }
  const nouveau = faireBilan(suite.pesees, suite.bilans.at(-1))
  if (nouveau) ajouter(suite, nouveau)
  return suite
}

function ajouter(suite: PeseeNotee, bilan: Bilan): void {
  suite.bilans = [...suite.bilans, bilan]
  suite.profil = { ...ajuster(suite.profil, bilan.ajustementKcal), poidsKg: Math.round(bilan.tendanceKg * 10) / 10 }
}

function ajuster(profil: Profil, kcal: number): Profil {
  return { ...profil, ajustementKcal: (profil.ajustementKcal ?? 0) + kcal }
}

// ———————————————————— Libellés ————————————————————

/** En dessous, en grammes par semaine, le poids est dit stable. */
const STABLE_G = 50

/** Le résultat du Bilan, en une phrase. */
export function libelleBilan(bilan: Bilan): string {
  const { ajustementKcal } = bilan
  const evolution = evolutionG(bilan)
  const { min, max } = priseAttendueG(bilan)
  const g = (valeur: number) => `${formaterNombre(Math.abs(valeur))} g`
  const visee = `${formaterNombre(min)} à ${g(max)}`
  const kcal = `${formaterNombre(Math.abs(ajustementKcal))} kcal par jour`

  if (ajustementKcal === 0) return `Vous prenez ${g(evolution)} par semaine, dans les ${visee} visés : rien à changer.`
  if (ajustementKcal < 0) {
    return `Vous prenez ${g(evolution)} par semaine, plus que les ${visee} visés : on retire ${kcal}, pour prendre surtout du muscle.`
  }
  if (evolution <= -STABLE_G) {
    return `Votre Poids tendance a baissé de ${g(evolution)} par semaine, pour une prise visée de ${visee} : on ajoute ${kcal}.`
  }
  if (evolution < STABLE_G) {
    return `Votre Poids tendance est stable, pour une prise visée de ${visee} par semaine : on ajoute ${kcal}.`
  }
  return `Vous prenez ${g(evolution)} par semaine, un peu moins que les ${visee} visés : on ajoute ${kcal}.`
}

export function libelleProchainBilan(prochain: ProchainBilan): string {
  switch (prochain.etat) {
    case 'sans-reference':
      return `Le premier Bilan se fera 2 semaines après une première semaine d’au moins ${PESEES_MIN} Pesées.`
    case 'prevu':
      return `Prochain Bilan à partir du ${formaterJour(versDate(prochain.jour))}.`
    case 'attendu':
      return 'Le Bilan se fera à votre prochaine Pesée.'
    case 'reporte':
      return `Bilan reporté : il se fera dès que 7 jours compteront ${PESEES_MIN} Pesées.`
  }
}
