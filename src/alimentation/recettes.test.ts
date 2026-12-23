import { describe, expect, it } from 'vitest'
import { RECETTES } from './base-recettes'
import { INGREDIENTS } from './catalogue-ingredients'
import { estDeSaison, type ValeursNutritionnelles } from './ingredients'
import { aProduitFrais, estRecetteDeSaison, optionsDeSaison, valeursParPortion, type Recette } from './recettes'

function recetteDeBase(id: string): Recette {
  const recette = RECETTES.find((r) => r.id === id)
  if (!recette) throw new Error(`Pas de Recette ${id}`)
  return recette
}

function recette(r: Partial<Recette>): Recette {
  return {
    id: 'essai',
    nom: 'Essai',
    ingredients: [{ ingredient: 'pates', g: 100 }],
    legumesVariables: [],
    tempsActifMin: 20,
    tempsPassifMin: 0,
    batchMax: 4,
    conservationFrigoJours: 3,
    congelable: true,
    etiquettes: [],
    ...r,
  }
}

function attendreValeurs(obtenu: ValeursNutritionnelles, attendu: ValeursNutritionnelles) {
  expect(obtenu.kcal).toBeCloseTo(attendu.kcal, 6)
  expect(obtenu.proteinesG).toBeCloseTo(attendu.proteinesG, 6)
  expect(obtenu.lipidesG).toBeCloseTo(attendu.lipidesG, 6)
  expect(obtenu.glucidesG).toBeCloseTo(attendu.glucidesG, 6)
}

