import 'fake-indexeddb/auto'
import { IDBFactory } from 'fake-indexeddb'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { ouvrirBase, type Base, type Migration } from './base'
import { MIGRATIONS, MAGASIN_REGLAGES } from './schema'
import { lireDernierExport, noterDernierExport } from './reglages'
import { enregistrerProfil, lireProfil } from './profil'
import { profilExemple } from '../test/profil-exemple'
import {
  ErreurSauvegarde,
  exporter,
  lireSauvegarde,
  nomFichierSauvegarde,
  restaurer,
  serialiser,
  type Sauvegarde,
} from './sauvegarde'

// Magasins tels que les issues suivantes en ajouteront : clé dans la valeur,
// et clé auto-incrémentée avec index. Le Profil couvre la clé hors de la valeur.
const MIGRATIONS_TEST: Migration[] = [
  ...MIGRATIONS,
  (db) => {
    db.createObjectStore('peseesTest', { keyPath: 'date' })
    const seances = db.createObjectStore('seancesTest', { keyPath: 'id', autoIncrement: true })
    seances.createIndex('parDate', 'date')
  },
]
const VERSION_TEST = MIGRATIONS_TEST.length

let ouvertes: Base[] = []

/** Un appareil vierge : une fabrique IndexedDB neuve, sans aucune base. */
function nouvelAppareil(): void {
  globalThis.indexedDB = new IDBFactory()
}

async function ouvrir(migrations: readonly Migration[] = MIGRATIONS_TEST): Promise<Base> {
  const db = await ouvrirBase({ migrations })
  ouvertes.push(db)
  return db
}

async function remplir(db: Base): Promise<void> {
  await db.put('peseesTest', { date: '2026-12-12', kg: 71.4 })
  await db.put('peseesTest', { date: '2026-12-13', kg: 71.1 })
  await db.add('seancesTest', { date: '2026-12-12', nom: 'Full body A', series: [{ exercice: 'Squat', charges: [60, 60, 62.5] }] })
  await db.add('seancesTest', { date: '2026-12-14', nom: 'Full body B', series: [] })
  await enregistrerProfil(db, profilExemple())
  await noterDernierExport(db, '2026-12-01T08:00:00.000Z')
}

async function contenu(db: Base) {
  return {
    pesees: await db.getAll('peseesTest'),
    seances: await db.getAll('seancesTest'),
    seancesParDate: await db.getAllFromIndex('seancesTest', 'parDate'),
    profil: await lireProfil(db),
    reglages: await db.getAllKeys(MAGASIN_REGLAGES),
  }
}

beforeEach(() => {
  ouvertes = []
  nouvelAppareil()
})

afterEach(() => {
  for (const db of ouvertes) db.close()
})

describe('export puis import', () => {
  it('restaure toutes les données sur un appareil vierge', async () => {
    const source = await ouvrir()
    await remplir(source)
    const avant = await contenu(source)
    const texte = serialiser(await exporter(source, new Date('2026-12-14T09:30:00Z')))

    nouvelAppareil()
    const cible = await ouvrir()
    await restaurer(cible, lireSauvegarde(texte, cible.version))

    expect(await contenu(cible)).toEqual(avant)
  })

  it("permet de continuer à ajouter des données après l'import (clés auto-incrémentées)", async () => {
    const source = await ouvrir()
    await remplir(source)
    const sauvegarde = await exporter(source)

    nouvelAppareil()
    const cible = await ouvrir()
    await restaurer(cible, sauvegarde)
    const id = await cible.add('seancesTest', { date: '2026-12-16', nom: 'Full body A', series: [] })

    expect(id).toBe(3)
  })

  it('remplace les données existantes au lieu de les fusionner', async () => {
    const source = await ouvrir()
    await source.put('peseesTest', { date: '2026-12-12', kg: 71.4 })
    const sauvegarde = await exporter(source)

    nouvelAppareil()
    const cible = await ouvrir()
    await cible.put('peseesTest', { date: '2026-12-10', kg: 70 })
    await cible.put('peseesTest', { date: '2026-12-12', kg: 99 })
    await restaurer(cible, sauvegarde)

    expect(await cible.getAll('peseesTest')).toEqual([{ date: '2026-12-12', kg: 71.4 }])
  })

  it("fait de la date de la sauvegarde restaurée la date du dernier export", async () => {
    const source = await ouvrir()
    await remplir(source)
    const sauvegarde = await exporter(source, new Date('2026-12-14T09:30:00Z'))

    nouvelAppareil()
    const cible = await ouvrir()
    await restaurer(cible, sauvegarde)

    expect(await lireDernierExport(cible)).toBe('2026-12-14T09:30:00.000Z')
  })

  it("accepte la sauvegarde d'une version antérieure de la base", async () => {
    const ancienne = await ouvrir(MIGRATIONS.slice(0, 1))
    await noterDernierExport(ancienne, '2026-12-01T08:00:00.000Z')
    const texte = serialiser(await exporter(ancienne))

    nouvelAppareil()
    const cible = await ouvrir()
    await cible.put('peseesTest', { date: '2026-12-10', kg: 70 })
    await restaurer(cible, lireSauvegarde(texte, cible.version))

    expect(await cible.getAll('peseesTest')).toEqual([])
  })
})

