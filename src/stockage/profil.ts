import type { Base } from './base'
import { MAGASIN_PROFIL } from './schema'
import { verifierProfil } from '../profil/questions'
import type { Profil } from '../profil/profil'

/** Un seul Profil par appareil : l'unique enregistrement du magasin, sous cette clé. */
export const CLE_PROFIL = 'profil'

/**
 * Le Profil de l'appareil, ou undefined s'il n'y en a pas encore (premier
 * lancement) ou si l'enregistrement est illisible.
 */
export async function lireProfil(db: Base): Promise<Profil | undefined> {
  return verifierProfil(await db.get(MAGASIN_PROFIL, CLE_PROFIL))
}

export async function enregistrerProfil(db: Base, profil: Profil): Promise<void> {
  await db.put(MAGASIN_PROFIL, profil, CLE_PROFIL)
}