describe("Valeurs nutritionnelles d'une portion", () => {
  it('correspondent au calcul manuel depuis la table Ciqual', () => {
    // Valeurs Ciqual 2020 pour 100 g (kcal, protéines, lipides, glucides) ; « < 0,5 » et « traces » comptent pour 0.
    // Pâtes sèches standard, crues (9810)         : 336   11,5   1,79  65,8  × 110 g
    // Thon, au naturel, appertisé, égoutté (26039) : 111   26,8   0,4   0     × 110 g
    // Tomate, pulpe, appertisée (20169)            : 26,1  1,2    <0,5  3,63  × 150 g
    // Oignon jaune, cru (20239)                    : 37,8  1,19   <0,5  6,39  × 40 g
    // Huile d'olive vierge extra (17270)           : 900   <0,5   99,9  0     × 10 g
    // Emmental ou emmenthal râpé (12118)           : 367   28,1   28,6  traces × 20 g
    attendreValeurs(valeursParPortion(recetteDeBase('pates-thon-tomate'), []), {
      kcal: 336 * 1.1 + 111 * 1.1 + 26.1 * 1.5 + 37.8 * 0.4 + 900 * 0.1 + 367 * 0.2, // 709,37
      proteinesG: 11.5 * 1.1 + 26.8 * 1.1 + 1.2 * 1.5 + 1.19 * 0.4 + 28.1 * 0.2, // 50,03
      lipidesG: 1.79 * 1.1 + 0.4 * 1.1 + 99.9 * 0.1 + 28.6 * 0.2, // 18,12
      glucidesG: 65.8 * 1.1 + 3.63 * 1.5 + 6.39 * 0.4, // 80,38
    })
  })

  it('se calculent avec le Légume variable effectivement choisi', () => {
    const poulet = recetteDeBase('poulet-riz-legume')
    // Poulet, filet, sans peau, cru (36017) × 180 g ; Riz thaï ou basmati, cru (9119) × 90 g ;
    // Huile d'olive (17270) × 10 g ; puis 150 g de Courgette, pulpe et peau, crue (20020) ou de Carotte, crue (20009).
    attendreValeurs(valeursParPortion(poulet, ['courgette']), {
      kcal: 110 * 1.8 + 353 * 0.9 + 900 * 0.1 + 16.5 * 1.5,
      proteinesG: 23.4 * 1.8 + 7.67 * 0.9 + 1.23 * 1.5,
      lipidesG: 1.5 * 1.8 + 0.84 * 0.9 + 99.9 * 0.1 + 0.26 * 1.5,
      glucidesG: 77.8 * 0.9 + 1.8 * 1.5,
    })
    attendreValeurs(valeursParPortion(poulet, ['carotte']), {
      kcal: 110 * 1.8 + 353 * 0.9 + 900 * 0.1 + 40.2 * 1.5,
      proteinesG: 23.4 * 1.8 + 7.67 * 0.9 + 0.63 * 1.5,
      lipidesG: 1.5 * 1.8 + 0.84 * 0.9 + 99.9 * 0.1,
      glucidesG: 77.8 * 0.9 + 7.59 * 1.5,
    })
  })

  it('refusent un légume qui n’est pas une option, ou un nombre de choix qui ne correspond pas', () => {
    const poulet = recetteDeBase('poulet-riz-legume')
    expect(() => valeursParPortion(poulet, ['poireau'])).toThrow(/n'est pas une option/)
    expect(() => valeursParPortion(poulet, [])).toThrow(/1 Légume\(s\) variable\(s\), 0 choisi/)
    expect(() => valeursParPortion(poulet, ['courgette', 'carotte'])).toThrow(/2 choisi/)
  })
})

describe('Saison', () => {
  const JANVIER = 1
  const JUILLET = 7

  it("d'un ingrédient : ses mois du calendrier de l'ADEME, toute l'année s'il est surgelé ou s'il n'est ni fruit ni légume", () => {
    // Poireau : septembre à avril.
    expect(estDeSaison(INGREDIENTS.poireau, JANVIER)).toBe(true)
    expect(estDeSaison(INGREDIENTS.poireau, JUILLET)).toBe(false)
    for (const mois of [JANVIER, JUILLET] as const) {
      expect(estDeSaison(INGREDIENTS['haricots-verts-surgeles'], mois)).toBe(true)
      expect(estDeSaison(INGREDIENTS['pomme-de-terre'], mois)).toBe(true)
    }
  })

  it("l'oignon, l'ail et l'échalote sont de saison toute l'année, quoi qu'en dise l'ADEME", () => {
    // L'ADEME : oignon de septembre à avril, ail de juillet à décembre, échalote d'octobre à décembre.
    for (const mois of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] as const) {
      expect(estDeSaison(INGREDIENTS.oignon, mois)).toBe(true)
      expect(estDeSaison(INGREDIENTS.ail, mois)).toBe(true)
      expect(estDeSaison(INGREDIENTS.echalote, mois)).toBe(true)
    }
    // Une Recette dont le seul légume fixe est l'oignon reste de saison en juillet.
    expect(estRecetteDeSaison(recetteDeBase('pates-thon-tomate'), JUILLET)).toBe(true)
  })

  it('une Recette sans fruit ni légume est toujours de saison', () => {
    const sansLegume = recette({ ingredients: [{ ingredient: 'pates', g: 100 }, { ingredient: 'thon-naturel', g: 120 }] })
    expect(estRecetteDeSaison(sansLegume, JANVIER)).toBe(true)
    expect(estRecetteDeSaison(sansLegume, JUILLET)).toBe(true)
  })

  it('une Recette est de saison quand tous ses fruits et légumes fixes le sont', () => {
    const poireaux = recette({ ingredients: [{ ingredient: 'pates', g: 100 }, { ingredient: 'poireau', g: 150 }] })
    expect(estRecetteDeSaison(poireaux, JANVIER)).toBe(true)
    expect(estRecetteDeSaison(poireaux, JUILLET)).toBe(false)

    // Poireau (septembre à avril) et courgette (mai à octobre) : jamais ensemble de saison en janvier ni en juillet.
    const deux = recette({ ingredients: [{ ingredient: 'poireau', g: 100 }, { ingredient: 'courgette', g: 100 }] })
    expect(estRecetteDeSaison(deux, JANVIER)).toBe(false)
    expect(estRecetteDeSaison(deux, JUILLET)).toBe(false)
    expect(estRecetteDeSaison(deux, 9)).toBe(true)
  })

  it('chaque Légume variable doit avoir au moins une option de saison', () => {
    const ete = recette({ legumesVariables: [{ options: ['courgette', 'poivron'], g: 150 }] })
    expect(optionsDeSaison(ete.legumesVariables[0]!, JUILLET)).toEqual(['courgette', 'poivron'])
    expect(optionsDeSaison(ete.legumesVariables[0]!, JANVIER)).toEqual([])
    expect(estRecetteDeSaison(ete, JUILLET)).toBe(true)
    expect(estRecetteDeSaison(ete, JANVIER)).toBe(false)

    const deuxEmplacements = recette({
      legumesVariables: [
        { options: ['courgette', 'poivron'], g: 100 },
        { options: ['poireau', 'carotte'], g: 100 },
      ],
    })
    // En juillet, le second emplacement n'a aucune option de saison ; en octobre, chacun en a une.
    expect(estRecetteDeSaison(deuxEmplacements, JUILLET)).toBe(false)
    expect(estRecetteDeSaison(deuxEmplacements, 10)).toBe(true)
  })

  it('un légume surgelé parmi les options suffit, toute l’année', () => {
    const avecSurgele = recette({ legumesVariables: [{ options: ['courgette', 'haricots-verts-surgeles'], g: 150 }] })
    expect(optionsDeSaison(avecSurgele.legumesVariables[0]!, JANVIER)).toEqual(['haricots-verts-surgeles'])
    for (const mois of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] as const) {
      expect(estRecetteDeSaison(avecSurgele, mois)).toBe(true)
    }
  })

  it('un légume fixe hors saison rend la Recette hors saison, même si ses Légumes variables ont une option', () => {
    const r = recette({
      ingredients: [{ ingredient: 'poireau', g: 100 }],
      legumesVariables: [{ options: ['haricots-verts-surgeles'], g: 150 }],
    })
    expect(estRecetteDeSaison(r, JUILLET)).toBe(false)
  })
})

describe('Produit frais', () => {
  it('une Recette avec de la viande ou du poisson cru est à cuisiner vite', () => {
    expect(aProduitFrais(recetteDeBase('poulet-riz-legume'))).toBe(true)
    expect(aProduitFrais(recetteDeBase('saumon-pommes-de-terre-poireaux'))).toBe(true)
    expect(aProduitFrais(recetteDeBase('pates-thon-tomate'))).toBe(false)
  })
})
