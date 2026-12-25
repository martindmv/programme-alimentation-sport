import type { JourIso } from '../dates'
import { BORNES, lireNombre } from './profil'

/** Une mesure du poids, prise le matin ; une par jour. */
export interface Pesee {
  jour: JourIso
  poidsKg: number
}

/** Le poids saisi (« 71,5 »), au dixième de kilo ; undefined s'il est illisible ou hors des bornes du Profil. */
export function lirePoids(texte: string): number | undefined {
  const poids = lireNombre(texte)
  if (poids === undefined || poids < BORNES.poidsKg.min || poids > BORNES.poidsKg.max) return undefined
  return Math.round(poids * 10) / 10
}
