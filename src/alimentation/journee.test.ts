import { describe, expect, it } from 'vitest'
import { profilExemple } from '../test/profil-exemple'
import { RECETTES } from './base-recettes'
import { planifierFormules } from './formules-du-jour'
import { additionnerValeurs } from './ingredients'
import {
  alimentsDePortion,
  alimentsManges,
  composerJournee,
  kcalRepas,
  prochainRepas,
  type Journee,
  type RepasDuJour,
} from './journee'
import { calculerObjectifNutritionnel } from './objectif'
import { valeursParPortion } from './recettes'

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

describe('Composition de la journée', () => {
  const recette = RECETTES.find((r) => r.id === 'poulet-riz-legume')!
  const legumes = ['carotte'] as const
  const portion = valeursParPortion(recette, legumes)
  const aliments = alimentsDePortion(recette, legumes)

  const journee = (sportAnnexe?: string) =>
    composerJournee({
      dejeuner: { plat: recette.nom, precision: 'portion 2 sur 4', aliments },
      diner: { plat: recette.nom, precision: 'portion 3 sur 4', aliments },
      formules: planifierFormules({
        objectif: calculerObjectifNutritionnel(profilExemple()),
        repasPrincipaux: additionnerValeurs(portion, portion),
        formulesPreferees: ['tartines-sucrees', 'skyr-fruit', 'fruit-sec'],
        date: new Date(2026, 11, 23),
        sportAnnexe,
      }),
    })

  it('liste les aliments d’une portion de Recette, Légume variable compris', () => {
    expect(aliments.map((a) => a.nom)).toEqual(['Filet de poulet', 'Riz basmati', 'Huile d’olive', 'Carotte'])
    expect(aliments[0]!.quantite).toBe('180 g')
    expect(aliments.reduce((s, a) => s + a.kcal, 0)).toBeCloseTo(portion.kcal, -1)
  })

  it('met les repas dans l’ordre de la journée', () => {
    const moments = journee().repas.map((r) => r.moment)
    expect(moments.slice(0, 4)).toEqual(['petit-dej', 'dejeuner', 'gouter', 'diner'])
    expect(moments.slice(4).every((m) => m === 'collation')).toBe(true)
    const ids = journee('tennis').repas.map((r) => r.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('précise le Complément protéiné et le jour de Sport annexe', () => {
    const repas = journee('tennis').repas
    expect(repas[0]!.precision).toBe('avec un verre de lait')
    expect(repas[0]!.aliments.at(-1)).toMatchObject({ nom: 'Lait demi-écrémé', quantite: '250 ml' })
    expect(repas.at(-1)!.precision).toMatch(/^jour de tennis/)
  })

  it('vise plus de calories un jour de Sport annexe', () => {
    expect(journee('tennis').cibleKcal).toBeGreaterThan(journee().cibleKcal!)
  })
})
