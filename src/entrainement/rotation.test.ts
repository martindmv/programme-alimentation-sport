import { describe, expect, it } from 'vitest'
import {
  LIEUX_ENTRAINEMENT,
  SEANCES_PAR_SEMAINE,
  type LieuEntrainement,
  type SeancesParSemaine,
} from '../profil/profil'
import { EXERCICES, type IdExercice } from './catalogue-exercices'
import { GROUPES_MUSCULAIRES, MOUVEMENTS, estFaisable, type GroupeMusculaire } from './exercices'
import {
  construireRotation,
  dureeEstimeeMin,
  groupesSollicites,
  prochaineSeance,
  remplacantsPossibles,
  remplacerExercice,
  type Rotation,
  type Seance,
} from './rotation'

const LIEUX = Object.keys(LIEUX_ENTRAINEMENT) as LieuEntrainement[]
const COMBINAISONS = SEANCES_PAR_SEMAINE.flatMap((n) => LIEUX.map((lieu) => [n, lieu] as const))

const rotation = (seancesParSemaine: SeancesParSemaine, lieuEntrainement: LieuEntrainement = 'salle-complete') =>
  construireRotation({ seancesParSemaine, lieuEntrainement })
const ids = (seance: Seance): IdExercice[] => seance.exercices.map((e) => e.exercice)
const principal = (id: IdExercice): GroupeMusculaire => MOUVEMENTS[EXERCICES[id].mouvement].groupes[0]
const seancesJambes = (r: Rotation) => r.map((s) => groupesSollicites(s).has('jambes'))

describe('Modèles de Rotation', () => {
  it.each([
    [2, ['Full body A', 'Full body B']],
    [3, ['Full body A', 'Full body B', 'Full body C']],
    [4, ['Haut A', 'Bas A', 'Haut B', 'Bas B']],
    [5, ['Haut', 'Bas', 'Push', 'Pull', 'Legs']],
  ] as const)('%i Séances par semaine', (n, noms) => {
    expect(rotation(n).map((s) => s.nom)).toEqual(noms)
  })

  it('sollicite les jambes aux Séances attendues, et seulement à celles-là', () => {
    expect(seancesJambes(rotation(2))).toEqual([true, true])
    expect(seancesJambes(rotation(3))).toEqual([true, true, true])
    expect(seancesJambes(rotation(4))).toEqual([false, true, false, true])
    expect(seancesJambes(rotation(5))).toEqual([false, true, false, false, true])
  })
})

describe.each(COMBINAISONS)('Rotation de %i Séances en « %s »', (n, lieu) => {
  const r = rotation(n, lieu)

  it('compte le nombre de Séances demandé, aux identifiants uniques', () => {
    expect(r).toHaveLength(n)
    expect(new Set(r.map((s) => s.id)).size).toBe(n)
  })

  it('n’emploie que des exercices faisables sur place, sans doublon dans une Séance', () => {
    for (const seance of r) {
      expect(new Set(ids(seance)).size, seance.nom).toBe(seance.exercices.length)
      for (const id of ids(seance)) expect(estFaisable(id, lieu), id).toBe(true)
    }
  })

  it('tient en 60 minutes environ, échauffement compris', () => {
    for (const seance of r) {
      expect(dureeEstimeeMin(seance), seance.nom).toBeGreaterThanOrEqual(50)
      expect(dureeEstimeeMin(seance), seance.nom).toBeLessThanOrEqual(65)
    }
  })

  it('place les polyarticulaires avant les isolations', () => {
    for (const seance of r) {
      const types = ids(seance).map((id) => MOUVEMENTS[EXERCICES[id].mouvement].type)
      expect(types.lastIndexOf('polyarticulaire'), seance.nom).toBeLessThan(types.indexOf('isolation'))
    }
  })

  it('sollicite chaque groupe musculaire, et travaille jambes, dos et pectoraux deux fois', () => {
    const sollicites = new Set(r.flatMap((s) => [...groupesSollicites(s)]))
    expect([...sollicites].sort()).toEqual(Object.keys(GROUPES_MUSCULAIRES).sort())
    for (const groupe of ['jambes', 'dos', 'pectoraux'] as const) {
      const seances = r.filter((s) => ids(s).some((id) => principal(id) === groupe))
      expect(seances.length, groupe).toBeGreaterThanOrEqual(2)
    }
  })

  it('permet de remplacer chaque exercice en cours de Séance', () => {
    for (const seance of r) {
      for (const id of ids(seance)) {
        const [remplacant] = remplacantsPossibles(seance, id, lieu)
        expect(remplacant, `${seance.nom} : ${id}`).toBeDefined()
        const modifiee = remplacerExercice(seance, id, remplacant!, lieu)
        expect(new Set(ids(modifiee)).size).toBe(seance.exercices.length)
        expect(groupesSollicites(modifiee)).toEqual(groupesSollicites(seance))
      }
    }
  })

  it('est la même à chaque calcul', () => {
    expect(rotation(n, lieu)).toEqual(r)
  })
})

describe('Prochaine Séance', () => {
  it('commence par la première', () => {
    expect(prochaineSeance(rotation(3)).id).toBe('full-body-a')
  })

  it('suit l’ordre, puis reprend au début', () => {
    expect(prochaineSeance(rotation(3), 'full-body-a').id).toBe('full-body-b')
    expect(prochaineSeance(rotation(3), 'full-body-c').id).toBe('full-body-a')
  })

  it('repart de la première quand la dernière faite n’est plus dans la Rotation', () => {
    expect(prochaineSeance(rotation(4), 'full-body-b').id).toBe('haut-a')
  })
})

describe('Remplacement pendant la Séance', () => {
  const [seance] = rotation(3) as [Seance]

  it('garde la place et les séries, sans toucher à la Séance d’origine', () => {
    const avant = structuredClone(seance)
    const modifiee = remplacerExercice(seance, 'squat-barre', 'presse-a-cuisses', 'salle-complete')
    expect(modifiee.exercices[0]).toEqual({ exercice: 'presse-a-cuisses', series: 3 })
    expect(modifiee.exercices.slice(1)).toEqual(seance.exercices.slice(1))
    expect(seance).toEqual(avant)
  })

  it('refuse un autre mouvement, un matériel absent ou un exercice qui n’est pas prévu', () => {
    expect(() => remplacerExercice(seance, 'squat-barre', 'dips', 'salle-complete')).toThrow('ne peut pas remplacer')
    expect(() => remplacerExercice(seance, 'squat-barre', 'squat-sac-a-dos', 'salle-complete')).toThrow(
      'ne peut pas remplacer',
    )
    expect(() => remplacerExercice(seance, 'dips', 'pompes', 'salle-complete')).toThrow("n'est pas dans la Séance")
  })

  it('ne propose pas un exercice déjà prévu dans la Séance', () => {
    const pull = rotation(5).find((s) => s.id === 'pull')!
    const [, premier, second] = ids(pull) as [IdExercice, IdExercice, IdExercice]
    expect(EXERCICES[second].mouvement).toBe(EXERCICES[premier].mouvement)
    expect(remplacantsPossibles(pull, premier, 'salle-complete')).not.toContain(second)
  })
})
