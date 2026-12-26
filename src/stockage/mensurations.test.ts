import 'fake-indexeddb/auto'
import { IDBFactory } from 'fake-indexeddb'
import { afterEach, describe, expect, it } from 'vitest'
import { ouvrirBase, type Base } from './base'
import { enregistrerMensurations, lireMensurations, supprimerMensurations } from './mensurations'
import { exporter, lireSauvegarde, restaurer, serialiser } from './sauvegarde'
import { MAGASIN_MENSURATIONS, MIGRATIONS } from './schema'

let ouvertes: Base[] = []

async function nouvelAppareil(): Promise<Base> {
  globalThis.indexedDB = new IDBFactory()
  const db = await ouvrirBase()
  ouvertes.push(db)
  return db
}

afterEach(() => {
  for (const db of ouvertes) db.close()
  ouvertes = []
})

const JANVIER = { jour: '2027-01-04', tourTailleCm: 82, tourBrasCm: 34.2 }
const FEVRIER = { jour: '2027-02-05', tourTailleCm: 82.5 }

describe('Mensurations stockées', () => {
  it('gardent un relevé par jour, le dernier saisi, dans l’ordre des jours', async () => {
    const db = await nouvelAppareil()
    await enregistrerMensurations(db, FEVRIER)
    await enregistrerMensurations(db, { ...JANVIER, tourTailleCm: 90 })
    await enregistrerMensurations(db, JANVIER)
    expect(await lireMensurations(db)).toEqual([JANVIER, FEVRIER])
  })

  it('se suppriment', async () => {
    const db = await nouvelAppareil()
    await enregistrerMensurations(db, JANVIER)
    await enregistrerMensurations(db, FEVRIER)
    await supprimerMensurations(db, JANVIER.jour)
    expect(await lireMensurations(db)).toEqual([FEVRIER])
  })

  it('ignorent les relevés illisibles ou sans aucun tour', async () => {
    const db = await nouvelAppareil()
    await enregistrerMensurations(db, JANVIER)
    await db.put(MAGASIN_MENSURATIONS, { jour: '2027-02-05' })
    await db.put(MAGASIN_MENSURATIONS, { jour: '2027-02-06', tourTailleCm: '82' })
    await db.put(MAGASIN_MENSURATIONS, { jour: 'hier', tourTailleCm: 82 })
    expect(await lireMensurations(db)).toEqual([JANVIER])
  })

  it('sont restaurées par une sauvegarde sur un appareil vierge', async () => {
    const source = await nouvelAppareil()
    await enregistrerMensurations(source, JANVIER)
    await enregistrerMensurations(source, FEVRIER)
    const texte = serialiser(await exporter(source))

    const cible = await nouvelAppareil()
    await restaurer(cible, lireSauvegarde(texte, cible.version))
    expect(await lireMensurations(cible)).toEqual([JANVIER, FEVRIER])
  })

  it('commencent vides sur un appareil resté en v10', async () => {
    globalThis.indexedDB = new IDBFactory()
    const ancienne = await ouvrirBase({ migrations: MIGRATIONS.slice(0, 10) })
    ancienne.close()
    const db = await ouvrirBase()
    ouvertes.push(db)
    expect(await lireMensurations(db)).toEqual([])
  })
})
