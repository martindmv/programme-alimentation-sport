import { describe, expect, it } from 'vitest'
import { ajouterJours } from '../dates'
import { fait, seanceFaite } from '../test/seances-exemple'
import { EXERCICES, type IdExercice } from './catalogue-exercices'
import type { ExerciceSuivi } from './deroule'
import {
  aChargeReglable,
  courbeExercice,
  exercicesPratiques,
  hausseChargeKg,
  objectifExercice,
  stagnation,
} from './progression'

/** Une Séance tous les deux jours, avec ces exécutions dans l'ordre. */
const faites = (...executions: ExerciceSuivi[]) =>
  executions.map((e, i) => seanceFaite(ajouterJours('2027-01-04', i * 2), [e]))
const apres = (id: IdExercice, ...executions: ExerciceSuivi[]) => objectifExercice(id, faites(...executions))

describe('Charge réglable', () => {
  it('vaut pour les barres, machines, poulies, haltères et sacs, pas pour le reste', () => {
    const reglables: IdExercice[] = ['squat-barre', 'fentes-smith', 'face-pull', 'curl-marteau', 'squat-sac-a-dos']
    for (const id of reglables) expect(aChargeReglable(id), id).toBe(true)
    const autres: IdExercice[] = ['pompes', 'tractions', 'dips', 'curl-elastique', 'oiseau-bouteilles', 'crunch-inverse']
    for (const id of autres) expect(aChargeReglable(id), id).toBe(false)
  })

  it('monte de 5 kg pour le bas du corps, de 2,5 kg pour le reste', () => {
    for (const id of ['squat-barre', 'souleve-de-terre-roumain-barre', 'leg-extension', 'mollets-debout-machine'] as const) {
      expect(hausseChargeKg(id), EXERCICES[id].nom).toBe(5)
    }
    for (const id of ['developpe-couche-barre', 'rowing-poulie', 'curl-barre', 'crunch-poulie'] as const) {
      expect(hausseChargeKg(id), EXERCICES[id].nom).toBe(2.5)
    }
  })
})

describe('Calibrage', () => {
  it('a lieu à la première exécution, sans charge proposée', () => {
    expect(apres('squat-barre')).toEqual({ reps: { min: 6, max: 10 }, calibrage: true, plafondAtteint: false })
    expect(apres('curl-barre').reps).toEqual({ min: 10, max: 15 })
  })

  it('retient la charge de la dernière série', () => {
    const paliers: ExerciceSuivi = {
      exercice: 'squat-barre',
      seriesPrevues: 3,
      series: [
        { chargeKg: 30, reps: 10 },
        { chargeKg: 40, reps: 10 },
        { chargeKg: 50, reps: 10 },
      ],
    }
    expect(apres('squat-barre', paliers)).toMatchObject({ chargeKg: 50, calibrage: false })
    expect(apres('squat-barre', paliers).hausse).toBeUndefined()
  })
})

describe('Double progression avec charge', () => {
  it('garde la charge tant que le haut de la fourchette n’est pas atteint partout', () => {
    expect(apres('squat-barre', fait('squat-barre', 40, [10, 10, 9]))).toEqual({
      reps: { min: 6, max: 10 },
      chargeKg: 40,
      calibrage: false,
      plafondAtteint: false,
    })
  })

  it('augmente la charge quand il l’est à toutes les séries', () => {
    expect(apres('squat-barre', fait('squat-barre', 40, [10, 10, 10]))).toMatchObject({ chargeKg: 45, hausse: 'charge' })
    expect(apres('developpe-couche-barre', fait('developpe-couche-barre', 40, [11, 10, 10]))).toMatchObject({
      chargeKg: 42.5,
      hausse: 'charge',
    })
    expect(apres('curl-barre', fait('curl-barre', 20, [14, 14, 14])).chargeKg).toBe(20)
    expect(apres('curl-barre', fait('curl-barre', 20, [15, 15, 15])).chargeKg).toBe(22.5)
  })

  it('n’augmente pas quand il manque une série prévue', () => {
    expect(apres('squat-barre', fait('squat-barre', 40, [10, 10], 3)).chargeKg).toBe(40)
  })

  it('repart de la dernière exécution, même si la charge a été baissée', () => {
    const objectif = apres('squat-barre', fait('squat-barre', 45, [5, 5, 4]), fait('squat-barre', 40, [9, 9, 8]))
    expect(objectif.chargeKg).toBe(40)
  })

  it('ignore les Séances de Décharge', () => {
    const seances = [
      seanceFaite('2027-01-04', [fait('squat-barre', 60, [8, 8, 8])]),
      seanceFaite('2027-01-06', [fait('squat-barre', 55, [10, 10])], { decharge: { type: 'periode' } }),
    ]
    expect(objectifExercice('squat-barre', seances).chargeKg).toBe(60)
  })
})

