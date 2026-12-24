import { describe, expect, it } from 'vitest'
import type { Exclusion } from '../profil/profil'
import { RECETTES } from './base-recettes'
import { estRecetteExclue, ingredientsDesignes, ingredientsInconnus, ingredientsLimites, legumesPossibles } from './correspondance'

const designes = (texte: string) => [...ingredientsDesignes(texte)].sort()
const recette = (id: string) => RECETTES.find((r) => r.id === id)!
const ingredient = (valeur: string): Exclusion => ({ type: 'ingredient', valeur })

describe('Ingrédients désignés par un texte libre', () => {
  it('ignore majuscules, accents, ligatures et pluriel', () => {
    expect(designes('bœuf')).toEqual(['boeuf-a-braiser', 'boeuf-hache'])
    expect(designes('Boeuf')).toEqual(designes('bœuf'))
    expect(designes('épinard')).toEqual(['epinard', 'epinards-surgeles'])
    expect(designes('poivrons')).toEqual(['poivron'])
  })

  it('ne confond pas deux aliments qui partagent un mot ou des lettres', () => {
    expect(designes('pomme')).toEqual(['pomme'])
    expect(designes('pommes de terre')).toEqual(['pomme-de-terre'])
    expect(designes('lait')).toEqual(['lait-demi-ecreme'])
    expect(designes('ail')).toEqual(['ail'])
    expect(designes('poire')).toEqual(['poire'])
    expect(designes('olives')).toEqual(['olives-noires'])
  })

  it('connaît les familles que les noms ne disent pas', () => {
    expect(designes('porc')).toEqual(['echine-porc', 'filet-mignon-porc', 'jambon-blanc', 'lardons', 'saute-porc'])
    expect(designes('fromage')).toContain('parmesan')
  })

  it('signale les ingrédients que l’app ne reconnaît pas', () => {
    const limitesDeFrequence = [{ ingredient: 'thon', batchs: 1, semaines: 2 }]
    expect(ingredientsInconnus({ exclusions: [ingredient('gluten'), ingredient('porc')], limitesDeFrequence })).toEqual([
      'gluten',
    ])
  })

  it('ne compte pas un cube de bouillon dans une Limite sur la volaille', () => {
    expect(ingredientsDesignes('volaille').has('bouillon-volaille')).toBe(true)
    expect(ingredientsLimites({ ingredient: 'volaille', batchs: 1, semaines: 1 }).has('bouillon-volaille')).toBe(false)
  })
})

describe('Recettes exclues', () => {
  it('par étiquette ou par ingrédient fixe', () => {
    expect(estRecetteExclue(recette('blanquette-poulet'), [{ type: 'etiquette', valeur: 'mijoté' }])).toBe(true)
    expect(estRecetteExclue(recette('blanquette-poulet'), [ingredient('champignons')])).toBe(true)
    expect(estRecetteExclue(recette('blanquette-poulet'), [ingredient('mijoté')])).toBe(false)
  })

  it('perd seulement une option quand c’est un Légume variable, et n’est exclue que s’il n’en reste aucune', () => {
    const blanquette = recette('blanquette-poulet')
    expect(estRecetteExclue(blanquette, [ingredient('carotte')])).toBe(false)
    expect(legumesPossibles(blanquette, [ingredient('carotte')])).toEqual([['poireau', 'petits-pois-surgeles']])
    expect(estRecetteExclue(blanquette, [ingredient('carotte'), ingredient('poireau'), ingredient('petits pois')])).toBe(true)
  })
})
