import 'fake-indexeddb/auto'
import { IDBFactory } from 'fake-indexeddb'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { profilExemple } from '../test/profil-exemple'
import { ouvrirBase, type Base } from './base'
import { cocherArticle, lireArticlesCoches, type ArticleCoche } from './courses'
import { lireRepasHorsPlan } from './menus'
import { enregistrerProfil, lireProfil } from './profil'
import { exporter, lireSauvegarde, restaurer, serialiser } from './sauvegarde'
import { MAGASIN_ARTICLES_COCHES, MAGASIN_REPAS_HORS_PLAN, MIGRATIONS } from './schema'

let ouvertes: Base[] = []

async function ouvrir(nbMigrations = MIGRATIONS.length): Promise<Base> {
  const db = await ouvrirBase({ migrations: MIGRATIONS.slice(0, nbMigrations) })
  ouvertes.push(db)
  return db
}

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory()
})

afterEach(() => {
  for (const db of ouvertes) db.close()
  ouvertes = []
})

const POULET: ArticleCoche = { dateCourses: '2026-12-26', ingredient: 'filet-poulet' }
const RIZ: ArticleCoche = { dateCourses: '2026-12-26', ingredient: 'riz-basmati' }

describe('Articles cochés', () => {
  it('restent cochés à la réouverture de l’app, et se décochent', async () => {
    const db = await ouvrir()
    await Promise.all([cocherArticle(db, POULET, true), cocherArticle(db, RIZ, true), cocherArticle(db, RIZ, true)])
    db.close()

    const rouverte = await ouvrir()
    expect(await lireArticlesCoches(rouverte)).toEqual([POULET, RIZ])
    await cocherArticle(rouverte, POULET, false)
    expect(await lireArticlesCoches(rouverte)).toEqual([RIZ])
  })

  it('sont propres à chaque semaine', async () => {
    const db = await ouvrir()
    const suivante = { ...POULET, dateCourses: '2027-01-02' }
    await cocherArticle(db, POULET, true)
    await cocherArticle(db, suivante, true)
    await cocherArticle(db, POULET, false)
    expect(await lireArticlesCoches(db)).toEqual([suivante])
  })

  it('sont ignorés si l’ingrédient n’existe pas', async () => {
    const db = await ouvrir()
    await db.put(MAGASIN_ARTICLES_COCHES, { dateCourses: '2026-12-26', ingredient: 'inconnu' })
    expect(await lireArticlesCoches(db)).toEqual([])
  })

  it('sont restaurés par un export puis un import', async () => {
    const source = await ouvrir()
    await cocherArticle(source, POULET, true)
    const texte = serialiser(await exporter(source))

    globalThis.indexedDB = new IDBFactory()
    const cible = await ouvrir()
    await restaurer(cible, lireSauvegarde(texte, cible.version))
    expect(await lireArticlesCoches(cible)).toEqual([POULET])
  })

  it('s’ajoutent à un appareil resté en v4 sans toucher à ses données', async () => {
    const ancienne = await ouvrir(4)
    await enregistrerProfil(ancienne, profilExemple())
    await ancienne.put(MAGASIN_REPAS_HORS_PLAN, { date: '2026-12-31', moment: 'diner' })
    ancienne.close()

    const db = await ouvrir()
    expect(await lireProfil(db)).toEqual(profilExemple())
    expect(await lireRepasHorsPlan(db)).toEqual([{ date: '2026-12-31', moment: 'diner' }])
    expect(await lireArticlesCoches(db)).toEqual([])
  })
})
