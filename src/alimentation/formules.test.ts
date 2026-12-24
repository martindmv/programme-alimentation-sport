import { describe, expect, it } from 'vitest'
import { couleurAliment } from '../composants/pastille'
import { INGREDIENTS, estIdIngredient } from './catalogue-ingredients'
import {
  COMPLEMENTS,
  FORMULES,
  FRUITS_FRAIS,
  enGrammes,
  estComposantFruit,
  libelleQuantite,
  type ComposantAjustable,
} from './formules'
import { TOUS_LES_MOIS, estDeSaison, estFruitOuLegume } from './ingredients'

const ajustables = (): ComposantAjustable[] =>
  FORMULES.flatMap((f) => f.composants.filter((c): c is ComposantAjustable => !estComposantFruit(c)))

describe('Catalogue des Formules', () => {
  it('donne à chaque Formule un identifiant unique et au moins un ingrédient', () => {
    expect(new Set(FORMULES.map((f) => f.id)).size).toBe(FORMULES.length)
    for (const f of FORMULES) expect(f.composants.length, f.id).toBeGreaterThan(0)
  })

  it('n’utilise que des ingrédients du catalogue', () => {
    const ids = [
      ...ajustables().flatMap((c) => c.options),
      ...FRUITS_FRAIS.map((f) => f.ingredient),
      ...Object.values(COMPLEMENTS).map((c) => c.portion.ingredient),
    ]
    for (const id of ids) expect(estIdIngredient(id), id).toBe(true)
  })

  it('fait varier chaque quantité entre un minimum et un maximum, par pas entiers', () => {
    for (const { options, min, max, pas } of ajustables()) {
      expect(min, options[0]).toBeGreaterThan(0)
      expect(max, options[0]).toBeGreaterThanOrEqual(min)
      expect(pas, options[0]).toBeGreaterThan(0)
      expect(Number.isInteger((max - min) / pas), options[0]).toBe(true)
    }
  })

  it('ne propose pas en complément un ingrédient que la Formule contient déjà', () => {
    for (const f of FORMULES.filter((f) => f.complement !== undefined)) {
      const ingredient = COMPLEMENTS[f.complement!].portion.ingredient
      const contenus = f.composants.flatMap((c) => (estComposantFruit(c) ? [] : c.options))
      expect(contenus, f.id).not.toContain(ingredient)
    }
  })

  it('a toujours plusieurs fruits frais de saison, dont la banane', () => {
    for (const fruit of FRUITS_FRAIS) expect(estFruitOuLegume(INGREDIENTS[fruit.ingredient]), fruit.ingredient).toBe(true)
    for (const mois of TOUS_LES_MOIS) {
      const deSaison = FRUITS_FRAIS.filter((f) => estDeSaison(INGREDIENTS[f.ingredient], mois)).map((f) => f.ingredient)
      expect(deSaison, `mois ${mois}`).toContain('banane')
      expect(deSaison.length, `mois ${mois}`).toBeGreaterThanOrEqual(2)
    }
  })

  it('donne une couleur de Pastille à chaque aliment des Formules', () => {
    const noms = [
      ...ajustables().flatMap((c) => c.options),
      ...FRUITS_FRAIS.map((f) => f.ingredient),
      ...Object.values(COMPLEMENTS).map((c) => c.portion.ingredient),
    ].map((id) => INGREDIENTS[id].nom)
    for (const nom of noms) expect(couleurAliment(nom), nom).toBeDefined()
  })
})

describe('Mesures', () => {
  it('convertit en grammes', () => {
    expect(enGrammes(80, { unite: 'g' })).toBe(80)
    expect(enGrammes(250, { unite: 'ml', gParMl: 1.03 })).toBeCloseTo(257.5)
    expect(enGrammes(2, { unite: 'piece', g: 50, mots: ['entier', 'entiers'] })).toBe(100)
  })

  it('écrit la quantité comme on la dit', () => {
    expect(libelleQuantite(80, { unite: 'g' })).toBe('80 g')
    expect(libelleQuantite(250, { unite: 'ml', gParMl: 1.03 })).toBe('250 ml')
    expect(libelleQuantite(1, { unite: 'piece', g: 120, mots: ['entière', 'entières'] })).toBe('1 entière')
    expect(libelleQuantite(2, { unite: 'piece', g: 120, mots: ['entière', 'entières'] })).toBe('2 entières')
  })
})
