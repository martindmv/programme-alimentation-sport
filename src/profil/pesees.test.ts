import { describe, expect, it } from 'vitest'
import { lirePoids, poidsTendance, type Pesee } from './pesees'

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
