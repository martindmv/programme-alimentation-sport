import { estJourIso, type JourIso } from '../dates'
import type { Pesee } from '../profil/pesees'
import type { Base } from './base'
import { MAGASIN_PESEES } from './schema'

/** La Pesée de ce jour, s'il y en a une de lisible. */
export async function lirePesee(db: Base, jour: JourIso): Promise<Pesee | undefined> {
  const valeur: unknown = await db.get(MAGASIN_PESEES, jour)
  return estPesee(valeur) ? valeur : undefined
}

/** Garde la Pesée du jour ; une seconde le même jour remplace la première. */
export async function enregistrerPesee(db: Base, { jour, poidsKg }: Pesee): Promise<void> {
  await db.put(MAGASIN_PESEES, { jour, poidsKg })
}

function estPesee(valeur: unknown): valeur is Pesee {
  return (
    typeof valeur === 'object' &&
    valeur !== null &&
    'jour' in valeur &&
    estJourIso(valeur.jour) &&
    'poidsKg' in valeur &&
    typeof valeur.poidsKg === 'number' &&
    Number.isFinite(valeur.poidsKg)
  )
}
