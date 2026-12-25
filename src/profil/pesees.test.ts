import { describe, expect, it } from 'vitest'
import { lirePoids } from './pesees'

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
