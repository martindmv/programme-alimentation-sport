import 'fake-indexeddb/auto'
import { IDBFactory } from 'fake-indexeddb'
import { afterEach, describe, expect, it } from 'vitest'
import { commencerSeance, noterSerie, terminerSeance } from '../entrainement/deroule'
import { construireRotation, prochaineSeance } from '../entrainement/rotation'
import { fait, seanceFaite } from '../test/seances-exemple'
import { profilExemple } from '../test/profil-exemple'
import { ouvrirBase, type Base } from './base'
import { enregistrerProfil, lireProfil } from './profil'
import { exporter, lireSauvegarde, restaurer, serialiser } from './sauvegarde'
import { MAGASIN_SEANCES, MIGRATIONS } from './schema'
import { enregistrerSeance, lireSeances, supprimerSeance } from './seances'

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

const MAINTENANT = new Date('2027-01-04T17:00:00.000Z')
const commencee = commencerSeance(prochaineSeance(construireRotation(profilExemple())), undefined, MAINTENANT)

describe('Séances stockées', () => {
  it('garde une seule Séance de son début à sa fin', async () => {
    const db = await nouvelAppareil()
    await enregistrerSeance(db, commencee)
    const entamee = noterSerie(commencee, 'squat-barre', { chargeKg: 42.5, reps: 9 }, MAINTENANT)
    await enregistrerSeance(db, entamee)
    expect(await lireSeances(db)).toEqual([entamee])
    const terminee = terminerSeance(entamee, MAINTENANT)
    await enregistrerSeance(db, terminee)
    expect(await lireSeances(db)).toEqual([terminee])
  })

  it('efface une Séance abandonnée, sans toucher aux autres', async () => {
    const db = await nouvelAppareil()
    const ancienne = seanceFaite('2027-01-02', [fait('squat-barre', 40, [8, 8, 8])])
    await enregistrerSeance(db, commencee)
    await enregistrerSeance(db, ancienne)
    await supprimerSeance(db, commencee)
    expect(await lireSeances(db)).toEqual([ancienne])
  })

  it('ignore une Séance illisible ou dont un exercice n’existe pas', async () => {
    const db = await nouvelAppareil()
    await db.put(MAGASIN_SEANCES, { debut: '2027-01-01T10:00:00.000Z' })
    await db.put(MAGASIN_SEANCES, { ...commencee, exercices: [{ ...commencee.exercices[0], exercice: 'inconnu' }] })
    expect(await lireSeances(db)).toEqual([])
  })

  it('est restauré à l’identique par un export puis un import', async () => {
    const source = await nouvelAppareil()
    const seances = [
      seanceFaite('2027-01-01', [fait('pompes', null, [12, 11, 10])], { decharge: { type: 'stagnation', exercice: 'pompes' } }),
      noterSerie(commencee, 'squat-barre', { chargeKg: 42.5, reps: 9 }, MAINTENANT),
    ]
    for (const s of seances) await enregistrerSeance(source, s)
    const texte = serialiser(await exporter(source))

    const cible = await nouvelAppareil()
    await restaurer(cible, lireSauvegarde(texte, cible.version))
    expect(await lireSeances(cible)).toEqual(seances)
  })

  it('s’ajoute à un appareil resté en v5, sans perdre ses données', async () => {
    globalThis.indexedDB = new IDBFactory()
    const ancienne = await ouvrirBase({ migrations: MIGRATIONS.slice(0, 5) })
    await enregistrerProfil(ancienne, profilExemple())
    ancienne.close()
    const db = await ouvrirBase()
    ouvertes.push(db)
    expect(await lireProfil(db)).toBeDefined()
    expect(await lireSeances(db)).toEqual([])
  })
})
