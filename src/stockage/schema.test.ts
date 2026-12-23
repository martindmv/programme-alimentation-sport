import 'fake-indexeddb/auto'
import { IDBFactory } from 'fake-indexeddb'
import { beforeEach, describe, expect, it } from 'vitest'
import { profilExemple } from '../test/profil-exemple'
import type { Exclusion } from '../profil/profil'
import { ouvrirBase } from './base'
import { CLE_PROFIL, lireProfil } from './profil'
import { MAGASIN_PROFIL, MIGRATIONS } from './schema'

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory()
})

/** Un appareil resté en v2, avec ces Exclusions, puis l'app mise à jour qui ouvre la base. */
async function migrerDepuisV2(exclusions: Exclusion[]): Promise<Exclusion[] | undefined> {
  const ancienne = await ouvrirBase({ migrations: MIGRATIONS.slice(0, 2) })
  await ancienne.put(MAGASIN_PROFIL, { ...profilExemple(), exclusions }, CLE_PROFIL)
  ancienne.close()

  const db = await ouvrirBase()
  const profil = await lireProfil(db)
  db.close()
  return profil?.exclusions
}

describe('Migration v3 : « épicé » devient « pimenté »', () => {
  it('renomme l’étiquette dans les Exclusions du Profil, à sa place', async () => {
    const exclusions = await migrerDepuisV2([
      { type: 'ingredient', valeur: 'coriandre' },
      { type: 'etiquette', valeur: 'épicé' },
      { type: 'etiquette', valeur: 'wrap' },
    ])
    expect(exclusions).toEqual([
      { type: 'ingredient', valeur: 'coriandre' },
      { type: 'etiquette', valeur: 'pimenté' },
      { type: 'etiquette', valeur: 'wrap' },
    ])
  })

  it('retire « épicé » sans créer de doublon si « pimenté » était déjà exclu', async () => {
    const exclusions = await migrerDepuisV2([
      { type: 'etiquette', valeur: 'pimenté' },
      { type: 'etiquette', valeur: 'épicé' },
    ])
    expect(exclusions).toEqual([{ type: 'etiquette', valeur: 'pimenté' }])
  })

  it('ne touche ni à un ingrédient nommé « épicé » ni aux autres Exclusions', async () => {
    const avant: Exclusion[] = [
      { type: 'ingredient', valeur: 'épicé' },
      { type: 'etiquette', valeur: 'wrap' },
    ]
    expect(await migrerDepuisV2(avant)).toEqual(avant)
  })

  it('passe sans erreur sur un appareil sans Profil', async () => {
    const db = await ouvrirBase()
    expect(db.version).toBe(MIGRATIONS.length)
    expect(await lireProfil(db)).toBeUndefined()
    db.close()
  })
})
