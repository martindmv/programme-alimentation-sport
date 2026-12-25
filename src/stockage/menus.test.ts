import 'fake-indexeddb/auto'
import { IDBFactory } from 'fake-indexeddb'
import { afterEach, describe, expect, it } from 'vitest'
import { contexteMenu, proposerMenu, validerMenu, type MenuSemaine } from '../alimentation/menu'
import { profilExemple } from '../test/profil-exemple'
import { ouvrirBase, type Base } from './base'
import { enregistrerMenu, lireMenus, lireRepasHorsPlan } from './menus'
import { enregistrerProfil, lireProfil } from './profil'
import { exporter, lireSauvegarde, restaurer, serialiser } from './sauvegarde'
import { MAGASIN_MENUS, MIGRATIONS } from './schema'
import { declarerRepasHorsPlan } from './suivi'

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

function proposition(dateCourses = '2026-12-26'): MenuSemaine {
  return proposerMenu(contexteMenu({ profil: profilExemple(), dateCourses, repasHorsPlan: [], menus: [] }), {
    hasard: () => 0.5,
  })
}

const VALIDE_LE = '2026-12-26T09:00:00.000Z'

describe('Menus de la semaine stockés', () => {
  it('remplace une proposition, la valide, puis la fige', async () => {
    const db = await nouvelAppareil()
    const menu = proposition()
    await enregistrerMenu(db, menu)
    await enregistrerMenu(db, { ...menu, refusees: ['dahl-lentilles-corail'] })
    expect(await lireMenus(db)).toEqual([{ ...menu, refusees: ['dahl-lentilles-corail'] }])

    const valide = { ...menu, valideLe: VALIDE_LE }
    await enregistrerMenu(db, valide)
    await expect(enregistrerMenu(db, menu)).rejects.toThrow('déjà validé')
    expect(await lireMenus(db)).toEqual([valide])
  })

  it('garde l’Objectif nutritionnel du Menu validé, et lit les Menus validés avant qu’il existe', async () => {
    const db = await nouvelAppareil()
    const valide = validerMenu(proposition(), profilExemple(), new Date(VALIDE_LE))
    expect(valide).toMatchObject({ valideLe: VALIDE_LE, objectif: { calories: 2800, proteinesG: 129 } })
    const ancien = { ...proposition('2026-12-19'), valideLe: VALIDE_LE }
    await enregistrerMenu(db, valide)
    await enregistrerMenu(db, ancien)
    await db.put(MAGASIN_MENUS, { ...proposition('2027-01-02'), objectif: { calories: '2800' } })
    expect(await lireMenus(db)).toEqual([ancien, valide])
  })

  it('garde un Menu par jour des courses, du plus ancien au plus récent', async () => {
    const db = await nouvelAppareil()
    await enregistrerMenu(db, proposition('2027-01-02'))
    await enregistrerMenu(db, proposition('2026-12-26'))
    expect((await lireMenus(db)).map((m) => m.dateCourses)).toEqual(['2026-12-26', '2027-01-02'])
  })

  it('ignore un Menu illisible ou dont une Recette n’existe pas', async () => {
    const db = await nouvelAppareil()
    const menu = proposition()
    await db.put(MAGASIN_MENUS, { dateCourses: '2026-12-19' })
    await db.put(MAGASIN_MENUS, { ...menu, batchs: [{ ...menu.batchs[0]!, recette: 'inconnue' }] })
    expect(await lireMenus(db)).toEqual([])
  })

  it('déclare puis annule un Repas hors plan', async () => {
    const db = await nouvelAppareil()
    await declarerRepasHorsPlan(db, { date: '2026-12-31', moment: 'diner' }, true)
    await declarerRepasHorsPlan(db, { date: '2026-12-27', moment: 'dejeuner' }, true)
    await declarerRepasHorsPlan(db, { date: '2026-12-31', moment: 'diner' }, true)
    expect(await lireRepasHorsPlan(db)).toEqual([
      { date: '2026-12-27', moment: 'dejeuner' },
      { date: '2026-12-31', moment: 'diner' },
    ])
    await declarerRepasHorsPlan(db, { date: '2026-12-31', moment: 'diner' }, false)
    expect(await lireRepasHorsPlan(db)).toEqual([{ date: '2026-12-27', moment: 'dejeuner' }])
  })

  it('est restauré à l’identique par un export puis un import', async () => {
    const source = await nouvelAppareil()
    const menu = { ...proposition(), valideLe: VALIDE_LE }
    await enregistrerMenu(source, menu)
    await declarerRepasHorsPlan(source, { date: '2026-12-31', moment: 'diner' }, true)
    const texte = serialiser(await exporter(source))

    const cible = await nouvelAppareil()
    await restaurer(cible, lireSauvegarde(texte, cible.version))
    expect(await lireMenus(cible)).toEqual([menu])
    expect(await lireRepasHorsPlan(cible)).toEqual([{ date: '2026-12-31', moment: 'diner' }])
  })

  it('s’ajoute à un appareil resté en v3 sans toucher à son Profil', async () => {
    globalThis.indexedDB = new IDBFactory()
    const ancienne = await ouvrirBase({ migrations: MIGRATIONS.slice(0, 3) })
    await enregistrerProfil(ancienne, profilExemple())
    ancienne.close()

    const db = await ouvrirBase()
    ouvertes.push(db)
    expect(await lireProfil(db)).toEqual(profilExemple())
    expect(await lireMenus(db)).toEqual([])
  })
})