describe('Progression sans charge réglable', () => {
  it('monte la fourchette de 2 répétitions quand son haut est atteint partout', () => {
    expect(apres('pompes', fait('pompes', null, [10, 10, 9])).reps).toEqual({ min: 6, max: 10 })
    const monte = apres('pompes', fait('pompes', null, [10, 10, 10]))
    expect(monte).toMatchObject({ reps: { min: 8, max: 12 }, hausse: 'repetitions' })
    expect(monte.chargeKg).toBeUndefined()
  })

  it('garde la fourchette gagnée ensuite, sans annoncer une nouvelle hausse', () => {
    const objectif = apres('pompes', fait('pompes', null, [10, 10, 10]), fait('pompes', null, [11, 10, 9]))
    expect(objectif.reps).toEqual({ min: 8, max: 12 })
    expect(objectif.hausse).toBeUndefined()
  })

  it('se place d’emblée au niveau montré au Calibrage', () => {
    expect(apres('pompes', fait('pompes', null, [16, 15, 14])).reps).toEqual({ min: 12, max: 16 })
  })

  it('s’arrête au plafond, puis demande un exercice plus dur', () => {
    const proche = apres('pompes', fait('pompes', null, [19, 19, 19]))
    expect(proche).toMatchObject({ reps: { min: 16, max: 20 }, plafondAtteint: false })
    expect(apres('pompes', fait('pompes', null, [22, 21, 20]))).toMatchObject({
      reps: { min: 16, max: 20 },
      plafondAtteint: true,
    })
    expect(apres('curl-elastique', fait('curl-elastique', null, [25, 25])).plafondAtteint).toBe(true)
  })
})

describe('Courbe d’un exercice', () => {
  it('suit la charge retenue, et signale les Décharges', () => {
    const seances = [
      seanceFaite('2027-01-04', [
        { exercice: 'squat-barre', seriesPrevues: 2, series: [{ chargeKg: 30, reps: 10 }, { chargeKg: 40, reps: 8 }] },
      ]),
      seanceFaite('2027-01-06', [fait('rowing-barre', 35, [10])]),
      seanceFaite('2027-01-08', [fait('squat-barre', 36, [6, 6])], { decharge: { type: 'periode' } }),
    ]
    expect(courbeExercice(seances, 'squat-barre')).toEqual([
      { jour: '2027-01-04', valeur: 40, decharge: false },
      { jour: '2027-01-08', valeur: 36, decharge: true },
    ])
  })

  it('suit les répétitions tenues à toutes les séries sans charge réglable', () => {
    expect(courbeExercice(faites(fait('pompes', null, [12, 11, 9]), fait('pompes', null, [12, 12, 11])), 'pompes')).toEqual([
      { jour: '2027-01-04', valeur: 9, decharge: false },
      { jour: '2027-01-06', valeur: 11, decharge: false },
    ])
  })

  it('ne compte qu’un point par jour, le dernier', () => {
    const seances = [40, 45].map((charge) => seanceFaite('2027-01-04', [fait('squat-barre', charge, [8])]))
    expect(courbeExercice(seances, 'squat-barre')).toEqual([{ jour: '2027-01-04', valeur: 45, decharge: false }])
  })

  it('se choisit parmi les exercices faits, le plus récent en premier', () => {
    const seances = [
      seanceFaite('2027-01-04', [fait('squat-barre', 40, [8]), fait('pompes', null, [10])]),
      seanceFaite('2027-01-06', [fait('rowing-barre', 35, [10]), fait('squat-barre', 40, [9]), fait('dips', null, [])]),
    ]
    expect(exercicesPratiques(seances)).toEqual(['rowing-barre', 'squat-barre', 'pompes'])
  })
})

describe('Stagnation', () => {
  const squat = (chargeKg: number, ...reps: number[]) => fait('squat-barre', chargeKg, reps)

  it('compte les exécutions de suite qui ne battent pas la meilleure', () => {
    expect(stagnation('squat-barre', [])).toBe(0)
    expect(stagnation('squat-barre', [squat(40, 8, 8, 8)])).toBe(0)
    expect(stagnation('squat-barre', [squat(40, 8, 8, 8), squat(40, 8, 8, 8), squat(40, 8, 8, 7)])).toBe(2)
    // Revenir à son niveau après une baisse n'est pas un progrès.
    expect(stagnation('squat-barre', [squat(40, 8, 8, 8), squat(40, 8, 7, 7), squat(40, 8, 8, 8)])).toBe(2)
  })

  it('repart de zéro avec une répétition ou de la charge en plus', () => {
    const plateau = [squat(40, 8, 8, 8), squat(40, 8, 8, 8), squat(40, 8, 8, 8)]
    expect(stagnation('squat-barre', [...plateau, squat(40, 9, 8, 8)])).toBe(0)
    expect(stagnation('squat-barre', [...plateau, squat(45, 6, 6, 5)])).toBe(0)
    expect(stagnation('squat-barre', [...plateau, squat(35, 9, 9, 9)])).toBe(3)
  })

  it('compare les séries communes quand leur nombre change', () => {
    expect(stagnation('curl-barre', [fait('curl-barre', 20, [12, 11, 10]), fait('curl-barre', 20, [13, 12])])).toBe(0)
    expect(stagnation('curl-barre', [fait('curl-barre', 20, [12, 11]), fait('curl-barre', 20, [12, 11, 10])])).toBe(1)
  })

  it('ne punit pas celui qui tient le maximum sans pouvoir charger plus', () => {
    const maximum = squat(40, 10, 10, 10)
    expect(stagnation('squat-barre', [maximum, maximum, maximum, maximum])).toBe(0)
    const plafond = fait('pompes', null, [20, 20, 20])
    expect(stagnation('pompes', [plafond, plafond, plafond, plafond])).toBe(0)
  })
})
