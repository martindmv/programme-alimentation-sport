import 'fake-indexeddb/auto'
import { IDBFactory } from 'fake-indexeddb'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { profilExemple } from '../test/profil-exemple'
import { ouvrirBase, type Base } from './base'
import { CLE_PROFIL, enregistrerProfil, lireProfil } from './profil'
import { MAGASIN_PROFIL } from './schema'
import { exporter, lireSauvegarde, restaurer, serialiser } from './sauvegarde'

let ouvertes: Base[] = []

async function nouvelAppareil(): Promise<Base> {
  globalThis.indexedDB = new IDBFactory()
  const db = await ouvrirBase()
  ouvertes.push(db)
  return db
}

beforeEach(() => {
  ouvertes = []
})

afterEach(() => {
  for (const db of ouvertes) db.close()
})

describe('Profil stocké', () => {
  it("est absent au premier lancement (le Questionnaire initial s'affiche)", async () => {
    const db = await nouvelAppareil()
    expect(await lireProfil(db)).toBeUndefined()
  })

  it('est présent une fois enregistré, et remplacé quand on le modifie', async () => {
    const db = await nouvelAppareil()
    await enregistrerProfil(db, profilExemple())
    await enregistrerProfil(db, { ...profilExemple(), poidsKg: 73, modifieLe: '2026-12-29T10:00:00.000Z' })

    expect(await lireProfil(db)).toEqual({ ...profilExemple(), poidsKg: 73, modifieLe: '2026-12-29T10:00:00.000Z' })
    expect(await db.count(MAGASIN_PROFIL)).toBe(1)
  })

  it('est ignoré s’il est illisible', async () => {
    const db = await nouvelAppareil()
    await db.put(MAGASIN_PROFIL, { tailleCm: 180 }, CLE_PROFIL)
    expect(await lireProfil(db)).toBeUndefined()
  })

  it("est restauré à l'identique par un export puis un import", async () => {
    const source = await nouvelAppareil()
    await enregistrerProfil(source, profilExemple())
    const texte = serialiser(await exporter(source))

    const cible = await nouvelAppareil()
    await restaurer(cible, lireSauvegarde(texte, cible.version))

    expect(await lireProfil(cible)).toEqual(profilExemple())
  })
})
