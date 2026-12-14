import type { Base } from './base'
import { MAGASIN_REGLAGES } from './schema'

export const REGLAGE_DERNIER_EXPORT = 'dernierExport'

export async function lireDernierExport(db: Base): Promise<string | undefined> {
  const valeur: unknown = await db.get(MAGASIN_REGLAGES, REGLAGE_DERNIER_EXPORT)
  return typeof valeur === 'string' ? valeur : undefined
}

export async function noterDernierExport(db: Base, date: string): Promise<void> {
  await db.put(MAGASIN_REGLAGES, date, REGLAGE_DERNIER_EXPORT)
}
