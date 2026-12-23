import { describe, expect, it } from 'vitest'
import { couleurAliment } from './pastille'

describe('Couleur des aliments', () => {
  it('ignore majuscules, accents et apostrophes typographiques', () => {
    expect(couleurAliment('Flocons d’avoine')).toBe(couleurAliment("flocons d'avoine"))
    expect(couleurAliment('Beurre de cacahuète')).toBeDefined()
    expect(couleurAliment('Œufs')).toBe(couleurAliment('oeufs'))
  })

  it('retombe sur le nom le plus court connu', () => {
    expect(couleurAliment('Lait demi-écrémé')).toBe(couleurAliment('lait'))
    expect(couleurAliment('Pomme de terre')).not.toBe(couleurAliment('pomme'))
  })

  it('ne donne aucune couleur à un aliment inconnu : il prendra la pastille neutre', () => {
    expect(couleurAliment('Huile d’olive')).toBeUndefined()
    expect(couleurAliment('Sauce soja')).toBeUndefined()
  })
})
