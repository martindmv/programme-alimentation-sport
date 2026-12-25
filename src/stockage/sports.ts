import { estJourIso } from '../dates'
import type { SportDeclare } from '../entrainement/jours-suggeres'
import type { Base } from './base'
import { MAGASIN_SPORTS_DECLARES } from './schema'

/** Les Sports annexes déclarés, passés et à venir, dans l'ordre des jours ; les illisibles sont ignorés. */
export async function lireSportsDeclares(db: Base): Promise<SportDeclare[]> {
  return (await db.getAll(MAGASIN_SPORTS_DECLARES)).filter(estSportDeclare)
}

/** Déclare ce Sport annexe pour ce jour, ou annule cette déclaration. */
export async function declarerSport(db: Base, { jour, sport }: SportDeclare, declare: boolean): Promise<void> {
  if (declare) await db.put(MAGASIN_SPORTS_DECLARES, { jour, sport })
  else await db.delete(MAGASIN_SPORTS_DECLARES, [jour, sport])
}

function estSportDeclare(valeur: unknown): valeur is SportDeclare {
  return (
    typeof valeur === 'object' &&
    valeur !== null &&
    'jour' in valeur &&
    estJourIso(valeur.jour) &&
    'sport' in valeur &&
    typeof valeur.sport === 'string' &&
    valeur.sport !== ''
  )
}
