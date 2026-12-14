import { openDB, type IDBPDatabase, type IDBPTransaction } from 'idb'
import { MIGRATIONS } from './schema'

/**
 * Une migration fait passer la base de la version n à n + 1 : la migration
 * d'indice 0 crée la version 1, celle d'indice 1 la version 2, etc.
 * On n'en modifie jamais une déjà publiée : on en ajoute une nouvelle à la fin.
 */
export type Migration = (
  db: IDBPDatabase<unknown>,
  tx: IDBPTransaction<unknown, string[], 'versionchange'>,
) => void

export type Base = IDBPDatabase<unknown>

export const NOM_BASE = 'programme-alimentation-sport'

export interface OptionsBase {
  nom?: string
  migrations?: readonly Migration[]
}

/** Ouvre la base IndexedDB de l'appareil en appliquant les migrations manquantes. */
export function ouvrirBase({ nom = NOM_BASE, migrations = MIGRATIONS }: OptionsBase = {}): Promise<Base> {
  return openDB<unknown>(nom, migrations.length, {
    upgrade(db, ancienneVersion, _nouvelleVersion, tx) {
      for (let v = ancienneVersion; v < migrations.length; v++) migrations[v]!(db, tx)
    },
    blocking(_actuelle, _suivante, evenement) {
      // Une version plus récente de l'app s'ouvre dans un autre onglet : on lui cède la place.
      ;(evenement.target as IDBDatabase).close()
    },
  })
}