describe('import refusé', () => {
  const valide = (): Sauvegarde => ({
    format: 'programme-alimentation-sport',
    versionFormat: 1,
    versionSchema: 1,
    exporteLe: '2026-12-14T09:30:00.000Z',
    magasins: { reglages: [] },
  })

  it.each([
    ['un fichier qui n’est pas du JSON', 'bonjour'],
    ['un autre JSON', JSON.stringify({ nom: 'autre chose' })],
    ['un format inconnu', JSON.stringify({ ...valide(), versionFormat: 2 })],
    ['une version de base plus récente', JSON.stringify({ ...valide(), versionSchema: VERSION_TEST + 1 })],
    ['une date d’export invalide', JSON.stringify({ ...valide(), exporteLe: 'hier' })],
    ['des magasins absents', JSON.stringify({ ...valide(), magasins: undefined })],
    ['des enregistrements illisibles', JSON.stringify({ ...valide(), magasins: { pesees: [{ kg: 70 }] } })],
  ])('refuse %s', (_cas, texte) => {
    expect(() => lireSauvegarde(texte, VERSION_TEST)).toThrow(ErreurSauvegarde)
  })

  it('refuse des données inconnues de cette version sans rien modifier', async () => {
    const db = await ouvrir()
    await db.put('peseesTest', { date: '2026-12-10', kg: 70 })

    await expect(restaurer(db, { ...valide(), magasins: { magasinInconnu: [{ valeur: {} }] } })).rejects.toThrow(
      ErreurSauvegarde,
    )
    expect(await db.getAll('peseesTest')).toEqual([{ date: '2026-12-10', kg: 70 }])
  })

  it("laisse les données intactes si une écriture échoue en cours d'import", async () => {
    const db = await ouvrir()
    await remplir(db)
    const avant = await contenu(db)
    const sauvegarde: Sauvegarde = {
      ...valide(),
      versionSchema: VERSION_TEST,
      magasins: {
        peseesTest: [{ valeur: { date: '2026-12-20', kg: 72 } }, { valeur: { kg: 72.5 } }], // la seconde n'a pas de date
      },
    }

    await expect(restaurer(db, sauvegarde)).rejects.toThrow(ErreurSauvegarde)
    expect(await contenu(db)).toEqual(avant)
  })
})

describe('export', () => {
  it('produit un nom de fichier daté', async () => {
    const db = await ouvrir()
    const sauvegarde = await exporter(db, new Date('2026-12-14T09:30:00Z'))
    expect(nomFichierSauvegarde(sauvegarde)).toBe('programme-sauvegarde-2026-12-14.json')
  })

  it("refuse une donnée qu'un aller-retour JSON altérerait", async () => {
    const db = await ouvrir()
    await db.put('peseesTest', { date: '2026-12-12', prisLe: new Date() })
    await expect(exporter(db)).rejects.toThrow(ErreurSauvegarde)
  })
})

describe('ouverture de la base', () => {
  it('applique les nouvelles migrations sans perdre les données existantes', async () => {
    const v1 = await ouvrir(MIGRATIONS.slice(0, 1))
    await noterDernierExport(v1, '2026-12-01T08:00:00.000Z')
    v1.close()

    const v2 = await ouvrir()
    expect(v2.version).toBe(VERSION_TEST)
    expect([...v2.objectStoreNames].sort()).toEqual(['articlesCoches', 'bilans', 'cuissons', 'mensurations', 'menus', 'pesees', 'peseesTest', 'profil', 'reglages', 'repasHorsPlan', 'repasManges', 'reserve', 'seances', 'seancesTest', 'sportsDeclares'])
    expect(await lireDernierExport(v2)).toBe('2026-12-01T08:00:00.000Z')
  })
})
