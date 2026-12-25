import 'fake-indexeddb/auto'
import { IDBFactory } from 'fake-indexeddb'
import { afterEach, describe, expect, it } from 'vitest'
import { ajouterJours } from '../dates'
import { reponsesDuProfil } from '../profil/profil'
import { finaliserProfil } from '../profil/questions'
import { profilExemple } from '../test/profil-exemple'
import { ouvrirBase, type Base } from './base'
import { enregistrerPesee, lireSuiviPoids } from './pesees'
import { CLE_PROFIL, enregistrerProfil, lireProfil } from './profil'
import { exporter, lireSauvegarde, restaurer, serialiser } from './sauvegarde'
import { MAGASIN_BILANS, MAGASIN_PESEES, MAGASIN_PROFIL, MIGRATIONS } from './schema'

let ouvertes: Base[] = []

async function nouvelAppareil(): Promise<Base> {
  globalThis.indexedDB = new IDBFactory()
  const db = await ouvrirBase()
  ouvertes.push(db)
  await enregistrerProfil(db, profilExemple())
  return db
}

afterEach(() => {
  for (const db of ouvertes) db.close()
  ouvertes = []
})

const J1 = '2027-01-04'

/** 3 semaines au même poids, pesées chaque matin : un Bilan se fait le 21e jour. */
async function troisSemainesStables(db: Base) {
  for (let n = 0; n < 21; n++) await enregistrerPesee(db, { jour: ajouterJours(J1, n), poidsKg: 72 })
}
const BILAN = {
  jour: '2027-01-24',
  tendanceKg: 72,
  reference: { jour: '2027-01-10', tendanceKg: 72 },
  ajustementKcal: 150,
}

describe('Pesées et Bilans stockés', () => {
  it('garde une Pesée par jour, la dernière saisie, dans l’ordre des jours', async () => {
    const db = await nouvelAppareil()
    await enregistrerPesee(db, { jour: '2026-12-28', poidsKg: 71.5 })
    await enregistrerPesee(db, { jour: '2026-12-26', poidsKg: 71.2 })
    const suite = await enregistrerPesee(db, { jour: '2026-12-28', poidsKg: 71.4 })
    const pesees = [
      { jour: '2026-12-26', poidsKg: 71.2 },
      { jour: '2026-12-28', poidsKg: 71.4 },
    ]
    expect(suite).toEqual({ pesees, bilans: [], profil: profilExemple() })
    expect(await lireSuiviPoids(db)).toEqual({ pesees, bilans: [] })
  })

  it('écrit le Bilan et le Profil révisé avec la Pesée qui le permet', async () => {
    const db = await nouvelAppareil()
    await troisSemainesStables(db)
    expect((await lireSuiviPoids(db)).bilans).toEqual([BILAN])
    expect(await lireProfil(db)).toEqual({ ...profilExemple(), poidsKg: 72, ajustementKcal: 150 })
  })

  it('remplace le Bilan refait après une correction', async () => {
    const db = await nouvelAppareil()
    await troisSemainesStables(db)
    await enregistrerPesee(db, { jour: '2027-01-24', poidsKg: 82 })
    expect((await lireSuiviPoids(db)).bilans).toEqual([{ ...BILAN, tendanceKg: 73.43, ajustementKcal: -150 }])
    expect((await lireProfil(db))?.ajustementKcal).toBe(-150)
  })

  it('n’écrit rien sans Profil lisible', async () => {
    const db = await nouvelAppareil()
    await db.delete(MAGASIN_PROFIL, CLE_PROFIL)
    await expect(enregistrerPesee(db, { jour: J1, poidsKg: 72 })).rejects.toThrow('Profil')
    expect(await lireSuiviPoids(db)).toEqual({ pesees: [], bilans: [] })
  })

  it('l’ajustement survit au Questionnaire rejoué', async () => {
    const db = await nouvelAppareil()
    await troisSemainesStables(db)
    const rejoue = finaliserProfil({ ...reponsesDuProfil((await lireProfil(db))!), seancesParSemaine: 4 })
    expect(rejoue).toMatchObject({ ajustementKcal: 150, poidsKg: 72, seancesParSemaine: 4 })
  })

  it('ignore les enregistrements illisibles', async () => {
    const db = await nouvelAppareil()
    await db.put(MAGASIN_PESEES, { jour: '2026-12-28', poidsKg: '71' })
    await db.put(MAGASIN_BILANS, { ...BILAN, reference: undefined })
    await db.put(MAGASIN_BILANS, { ...BILAN, jour: '2027-02-07', ajustementKcal: '150' })
    expect(await lireSuiviPoids(db)).toEqual({ pesees: [], bilans: [] })
    await db.put(MAGASIN_PROFIL, { ...profilExemple(), ajustementKcal: '150' }, CLE_PROFIL)
    expect(await lireProfil(db)).toBeUndefined()
  })

  it('est restauré à l’identique par un export puis un import', async () => {
    const source = await nouvelAppareil()
    await troisSemainesStables(source)
    const texte = serialiser(await exporter(source))

    const cible = await nouvelAppareil()
    await restaurer(cible, lireSauvegarde(texte, cible.version))
    expect(await lireSuiviPoids(cible)).toEqual(await lireSuiviPoids(source))
    expect(await lireProfil(cible)).toEqual(await lireProfil(source))
  })

  it('reprend les Pesées d’un appareil resté en v8', async () => {
    globalThis.indexedDB = new IDBFactory()
    const ancienne = await ouvrirBase({ migrations: MIGRATIONS.slice(0, 8) })
    await enregistrerProfil(ancienne, profilExemple())
    await ancienne.put(MAGASIN_PESEES, { jour: '2026-12-25', poidsKg: 71.5 })
    ancienne.close()

    const db = await ouvrirBase()
    ouvertes.push(db)
    expect(await lireSuiviPoids(db)).toEqual({ pesees: [{ jour: '2026-12-25', poidsKg: 71.5 }], bilans: [] })
  })
})
