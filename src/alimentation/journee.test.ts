import { describe, expect, it } from 'vitest'
import { alimentsManges, kcalRepas, prochainRepas, type Journee, type RepasDuJour } from './journee'

const repas = (id: string, mange: boolean, kcal: number[]): RepasDuJour => ({
  id,
  moment: 'dejeuner',
  plat: id,
  mange,
  aliments: kcal.map((k, i) => ({ nom: `aliment ${i}`, quantite: '1', kcal: k })),
})

const journee: Journee = {
  repas: [repas('petit-dej', true, [300, 200]), repas('dejeuner', false, [700]), repas('gouter', true, [250])],
}

describe('Journée', () => {
  it('additionne les kcal d’un repas', () => {
    expect(kcalRepas(journee.repas[0]!)).toBe(500)
  })

  it('liste les aliments mangés dans l’ordre, avec une clé stable par repas', () => {
    expect(alimentsManges(journee).map((a) => [a.cle, a.kcal])).toEqual([
      ['petit-dej-0', 300],
      ['petit-dej-1', 200],
      ['gouter-0', 250],
    ])
  })

  it('propose le premier repas pas encore mangé', () => {
    expect(prochainRepas(journee)?.id).toBe('dejeuner')
    expect(prochainRepas({ repas: journee.repas.map((r) => ({ ...r, mange: true })) })).toBeUndefined()
  })
})
