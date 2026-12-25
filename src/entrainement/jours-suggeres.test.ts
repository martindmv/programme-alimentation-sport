import { describe, expect, it } from 'vitest'
import { ajouterJours, joursEntre, type JourIso } from '../dates'
import { SEANCES_PAR_SEMAINE, type SeancesParSemaine } from '../profil/profil'
import { seanceFaite } from '../test/seances-exemple'
import type { SeanceSuivie } from './deroule'
import { sportsGenants, suggererJours, type SportDeclare } from './jours-suggeres'
import { construireRotation, groupesSollicites, prochaineSeance, type IdSeance } from './rotation'

/** Un vendredi. */
const AUJOURDHUI = '2026-12-25'
const dans = (n: number): JourIso => ajouterJours(AUJOURDHUI, n)
const foot = (n: number): SportDeclare => ({ jour: dans(n), sport: 'foot' })
const tennis = (n: number): SportDeclare => ({ jour: dans(n), sport: 'tennis' })
const faite = (n: number, seance: IdSeance): SeanceSuivie => seanceFaite(dans(n), [], { seance })

const suggerer = (
  seancesParSemaine: SeancesParSemaine,
  { faites = [], sports = [] }: { faites?: SeanceSuivie[]; sports?: SportDeclare[] } = {},
) =>
  suggererJours({
    profil: { seancesParSemaine, lieuEntrainement: 'salle-complete' },
    faites,
    sports,
    aujourdhui: AUJOURDHUI,
  })

/** « Bas A » dans 1 jour : ['bas-a', 1]. */
const resume = (suggestions: ReturnType<typeof suggerer>) =>
  suggestions.map(({ seance, jour }) => [seance.id, joursEntre(AUJOURDHUI, jour)])

describe('Déclaration de Sport annexe', () => {
  const faites = [faite(-1, 'haut-a')]

  it('décale une Séance jambes prévue le jour même, et les suivantes', () => {
    expect(resume(suggerer(4, { faites }))).toEqual([['bas-a', 0], ['haut-b', 2], ['bas-b', 3], ['haut-a', 6]])

    const apres = suggerer(4, { faites, sports: [foot(0)] })
    expect(resume(apres)).toEqual([['bas-a', 1], ['haut-b', 2], ['bas-b', 4], ['haut-a', 6]])
    expect(apres[0]!.repousseePar).toEqual([foot(0)])
    expect(apres[1]!.repousseePar).toEqual([])
  })

  it('décale une Séance jambes prévue la veille du sport', () => {
    const suggestions = suggerer(4, { faites, sports: [foot(1)] })
    expect(resume(suggestions)[0]).toEqual(['bas-a', 2])
    expect(suggestions[0]!.repousseePar).toEqual([foot(1)])
  })

  it('laisse une Séance sans jambes le jour et la veille du sport', () => {
    const sansSport = suggerer(4)
    const avecSport = suggerer(4, { sports: [foot(0)] })
    expect(resume(avecSport)[0]).toEqual(['haut-a', 0])
    expect(avecSport[0]).toEqual(sansSport[0])
    expect(resume(suggerer(4, { sports: [foot(1)] }))[0]).toEqual(['haut-a', 0])
  })

  it('n’a aucun effet le lendemain du sport', () => {
    expect(suggerer(4, { faites, sports: [foot(-1)] })).toEqual(suggerer(4, { faites }))
  })

  it('reporte un full body au premier jour libre, même lointain, en citant chaque sport qui le repousse', () => {
    const sports = [foot(0), tennis(2), foot(4), tennis(6), foot(8)]
    const [premiere] = suggerer(3, { sports })
    expect(premiere!.jour).toBe(dans(9))
    expect(premiere!.repousseePar).toEqual(sports)
  })

  it('ne cite pas un sport qui tombe un jour où la Séance n’était de toute façon pas prévue', () => {
    const suggestions = suggerer(3, { faites: [faite(0, 'full-body-a')], sports: [foot(1)] })
    expect(suggestions[0]).toMatchObject({ jour: dans(2), repousseePar: [] })
  })
})

describe('Jours suggérés', () => {
  it.each([
    [2, [0, 3]],
    [3, [0, 2, 4]],
    [4, [0, 1, 3, 4]],
    [5, [0, 1, 2, 4, 5]],
  ] as const)('étale %i Séances sur la semaine', (n, jours) => {
    expect(resume(suggerer(n)).map(([, jour]) => jour)).toEqual(jours)
  })

  it.each(SEANCES_PAR_SEMAINE)('ne dépasse jamais %i Séances sur 7 jours, dans l’ordre de la Rotation', (n) => {
    // Chaque Séance est faite le jour suggéré, pendant un mois.
    const faites: SeanceSuivie[] = []
    const rotation = construireRotation({ seancesParSemaine: n, lieuEntrainement: 'salle-complete' })
    for (let i = 0; i < 4 * n; i++) {
      const [prochaine] = suggerer(n, { faites })
      expect(prochaine!.seance).toEqual(prochaineSeance(rotation, faites.at(-1)?.seance))
      faites.push(seanceFaite(prochaine!.jour, [], { seance: prochaine!.seance.id }))
    }
    faites.forEach((s, i) => {
      const suivante = faites[i + n]
      if (suivante) expect(joursEntre(s.jour, suivante.jour)).toBe(7)
    })
  })

  it('ne propose pas une seconde Séance le même jour', () => {
    for (const n of SEANCES_PAR_SEMAINE) {
      const id = prochaineSeance(construireRotation({ seancesParSemaine: n, lieuEntrainement: 'salle-complete' })).id
      expect(suggerer(n, { faites: [faite(0, id)] })[0]!.jour > AUJOURDHUI).toBe(true)
    }
  })

  it('propose aujourd’hui une Séance manquée, sans rattrapage', () => {
    expect(resume(suggerer(3, { faites: [faite(-10, 'full-body-a')] }))).toEqual([
      ['full-body-b', 0],
      ['full-body-c', 2],
      ['full-body-a', 4],
    ])
  })
})

describe('Règle des jambes, quels que soient les sports déclarés', () => {
  it.each(SEANCES_PAR_SEMAINE)('%i Séances par semaine', (n) => {
    for (let masque = 0; masque < 2 ** 8; masque++) {
      const sports = Array.from({ length: 8 }, (_, i) => i).filter((i) => masque & (1 << i)).map(foot)
      for (const { seance, jour } of suggerer(n, { sports })) {
        if (!groupesSollicites(seance).has('jambes')) continue
        expect(sports.some((s) => s.jour === jour || s.jour === ajouterJours(jour, 1))).toBe(false)
        expect(sportsGenants(seance, jour, sports)).toEqual([])
      }
    }
  })
})
