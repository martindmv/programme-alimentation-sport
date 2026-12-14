const dateLongue = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long' })
const dateEtHeure = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long', timeStyle: 'short' })

/** « 14 décembre 2026 » */
export function formaterDate(iso: string): string {
  return dateLongue.format(new Date(iso))
}

/** « 14 décembre 2026 à 10:30 » */
export function formaterDateHeure(iso: string): string {
  return dateEtHeure.format(new Date(iso))
}
