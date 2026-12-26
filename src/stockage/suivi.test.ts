import 'fake-indexeddb/auto'
import { IDBFactory } from 'fake-indexeddb'
import { afterEach, describe, expect, it } from 'vitest'
import type { Cuisson, LotReserve, RepasMange } from '../alimentation/glissement'
import { profilExemple } from '../test/profil-exemple'
import { ouvrirBase, type Base } from './base'
import { enregistrerProfil, lireProfil } from './profil'
import { exporter, lireSauvegarde, restaurer, serialiser } from './sauvegarde'
import { MAGASIN_CUISSONS, MAGASIN_REPAS_MANGES, MAGASIN_RESERVE, MIGRATIONS } from './schema'
import { declarerRepasHorsPlan, enregistrerLot, lireSuivi, noterCuisson, noterRepasMange, supprimerLot } from './suivi'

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
const VIDE = { repasHorsPlan: [], manges: [], cuissons: [], reserve: [] }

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
      reserve: [],
    })
    await declarerRepasHorsPlan(db, { date: '2026-12-28', moment: 'diner' }, false)
    expect((await lireSuivi(db)).repasHorsPlan).toEqual([])
  })

  it('ignore les enregistrements illisibles', async () => {
    const db = await nouvelAppareil()
    await db.put(MAGASIN_REPAS_MANGES, { date: '2026-12-28', id: 'diner', moment: 'souper', plat: '', aliments: [] })
    await db.put(MAGASIN_REPAS_MANGES, { ...GOUTER, aliments: [{ nom: 'Skyr' }] })
    await db.put(MAGASIN_CUISSONS, { ...CUISSON, jour: 'lundi' })
    expect(await lireSuivi(db)).toEqual(VIDE)
  })

  it('est restauré à l’identique par un export puis un import', async () => {
    const source = await nouvelAppareil()
    await noterRepasMange(source, DINER, true)
    await noterCuisson(source, CUISSON, true)
    const texte = serialiser(await exporter(source))

    const cible = await nouvelAppareil()
    await restaurer(cible, lireSauvegarde(texte, cible.version))
    expect(await lireSuivi(cible)).toEqual({ ...VIDE, manges: [DINER], cuissons: [CUISSON] })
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

describe('Réserve stockée', () => {
  const LOT: LotReserve = {
    id: '2026-12-26 poulet-riz-legume 2026-12-29',
    recette: 'poulet-riz-legume',
    legumes: ['carotte'],
    dateCourses: '2026-12-26',
    cuisineLe: '2026-12-27',
    congeleLe: '2026-12-29',
    portions: 2,
    correction: 0,
  }
  const { dateCourses: _, ...sansMenu } = LOT
  const AJOUTE: LotReserve = { ...sansMenu, id: 'ajout' }

  it('garde un lot avec la cuisson de son Batch, puis sa correction', async () => {
    const db = await nouvelAppareil()
    await enregistrerLot(db, LOT, CUISSON)
    expect(await lireSuivi(db)).toEqual({ ...VIDE, cuissons: [CUISSON], reserve: [LOT] })
    await enregistrerLot(db, { ...LOT, correction: -1 })
    expect((await lireSuivi(db)).reserve).toEqual([{ ...LOT, correction: -1 }])
    await supprimerLot(db, LOT.id)
    expect((await lireSuivi(db)).reserve).toEqual([])
  })

  it('annuler une cuisson retire de la Réserve les portions de ce Batch, et elles seules', async () => {
    const db = await nouvelAppareil()
    await enregistrerLot(db, LOT, CUISSON)
    await enregistrerLot(db, AJOUTE)
    await noterCuisson(db, CUISSON, false)
    expect(await lireSuivi(db)).toEqual({ ...VIDE, reserve: [AJOUTE] })
  })

  it('ignore un lot illisible', async () => {
    const db = await nouvelAppareil()
    await db.put(MAGASIN_RESERVE, { ...LOT, recette: 'inconnue' })
    await db.put(MAGASIN_RESERVE, { ...LOT, id: 'b', congeleLe: 'hier' })
    await db.put(MAGASIN_RESERVE, { ...LOT, id: 'c', portions: 1.5 })
    expect(await lireSuivi(db)).toEqual(VIDE)
  })

  it('est restaurée à l’identique, et s’ajoute à un appareil resté en v9', async () => {
    const source = await nouvelAppareil()
    await enregistrerLot(source, LOT, CUISSON)
    const texte = serialiser(await exporter(source))
    const cible = await nouvelAppareil()
    await restaurer(cible, lireSauvegarde(texte, cible.version))
    expect(await lireSuivi(cible)).toEqual({ ...VIDE, cuissons: [CUISSON], reserve: [LOT] })

    globalThis.indexedDB = new IDBFactory()
    const ancienne = await ouvrirBase({ migrations: MIGRATIONS.slice(0, 9) })
    await ancienne.put(MAGASIN_CUISSONS, CUISSON)
    ancienne.close()
    const db = await ouvrirBase()
    ouvertes.push(db)
    expect(await lireSuivi(db)).toEqual({ ...VIDE, cuissons: [CUISSON] })
  })
})
