import { ajouterJours, type JourIso } from '../dates'
import { BORNES, lireNombre } from './profil'

/** Une mesure du poids, prise le matin ; une par jour. */
export interface Pesee {
  jour: JourIso
  poidsKg: number
}

/** Le Poids tendance est la moyenne des Pesées sur ce nombre de jours, celui du calcul compris. */
export const JOURS_TENDANCE = 7

/** En dessous, la moyenne suit trop l'eau et la digestion pour juger quoi que ce soit. */
export const PESEES_MIN = 3

export interface PoidsTendance {
  /** Au centième de kilo. */
  poidsKg: number
  /** Le nombre de Pesées dans la moyenne. */
  pesees: number
}

/** Les Pesées des JOURS_TENDANCE jours qui finissent ce jour-là. */
export function peseesDeLaSemaine(pesees: readonly Pesee[], jour: JourIso): Pesee[] {
  const debut = ajouterJours(jour, 1 - JOURS_TENDANCE)
  return pesees.filter((p) => debut <= p.jour && p.jour <= jour)
}

/** Le Poids tendance de ce jour ; undefined s'il y a moins de PESEES_MIN Pesées dans la semaine. */
export function poidsTendance(pesees: readonly Pesee[], jour: JourIso): PoidsTendance | undefined {
  const semaine = peseesDeLaSemaine(pesees, jour)
  if (semaine.length < PESEES_MIN) return undefined
  const somme = semaine.reduce((total, p) => total + p.poidsKg, 0)
  return { poidsKg: Math.round((somme / semaine.length) * 100) / 100, pesees: semaine.length }
}

export interface CourbePoids {
  /** Les Pesées de la période. */
  pesees: Pesee[]
  /** Le Poids tendance de chaque jour, en suites de jours qui se suivent : la courbe s'interrompt quand il n'existe pas. */
  tendance: Pesee[][]
}

/** De quoi tracer le poids du jour `debut` au jour `fin`, compris ; les Pesées d'avant comptent dans la tendance des premiers jours. */
export function courbePoids(pesees: readonly Pesee[], debut: JourIso, fin: JourIso): CourbePoids {
  const tendance: Pesee[][] = []
  let suite: Pesee[] | undefined
  for (let jour = debut; jour <= fin; jour = ajouterJours(jour, 1)) {
    const duJour = poidsTendance(pesees, jour)
    if (!duJour) {
      suite = undefined
      continue
    }
    if (!suite) tendance.push((suite = []))
    suite.push({ jour, poidsKg: duJour.poidsKg })
  }
  return { pesees: pesees.filter((p) => debut <= p.jour && p.jour <= fin), tendance }
}

/** Le poids saisi (« 71,5 »), au dixième de kilo ; undefined s'il est illisible ou hors des bornes du Profil. */
export function lirePoids(texte: string): number | undefined {
  const poids = lireNombre(texte)
  if (poids === undefined || poids < BORNES.poidsKg.min || poids > BORNES.poidsKg.max) return undefined
  return Math.round(poids * 10) / 10
}
