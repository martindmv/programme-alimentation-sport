const dateLongue = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long' })
const jourDuMois = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
const jourCourt = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric' })
const jourBref = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short' })
const dateEtHeure = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long', timeStyle: 'short' })

/** « 14 décembre 2026 » */
export function formaterDate(iso: string): string {
  return dateLongue.format(new Date(iso))
}

/** « 14 déc. » */
export function formaterJourBref(date: Date): string {
  return jourBref.format(date)
}

/** « 14 décembre 2026 » */
export function formaterJourAnnee(date: Date): string {
  return dateLongue.format(date)
}

/** « mercredi 23 décembre » */
export function formaterJour(date: Date): string {
  return jourDuMois.format(date)
}

/** « mercredi 23 » */
export function formaterJourCourt(date: Date): string {
  return jourCourt.format(date)
}

/** « 14 décembre 2026 à 10:30 » */
export function formaterDateHeure(iso: string): string {
  return dateEtHeure.format(new Date(iso))
}

const nombres = new Map<number, Intl.NumberFormat>()

/** « 2 800 », « 1,47 » : séparateurs français, au plus `decimales` décimales. */
export function formaterNombre(valeur: number, decimales = 0): string {
  let format = nombres.get(decimales)
  if (!format) {
    format = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: decimales })
    nombres.set(decimales, format)
  }
  return format.format(valeur)
}
