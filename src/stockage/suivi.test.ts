import 'fake-indexeddb/auto'
import { IDBFactory } from 'fake-indexeddb'
import { afterEach, describe, expect, it } from 'vitest'
import type { Cuisson, RepasMange } from '../alimentation/glissement'
import { profilExemple } from '../test/profil-exemple'
import { ouvrirBase, type Base } from './base'
import { enregistrerPesee, lirePesee } from './pesees'
import { enregistrerProfil, lireProfil } from './profil'
import { exporter, lireSauvegarde, restaurer, serialiser } from './sauvegarde'
import { MAGASIN_CUISSONS, MAGASIN_PESEES, MAGASIN_REPAS_MANGES, MIGRATIONS } from './schema'
import { declarerRepasHorsPlan, lireSuivi, noterCuisson, noterRepasMange } from './suivi'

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

const DINER: RepasMange = {
  date: '2026-12-28',
  id: 'diner',
  moment: 'diner',
  plat: 'Poulet, riz et légume',
  precision: 'portion 2 sur 4',
  recette: 'poulet-riz-legume',
  aliments: [{ nom: 'Filet de poulet', quantite: '180 g', kcal: 200 }],
}
const GOUTER: RepasMange = { date: '2026-12-28', id: 'gouter', moment: 'gouter', plat: 'Skyr et fruit', aliments: [] }
const CUISSON: Cuisson = { dateCourses: '2026-12-26', recette: 'poulet-riz-legume', jour: '2026-12-27' }
const VIDE = { repasHorsPlan: [], manges: [], cuissons: [] }

describe('Suivi du quotidien stocké', () => {
  it('note puis oublie un repas mangé et une cuisson', async () => {
    const db = await nouvelAppareil()
    expect(await lireSuivi(db)).toEqual(VIDE)
    await noterRepasMange(db, DINER, true)
    await noterCuisson(db, CUISSON, true)
    expect(await lireSuivi(db)).toEqual({ ...VIDE, manges: [DINER], cuissons: [CUISSON] })
    await noterRepasMange(db, DINER, false)
    await noterCuisson(db, CUISSON, false)
    expect(await lireSuivi(db)).toEqual(VIDE)
  })

  it('un Repas hors plan n’est plus mangé, et note les cuissons supposées en même temps', async () => {
    const db = await nouvelAppareil()
    await noterRepasMange(db, DINER, true)
    await noterRepasMange(db, GOUTER, true)
    await declarerRepasHorsPlan(db, { date: '2026-12-28', moment: 'diner' }, true, [CUISSON])
    expect(await lireSuivi(db)).toEqual({
      repasHorsPlan: [{ date: '2026-12-28', moment: 'diner' }],
      manges: [GOUTER],
      cuissons: [CUISSON],
    })
    await declarerRepasHorsPlan(db, { date: '2026-12-28', moment: 'diner' }, false)
    expect((await lireSuivi(db)).repasHorsPlan).toEqual([])
  })

  it('garde une Pesée par jour, la dernière saisie', async () => {
    const db = await nouvelAppareil()
    expect(await lirePesee(db, '2026-12-28')).toBeUndefined()
    await enregistrerPesee(db, { jour: '2026-12-28', poidsKg: 71.5 })
    await enregistrerPesee(db, { jour: '2026-12-28', poidsKg: 71.4 })
    expect(await lirePesee(db, '2026-12-28')).toEqual({ jour: '2026-12-28', poidsKg: 71.4 })
    expect(await lirePesee(db, '2026-12-29')).toBeUndefined()
  })

  it('ignore les enregistrements illisibles', async () => {
    const db = await nouvelAppareil()
    await db.put(MAGASIN_REPAS_MANGES, { date: '2026-12-28', id: 'diner', moment: 'souper', plat: '', aliments: [] })
    await db.put(MAGASIN_REPAS_MANGES, { ...GOUTER, aliments: [{ nom: 'Skyr' }] })
    await db.put(MAGASIN_CUISSONS, { ...CUISSON, jour: 'lundi' })
    await db.put(MAGASIN_PESEES, { jour: '2026-12-28', poidsKg: '71' })
    expect(await lireSuivi(db)).toEqual(VIDE)
    expect(await lirePesee(db, '2026-12-28')).toBeUndefined()
  })

  it('est restauré à l’identique par un export puis un import', async () => {
    const source = await nouvelAppareil()
    await noterRepasMange(source, DINER, true)
    await noterCuisson(source, CUISSON, true)
    await enregistrerPesee(source, { jour: '2026-12-28', poidsKg: 71.5 })
    const texte = serialiser(await exporter(source))

    const cible = await nouvelAppareil()
    await restaurer(cible, lireSauvegarde(texte, cible.version))
    expect(await lireSuivi(cible)).toEqual({ ...VIDE, manges: [DINER], cuissons: [CUISSON] })
    expect(await lirePesee(cible, '2026-12-28')).toEqual({ jour: '2026-12-28', poidsKg: 71.5 })
  })

  it('s’ajoute à un appareil resté en v7 sans toucher à ses données', async () => {
    globalThis.indexedDB = new IDBFactory()
    const ancienne = await ouvrirBase({ migrations: MIGRATIONS.slice(0, 7) })
    await enregistrerProfil(ancienne, profilExemple())
    await ancienne.put('repasHorsPlan', { date: '2026-12-28', moment: 'diner' })
    ancienne.close()

    const db = await ouvrirBase()
    ouvertes.push(db)
    expect(await lireProfil(db)).toEqual(profilExemple())
    expect(await lireSuivi(db)).toEqual({ ...VIDE, repasHorsPlan: [{ date: '2026-12-28', moment: 'diner' }] })
  })
})
