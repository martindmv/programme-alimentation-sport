import 'fake-indexeddb/auto'
import { IDBFactory } from 'fake-indexeddb'
import { afterEach, describe, expect, it } from 'vitest'
import { seanceFaite } from '../test/seances-exemple'
import { ouvrirBase, type Base } from './base'
import { exporter, lireSauvegarde, restaurer, serialiser } from './sauvegarde'
import { MAGASIN_SPORTS_DECLARES, MIGRATIONS } from './schema'
import { enregistrerSeance, lireSeances } from './seances'
import { declarerSport, lireSportsDeclares } from './sports'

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

const foot = { jour: '2026-12-26', sport: 'foot' }
const tennis = { jour: '2026-12-26', sport: 'tennis' }
const footPlusTot = { jour: '2026-12-25', sport: 'foot' }

describe('Sports annexes déclarés', () => {
  it('rend les déclarations dans l’ordre des jours, une seule fois chacune', async () => {
    const db = await nouvelAppareil()
    for (const s of [tennis, foot, footPlusTot, foot]) await declarerSport(db, s, true)
    expect(await lireSportsDeclares(db)).toEqual([footPlusTot, foot, tennis])
  })

  it('annule une déclaration sans toucher aux autres', async () => {
    const db = await nouvelAppareil()
    for (const s of [foot, tennis, footPlusTot]) await declarerSport(db, s, true)
    await declarerSport(db, foot, false)
    expect(await lireSportsDeclares(db)).toEqual([footPlusTot, tennis])
  })

  it('ignore une déclaration illisible', async () => {
    const db = await nouvelAppareil()
    await db.put(MAGASIN_SPORTS_DECLARES, { jour: 'demain', sport: 'foot' })
    expect(await lireSportsDeclares(db)).toEqual([])
  })

  it('est restauré à l’identique par un export puis un import', async () => {
    const source = await nouvelAppareil()
    await declarerSport(source, foot, true)
    const texte = serialiser(await exporter(source))

    const cible = await nouvelAppareil()
    await restaurer(cible, lireSauvegarde(texte, cible.version))
    expect(await lireSportsDeclares(cible)).toEqual([foot])
  })

  it('s’ajoute à un appareil resté en v6, sans perdre ses données', async () => {
    globalThis.indexedDB = new IDBFactory()
    const seance = seanceFaite('2026-12-24', [])
    const ancienne = await ouvrirBase({ migrations: MIGRATIONS.slice(0, 6) })
    await enregistrerSeance(ancienne, seance)
    ancienne.close()
    const db = await ouvrirBase()
    ouvertes.push(db)
    expect(await lireSeances(db)).toEqual([seance])
    expect(await lireSportsDeclares(db)).toEqual([])
  })
})
