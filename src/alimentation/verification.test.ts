import { describe, expect, it } from 'vitest'
import { RECETTES } from './base-recettes'
import { INGREDIENTS, type IdIngredient } from './catalogue-ingredients'
import type { Recette } from './recettes'
import { verifierBase } from './verification'

function recette(r: Partial<Recette>): Recette {
  return {
    id: 'essai',
    nom: 'Essai',
    ingredients: [{ ingredient: 'filet-poulet', g: 200 }],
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

function problemes(...recettes: Recette[]): string[] {
  return verifierBase({ ingredients: INGREDIENTS, recettes })
}

describe('Vérification de la base', () => {
  it('la base intégrée est valide', () => {
    expect(verifierBase()).toEqual([])
  })

  it('chaque Recette de la base intégrée a ses ingrédients, son Temps actif et un Batch d’au moins 3 portions', () => {
    expect(RECETTES.length).toBeGreaterThan(0)
    for (const r of RECETTES) {
      expect(r.ingredients.length).toBeGreaterThan(0)
      expect(r.batchMax).toBeGreaterThanOrEqual(3)
    }
  })

  it('une Recette valide ne lève aucun problème', () => {
    // 200 g de filet de poulet : 46,8 g de protéines.
    expect(problemes(recette({}))).toEqual([])
  })

  it('signale une Recette sous 35 g de protéines par portion', () => {
    // 100 g de filet de poulet : 23,4 g.
    expect(problemes(recette({ ingredients: [{ ingredient: 'filet-poulet', g: 100 }] }))).toEqual([
      'Recette « Essai » : 23,4 g de protéines par portion, il en faut au moins 35.',
    ])
  })

  it('juge les protéines sur le Légume variable le moins protéiné', () => {
    // 140 g de poulet (32,76 g) + 150 g de brocoli (5,93 g) passe, mais pas + 150 g de carotte (0,95 g).
    const r = recette({
      ingredients: [{ ingredient: 'filet-poulet', g: 140 }],
      legumesVariables: [{ options: ['brocoli', 'carotte'], g: 150 }],
    })
    expect(problemes(r)).toEqual(['Recette « Essai » : 33,7 g de protéines par portion avec carotte, il en faut au moins 35.'])
  })

  it('signale un Batch de moins de 3 portions, des temps et une conservation invalides', () => {
    const r = recette({ batchMax: 2, tempsActifMin: 0, tempsPassifMin: -5, conservationFrigoJours: 0.5 })
    expect(problemes(r)).toEqual([
      'Recette « Essai » : le Temps actif doit être un nombre entier de minutes, au moins 1.',
      'Recette « Essai » : le temps passif doit être un nombre entier de minutes.',
      "Recette « Essai » : la taille de Batch max doit être un entier d'au moins 3.",
      'Recette « Essai » : la conservation au frigo doit être un nombre entier de jours, au moins 1.',
    ])
  })

  it('signale un ingrédient inconnu sans tenter de calculer les protéines', () => {
    const r = recette({ ingredients: [{ ingredient: 'licorne' as IdIngredient, g: 200 }] })
    expect(problemes(r)).toEqual(["Recette « Essai » : l'ingrédient « licorne » n'est pas dans le catalogue."])
  })

  it('signale un Légume variable sans option, ou dont une option n’est pas un légume', () => {
    expect(problemes(recette({ legumesVariables: [{ options: [], g: 150 }] }))).toEqual([
      "Recette « Essai » : le Légume variable 1 n'a aucune option.",
    ])
    expect(problemes(recette({ legumesVariables: [{ options: ['courgette', 'pates'], g: 150 }] }))).toEqual([
      "Recette « Essai » : le Légume variable 1 propose « pates », qui n'est pas un légume.",
    ])
  })

  it('signale un identifiant déjà pris, un ingrédient en double et une étiquette inconnue', () => {
    const r = recette({
      ingredients: [
        { ingredient: 'filet-poulet', g: 100 },
        { ingredient: 'filet-poulet', g: 100 },
      ],
      etiquettes: ['grillé' as Recette['etiquettes'][number]],
    })
    // La même Recette deux fois : chacune signale les trois problèmes.
    const attendu = [
      "Recette « Essai » : l'identifiant « essai » est déjà pris.",
      'Recette « Essai » : « filet-poulet » apparaît plusieurs fois.',
      "Recette « Essai » : l'étiquette « grillé » n'existe pas.",
    ]
    expect(problemes(r, r)).toEqual([...attendu, ...attendu])
  })

  it('signale un ingrédient dont le code Ciqual n’est pas embarqué, ou dont la saison est inconnue', () => {
    const ingredients = {
      ...INGREDIENTS,
      courgette: { ...INGREDIENTS.courgette, ciqual: 1, saison: 'licorne' as 'courgette' },
    }
    expect(verifierBase({ ingredients, recettes: [] })).toEqual([
      "Ingrédient « courgette » : le code Ciqual 1 n'est pas dans ciqual.ts ; relancez scripts/extraire-ciqual.mjs.",
      "Ingrédient « courgette » : « licorne » n'est pas dans le calendrier de l'ADEME.",
      "Le code Ciqual 20020 n'est plus utilisé ; relancez scripts/extraire-ciqual.mjs.",
    ])
  })
})
