import { estJourIso, type JourIso } from '../dates'
import { CLES_TOURS, type Mensurations } from '../profil/mensurations'
import type { Base } from './base'
import { MAGASIN_MENSURATIONS } from './schema'

/** Les relevés de Mensurations, dans l'ordre des jours ; les enregistrements illisibles sont ignorés. */
export async function lireMensurations(db: Base): Promise<Mensurations[]> {
  return (await db.getAll(MAGASIN_MENSURATIONS)).filter(estReleve)
}

/** Garde ce relevé, à la place de celui du même jour s'il y en a un. */
export async function enregistrerMensurations(db: Base, releve: Mensurations): Promise<void> {
  await db.put(MAGASIN_MENSURATIONS, releve)
}

export async function supprimerMensurations(db: Base, jour: JourIso): Promise<void> {
  await db.delete(MAGASIN_MENSURATIONS, jour)
}

function estReleve(valeur: unknown): valeur is Mensurations {
  if (typeof valeur !== 'object' || valeur === null || !('jour' in valeur) || !estJourIso(valeur.jour)) return false
  const tours = CLES_TOURS.map((tour) => (valeur as Record<string, unknown>)[tour]).filter((cm) => cm !== undefined)
  return tours.length > 0 && tours.every((cm) => Number.isFinite(cm))
}
