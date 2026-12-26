import { describe, expect, it } from 'vitest'
import { libelleEcart, lireTour, releveARefaire, toursDuReleve, type Mensurations } from './mensurations'

describe('Mensurations', () => {
  const RELEVES: Mensurations[] = [
    { jour: '2027-01-04', tourTailleCm: 82, tourBrasCm: 34.2 },
    { jour: '2027-02-05', tourTailleCm: 82.5 },
    { jour: '2027-03-06', tourTailleCm: 82.5, tourBrasCm: 34.9 },
  ]

  it('donnent l’écart avec le dernier relevé qui compte ce tour', () => {
    expect(toursDuReleve(RELEVES, RELEVES[0]!)).toEqual([
      { tour: 'tourTailleCm', cm: 82 },
      { tour: 'tourBrasCm', cm: 34.2 },
    ])
    expect(toursDuReleve(RELEVES, RELEVES[1]!)).toEqual([{ tour: 'tourTailleCm', cm: 82.5, ecartCm: 0.5 }])
    expect(toursDuReleve(RELEVES, RELEVES[2]!)).toEqual([
      { tour: 'tourTailleCm', cm: 82.5, ecartCm: 0 },
      { tour: 'tourBrasCm', cm: 34.9, ecartCm: 0.7 },
    ])
  })

  it('sont rappelées après plus d’un mois, jamais avant le premier relevé', () => {
    expect(releveARefaire([], '2027-04-05')).toBe(false)
    expect(releveARefaire(RELEVES, '2027-04-05')).toBe(false)
    expect(releveARefaire(RELEVES, '2027-04-06')).toBe(true)
  })

  it('disent leur évolution', () => {
    expect([0.5, -1, 0].map(libelleEcart)).toEqual(['+0,5 cm', '−1 cm', 'stable'])
  })

  it('se lisent au clavier français, dans des bornes propres à chaque tour', () => {
    expect(lireTour('tourTailleCm', '82,46')).toBe(82.5)
    expect(lireTour('tourBrasCm', '34')).toBe(34)
    expect(lireTour('tourBrasCm', '82')).toBeUndefined()
    for (const texte of ['', '82,', 'abc', '12']) expect(lireTour('tourTailleCm', texte), texte).toBeUndefined()
  })
})
