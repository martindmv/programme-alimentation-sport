import { ajouterJours, joursEntre, versDate, type JourIso } from '../dates'
import { formaterJourBref } from '../format'

/** Les échelles d'un graphique : des graduations rondes en hauteur, des dates rondes en largeur. */

/**
 * Des valeurs rondes à pas constant, qui encadrent `min` et `max`. `amplitude` :
 * l'écart minimal montré, pour qu'une variation infime ne passe pas pour un bond.
 */
export function graduations(min: number, max: number, amplitude: number): number[] {
  const manque = Math.max(0, amplitude - (max - min)) / 2
  // Un poids, une charge ou des répétitions ne sont jamais négatifs.
  const bas = Math.max(0, min - manque)
  const haut = Math.max(max + manque, bas + amplitude)
  const pas = pasRond((haut - bas) / 4)
  const premier = Math.floor(bas / pas + 1e-9)
  const dernier = Math.ceil(haut / pas - 1e-9)
  return Array.from({ length: dernier - premier + 1 }, (_, i) => Math.round((premier + i) * pas * 1000) / 1000)
}

/** Le premier pas de la forme 1, 2 ou 5 × 10ⁿ qui vaut au moins `brut`. */
function pasRond(brut: number): number {
  const puissance = 10 ** Math.floor(Math.log10(brut))
  return ([1, 2, 5].find((m) => m * puissance >= brut - 1e-9) ?? 10) * puissance
}

export interface RepereDate {
  jour: JourIso
  libelle: string
}

const REPERES_MAX = 5
const PAS_JOURS = [7, 14]
const PAS_MOIS = [1, 2, 3, 6, 12, 24, 60]

const moisSeul = new Intl.DateTimeFormat('fr-FR', { month: 'short' })

/** Au plus 5 dates sous l'axe : des jours espacés d'une ou deux semaines sur une courte période, sinon des débuts de mois. */
export function reperesDates(debut: JourIso, fin: JourIso): RepereDate[] {
  const duree = joursEntre(debut, fin)
  const pasJours = PAS_JOURS.find((pas) => duree / pas < REPERES_MAX)
  if (pasJours !== undefined) {
    return Array.from({ length: Math.floor(duree / pasJours) + 1 }, (_, i) => {
      const jour = ajouterJours(debut, i * pasJours)
      return { jour, libelle: formaterJourBref(versDate(jour)) }
    })
  }
  const premiers = debutsDeMois(debut, fin)
  const pasMois = PAS_MOIS.find((pas) => premiers.filter((m) => m.rang % pas === 0).length <= REPERES_MAX) ?? 120
  return premiers
    .filter((m) => m.rang % pasMois === 0)
    .map(({ jour }) => ({
      jour,
      // Janvier porte l'année : c'est elle qui situe les autres mois.
      libelle: jour.slice(5, 7) === '01' ? jour.slice(0, 4) : moisSeul.format(versDate(jour)),
    }))
}

/** Les premiers du mois de la période ; `rang` : le nombre de mois depuis l'an 0. */
function debutsDeMois(debut: JourIso, fin: JourIso): { jour: JourIso; rang: number }[] {
  const mois: { jour: JourIso; rang: number }[] = []
  let rang = Number(debut.slice(0, 4)) * 12 + Number(debut.slice(5, 7)) - 1
  for (;;) {
    const jour = `${Math.floor(rang / 12)}-${String((rang % 12) + 1).padStart(2, '0')}-01`
    if (jour > fin) return mois
    if (jour >= debut) mois.push({ jour, rang })
    rang++
  }
}
