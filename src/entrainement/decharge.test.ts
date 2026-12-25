import { describe, expect, it } from 'vitest'
import { ajouterJours, type JourIso } from '../dates'
import { fait, seanceFaite } from '../test/seances-exemple'
import { dechargeDuJour, objectifEnDecharge, seriesEnDecharge } from './decharge'
import type { SeanceSuivie } from './deroule'
import { objectifExercice } from './progression'

const DEBUT: JourIso = '2027-01-04'
const jour = (n: number) => ajouterJours(DEBUT, n)

/** Des Séances tous les `pas` jours, du jour `de` au jour `a` compris, qui progressent à chaque fois. */
function enProgres(de: number, a: number, pas = 3): SeanceSuivie[] {
  const seances: SeanceSuivie[] = []
  for (let n = de; n <= a; n += pas) seances.push(seanceFaite(jour(n), [fait('squat-barre', 40 + n, [8, 8, 8])]))
  return seances
}

const squat = (n: number, reps: number[] = [8, 8, 8], reste: Partial<SeanceSuivie> = {}) =>
  seanceFaite(jour(n), [fait('squat-barre', 100, reps)], reste)

describe('Décharge périodique', () => {
  it('n’a pas lieu sans Séance ni avant 7 semaines', () => {
    expect(dechargeDuJour([], DEBUT)).toBeUndefined()
    expect(dechargeDuJour(enProgres(0, 48), jour(48))).toBeUndefined()
  })

  it('se déclenche 7 semaines après la première Séance', () => {
    expect(dechargeDuJour(enProgres(0, 48), jour(49))).toEqual({ type: 'periode' })
  })

  it('repart de zéro après deux semaines sans Séance', () => {
    const avecPause = [...enProgres(0, 30), ...enProgres(44, 60)]
    expect(dechargeDuJour(avecPause, jour(61))).toBeUndefined()
    expect(dechargeDuJour([...enProgres(0, 30), ...enProgres(44, 92)], jour(93))).toEqual({ type: 'periode' })
    // La pause peut aussi être en train de finir.
    expect(dechargeDuJour(enProgres(0, 48), jour(62))).toBeUndefined()
  })

  it('ne compte pas une simple Séance manquée comme une pause', () => {
    expect(dechargeDuJour([...enProgres(0, 21), ...enProgres(34, 48)], jour(49))).toEqual({ type: 'periode' })
  })
})

describe('Décharge après stagnation', () => {
  it('se déclenche à la troisième Séance de stagnation sur un exercice, pas avant', () => {
    expect(dechargeDuJour([squat(0), squat(3), squat(6)], jour(9))).toBeUndefined()
    expect(dechargeDuJour([squat(0), squat(3), squat(6), squat(9)], jour(12))).toEqual({
      type: 'stagnation',
      exercice: 'squat-barre',
    })
  })

  it('suit l’exercice à travers les Séances qui ne le contiennent pas', () => {
    const autre = (n: number) => seanceFaite(jour(n), [fait('curl-barre', 20 + n, [12, 12])], { seance: 'full-body-b' })
    const seances = [squat(0), autre(2), squat(4), autre(6), squat(8), autre(10), squat(12), autre(14)]
    expect(dechargeDuJour(seances, jour(16))).toMatchObject({ type: 'stagnation', exercice: 'squat-barre' })
  })

  it('n’a pas lieu si l’exercice progresse à nouveau', () => {
    expect(dechargeDuJour([squat(0), squat(3), squat(6), squat(9, [9, 8, 8])], jour(12))).toBeUndefined()
  })
})

describe('Semaine de Décharge', () => {
  const motif = { type: 'stagnation', exercice: 'squat-barre' } as const
  const avant = [squat(0), squat(3), squat(6), squat(9)]
  const allegee = (n: number) => squat(n, [6, 6], { decharge: motif })

  it('dure 7 jours à partir de sa première Séance', () => {
    const pendant = [...avant, allegee(12), allegee(15)]
    expect(dechargeDuJour(pendant, jour(18))).toEqual(motif)
    expect(dechargeDuJour(pendant, jour(19))).toBeUndefined()
  })

  it('remet la stagnation et les semaines à zéro', () => {
    const apres = [...avant, allegee(12), squat(19), squat(22), squat(25)]
    expect(dechargeDuJour(apres, jour(28))).toBeUndefined()
    expect(dechargeDuJour([...apres, squat(28)], jour(31))).toEqual(motif)
    const longue = [...avant, allegee(12), ...enProgres(19, 67)]
    expect(dechargeDuJour(longue, jour(67))).toBeUndefined()
    expect(dechargeDuJour(longue, jour(68))).toEqual({ type: 'periode' })
  })
})

describe('Allègement', () => {
  it('retire une série, en en gardant au moins une', () => {
    expect([3, 2, 1].map(seriesEnDecharge)).toEqual([2, 1, 1])
  })

  it('baisse la charge de 10 %, arrondie au matériel, et vise le bas de la fourchette', () => {
    const allege = (id: Parameters<typeof fait>[0], chargeKg: number) =>
      objectifEnDecharge(id, objectifExercice(id, [seanceFaite(DEBUT, [fait(id, chargeKg, [8, 8, 8])])]))
    expect(allege('squat-barre', 100)).toEqual({
      reps: { min: 6, max: 6 },
      chargeKg: 90,
      calibrage: false,
      plafondAtteint: false,
    })
    expect(allege('squat-barre', 47.5).chargeKg).toBe(42.5)
    expect(allege('goblet-squat', 14).chargeKg).toBe(13)
    expect(allege('squat-barre', 0).chargeKg).toBe(0)
  })

  it('part de la charge tenue, pas de la hausse qui devait suivre', () => {
    const faites = [seanceFaite(DEBUT, [fait('squat-barre', 100, [10, 10, 10])])]
    const objectif = objectifExercice('squat-barre', faites)
    expect(objectif.chargeKg).toBe(105)
    expect(objectifEnDecharge('squat-barre', objectif).chargeKg).toBe(90)
  })

  it('ne propose ni charge ni Calibrage pour un exercice jamais fait', () => {
    const objectif = objectifEnDecharge('squat-barre', objectifExercice('squat-barre', []))
    expect(objectif.calibrage).toBe(false)
    expect(objectif.chargeKg).toBeUndefined()
  })
})
