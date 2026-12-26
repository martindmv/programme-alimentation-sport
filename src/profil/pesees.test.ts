import { describe, expect, it } from 'vitest'
import { courbePoids, lirePoids, poidsTendance, type Pesee } from './pesees'

describe('Poids tendance', () => {
  const PESEES: Pesee[] = [
    { jour: '2027-01-04', poidsKg: 80 },
    { jour: '2027-01-05', poidsKg: 71.4 },
    { jour: '2027-01-07', poidsKg: 72 },
    { jour: '2027-01-11', poidsKg: 71.9 },
    { jour: '2027-01-12', poidsKg: 60 },
  ]

  it('est la moyenne des Pesées des 7 derniers jours, ce jour compris', () => {
    // Du 5 au 11 janvier : ni le 4, ni le 12.
    expect(poidsTendance(PESEES, '2027-01-11')).toEqual({ poidsKg: 71.77, pesees: 3 })
    expect(poidsTendance(PESEES, '2027-01-10')).toEqual({ poidsKg: 74.47, pesees: 3 })
  })

  it('n’existe pas à moins de 3 Pesées', () => {
    expect(poidsTendance([], '2027-01-11')).toBeUndefined()
    expect(poidsTendance(PESEES, '2027-01-05')).toBeUndefined()
    expect(poidsTendance(PESEES, '2027-01-14')).toBeUndefined()
  })
})

describe('Courbe du poids', () => {
  it('compte les Pesées d’avant la période dans la tendance, sans les montrer', () => {
    const pesees = [70, 71, 72, 73].map((poidsKg, i) => ({ jour: `2027-01-0${i + 1}`, poidsKg }))
    expect(courbePoids(pesees, '2027-01-03', '2027-01-04')).toEqual({
      pesees: pesees.slice(2),
      tendance: [
        [
          { jour: '2027-01-03', poidsKg: 71 },
          { jour: '2027-01-04', poidsKg: 71.5 },
        ],
      ],
    })
  })

  it('s’interrompt les jours sans Poids tendance', () => {
    const jours = ['2027-01-01', '2027-01-02', '2027-01-03', '2027-01-20', '2027-01-21', '2027-01-22']
    const { tendance } = courbePoids(jours.map((jour) => ({ jour, poidsKg: 72 })), '2027-01-01', '2027-01-22')
    // La première suite dure tant que 7 jours comptent encore les 3 Pesées.
    expect(tendance.map((s) => [s[0]!.jour, s.at(-1)!.jour])).toEqual([
      ['2027-01-03', '2027-01-07'],
      ['2027-01-22', '2027-01-22'],
    ])
  })
})

describe('Poids saisi', () => {
  it('se lit au clavier français, au dixième de kilo', () => {
    expect(lirePoids('71,5')).toBe(71.5)
    expect(lirePoids(' 71.46 ')).toBe(71.5)
    expect(lirePoids('72')).toBe(72)
  })

  it('est refusé s’il est illisible ou hors des bornes du Profil', () => {
    for (const texte of ['', '71,', 'abc', '-70', '7', '715']) expect(lirePoids(texte), texte).toBeUndefined()
  })
})
