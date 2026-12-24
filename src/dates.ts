import type { Mois } from './alimentation/ingredients'
import { JOURS, type Jour } from './profil/profil'

/**
 * Un jour du calendrier de l'appareil, « 2026-12-26 » : sans heure ni fuseau,
 * il se compare comme une chaîne et survit à un aller-retour JSON.
 */
export type JourIso = string

const JOUR_MS = 86_400_000

/** Le jour où l'on est sur l'appareil à cet instant. */
export function versJour(date: Date): JourIso {
  const deux = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${deux(date.getMonth() + 1)}-${deux(date.getDate())}`
}

/** Minuit, heure de l'appareil, pour l'affichage. */
export function versDate(jour: JourIso): Date {
  const [annee, mois, quantieme] = jour.split('-').map(Number)
  return new Date(annee!, mois! - 1, quantieme!)
}

export function estJourIso(valeur: unknown): valeur is JourIso {
  return typeof valeur === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(valeur) && !Number.isNaN(Date.parse(valeur))
}

// Les calculs se font en UTC, où chaque jour dure 24 h : les changements d'heure n'y décalent rien.
export function ajouterJours(jour: JourIso, n: number): JourIso {
  return new Date(Date.parse(jour) + n * JOUR_MS).toISOString().slice(0, 10)
}

/** Le nombre de jours de `debut` à `fin` ; négatif si `fin` est avant. */
export function joursEntre(debut: JourIso, fin: JourIso): number {
  return (Date.parse(fin) - Date.parse(debut)) / JOUR_MS
}

export function moisDuJour(jour: JourIso): Mois {
  return Number(jour.slice(5, 7)) as Mois
}

export function jourDeLaSemaine(jour: JourIso): Jour {
  const cles = Object.keys(JOURS) as Jour[]
  return cles[(new Date(Date.parse(jour)).getUTCDay() + 6) % 7]!
}
