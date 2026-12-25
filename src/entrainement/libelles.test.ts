import { describe, expect, it } from 'vitest'
import { libelleDuree, libelleJour, libelleSeries, libelleSports, libelleVolume } from './libelles'
import { objectifExercice } from './progression'

describe('Libellés de la Séance', () => {
  it('regroupe les séries faites à la même charge', () => {
    const serie = (chargeKg: number, reps: number) => ({ chargeKg, reps })
    expect(libelleSeries([serie(42.5, 10), serie(42.5, 9)])).toBe('42,5 kg × 10, 9')
    expect(libelleSeries([serie(20, 10), serie(30, 8), serie(30, 7)])).toBe('20 kg × 10 puis 30 kg × 8, 7')
    expect(libelleSeries([{ reps: 12 }, { reps: 11 }])).toBe('12, 11 répétitions')
  })

  it('décrit le volume prévu', () => {
    expect(libelleVolume('squat-barre', 3, objectifExercice('squat-barre', []))).toBe('3 séries de 6 à 10 répétitions')
    expect(
      libelleVolume('pont-fessier-une-jambe', 1, { reps: { min: 6, max: 6 }, calibrage: false, plafondAtteint: false }),
    ).toBe('1 série de 6 répétitions par côté')
  })

  it('écrit une durée en minutes et secondes', () => {
    expect([125, 60, 9, 0].map(libelleDuree)).toEqual(['2:05', '1:00', '0:09', '0:00'])
  })

  it('nomme un jour par rapport à aujourd’hui', () => {
    const jours = ['2026-12-25', '2026-12-26', '2026-12-27', '2027-01-01']
    expect(jours.map((j) => libelleJour(j, '2026-12-25'))).toEqual([
      'aujourd’hui',
      'demain',
      'dimanche 27 décembre',
      'vendredi 1 janvier',
    ])
  })

  it('énumère des Sports annexes et leur jour', () => {
    const foot = { jour: '2026-12-25', sport: 'foot' }
    const tennis = { jour: '2026-12-28', sport: 'tennis' }
    expect(libelleSports([foot], '2026-12-25')).toBe('foot aujourd’hui')
    expect(libelleSports([foot, tennis], '2026-12-25')).toBe('foot aujourd’hui et tennis lundi 28')
  })
})
