import { joursEntre, type JourIso } from '../dates'
import { formaterNombre } from '../format'
import { lireNombre } from './profil'

/** Les tours qu'on peut relever ; « taille » seul désignerait aussi la hauteur du Profil. */
export const TOURS = {
  tourTailleCm: { nom: 'Tour de taille', min: 40, max: 200 },
  tourBrasCm: { nom: 'Tour de bras', min: 15, max: 70 },
} as const
export type Tour = keyof typeof TOURS

export const CLES_TOURS = Object.keys(TOURS) as Tour[]

/** Un relevé de Mensurations, un par jour au plus ; il compte au moins un tour, en centimètres. */
export type Mensurations = { jour: JourIso } & { [tour in Tour]?: number }

/** Au-delà de ce nombre de jours, on rappelle qu'un nouveau relevé est utile. */
export const JOURS_ENTRE_RELEVES = 30

/** Vrai si le dernier relevé date de plus d'un mois ; jamais avant le premier : les Mensurations sont optionnelles. */
export function releveARefaire(releves: readonly Mensurations[], aujourdhui: JourIso): boolean {
  const dernier = releves.at(-1)
  return dernier !== undefined && joursEntre(dernier.jour, aujourdhui) > JOURS_ENTRE_RELEVES
}

export interface TourReleve {
  tour: Tour
  cm: number
  /** L'écart avec le dernier relevé d'avant qui compte ce tour ; absent au premier. */
  ecartCm?: number
}

/** Les tours de ce relevé, avec leur évolution. `releves` : tous, dans l'ordre des jours. */
export function toursDuReleve(releves: readonly Mensurations[], releve: Mensurations): TourReleve[] {
  return CLES_TOURS.flatMap((tour) => {
    const cm = releve[tour]
    if (cm === undefined) return []
    const avant = releves.findLast((r) => r.jour < releve.jour && r[tour] !== undefined)?.[tour]
    return [{ tour, cm, ...(avant !== undefined && { ecartCm: Math.round((cm - avant) * 10) / 10 }) }]
  })
}

/** « +0,5 cm », « −1 cm », « stable » */
export function libelleEcart(ecartCm: number): string {
  if (ecartCm === 0) return 'stable'
  return `${ecartCm > 0 ? '+' : '−'}${formaterNombre(Math.abs(ecartCm), 1)} cm`
}

/** Le tour saisi (« 82,5 »), au dixième de centimètre ; undefined s'il est illisible ou invraisemblable. */
export function lireTour(tour: Tour, texte: string): number | undefined {
  const cm = lireNombre(texte)
  if (cm === undefined || cm < TOURS[tour].min || cm > TOURS[tour].max) return undefined
  return Math.round(cm * 10) / 10
}
