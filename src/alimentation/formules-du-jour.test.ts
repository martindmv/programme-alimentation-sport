import { describe, expect, it } from 'vitest'
import { profilExemple } from '../test/profil-exemple'
import { RECETTES } from './base-recettes'
import { INGREDIENTS } from './catalogue-ingredients'
import { COMPLEMENTS, FORMULES, estComposantFruit, type ComposantAjustable } from './formules'
import {
  SUPPLEMENT_SPORT_ANNEXE_KCAL,
  estPauvreEnProteines,
  planifierFormules,
  type DemandeFormules,
  type FormulesDuJour,
} from './formules-du-jour'
import { additionnerValeurs, estDeSaison, type Mois, type ValeursNutritionnelles } from './ingredients'
import { calculerObjectifNutritionnel } from './objectif'
import { valeursParPortion, type Recette } from './recettes'

const profil = profilExemple()
const objectif = calculerObjectifNutritionnel(profil)
const TOUTES = FORMULES.map((f) => f.id)

/** Deux portions de la Recette, avec la première option de chaque Légume variable. */
function deuxPortions(recette: Recette): ValeursNutritionnelles {
  const portion = valeursParPortion(
    recette,
    recette.legumesVariables.map((e) => e.options[0]!),
  )
  return additionnerValeurs(portion, portion)
}

const BATCH_MOYEN = deuxPortions(RECETTES.find((r) => r.id === 'poulet-riz-legume')!)

function planifier(demande: Partial<DemandeFormules> = {}): FormulesDuJour {
  return planifierFormules({
    objectif,
    repasPrincipaux: BATCH_MOYEN,
    formulesPreferees: profil.formulesPreferees,
    date: new Date(2026, 11, 23),
    ...demande,
  })
}

/** Les jours qui suivent `debut`, `n` en tout. */
const jours = (debut: Date, n: number) =>
  Array.from({ length: n }, (_, i) => new Date(debut.getFullYear(), debut.getMonth(), debut.getDate() + i))

describe('Formules du jour : journées types', () => {
  // Chaque Recette de la base en Batch du jour, une semaine d'hiver et quelques jours d'été,
  // avec les Formules préférées du Profil d'exemple ou toutes.
  const dates = [...jours(new Date(2026, 11, 21), 7), ...jours(new Date(2027, 6, 5), 2)]

  it.each([
    ['Formules du Profil', profil.formulesPreferees],
    ['toutes les Formules', TOUTES],
  ])('tombe à ±5 %% des calories visées et atteint les protéines (%s)', (_, formulesPreferees) => {
    for (const recette of RECETTES) {
      for (const date of dates) {
        for (const sportAnnexe of [undefined, 'tennis']) {
          const jour = planifier({ repasPrincipaux: deuxPortions(recette), formulesPreferees, date, sportAnnexe })
          const cas = `${recette.id}, ${date.toDateString()}, ${sportAnnexe ?? 'sans sport'}`
          expect(Math.abs(jour.total.kcal - jour.cibleKcal) / jour.cibleKcal, cas).toBeLessThanOrEqual(0.05)
          expect(jour.total.proteinesG, cas).toBeGreaterThanOrEqual(objectif.proteinesG)
        }
      }
    }
  })

  it('compte les Repas principaux dans le total', () => {
    const jour = planifier()
    const formules = jour.formules.reduce((s, f) => s + f.valeurs.kcal, 0)
    expect(jour.total.kcal).toBeCloseTo(BATCH_MOYEN.kcal + formules)
  })
})

describe('Formules du jour : Sport annexe', () => {
  it('ajoute une collation et vise le supplément de calories', () => {
    for (const date of jours(new Date(2026, 11, 21), 7)) {
      const ordinaire = planifier({ date })
      const sport = planifier({ date, sportAnnexe: 'foot' })
      expect(sport.formules.length).toBe(ordinaire.formules.length + 1)
      expect(sport.formules.filter((f) => f.sportAnnexe === 'foot').map((f) => f.moment)).toEqual(['collation'])
      expect(sport.cibleKcal).toBe(objectif.calories + SUPPLEMENT_SPORT_ANNEXE_KCAL)
      expect(sport.total.kcal).toBeGreaterThan(ordinaire.total.kcal)
    }
  })

  it('ne vise que l’Objectif un jour ordinaire', () => {
    expect(planifier().cibleKcal).toBe(objectif.calories)
    expect(planifier().formules.some((f) => f.sportAnnexe !== undefined)).toBe(false)
  })
})

describe('Formules du jour : composition', () => {
  it('commence par le petit-déjeuner et le goûter, puis les collations', () => {
    const moments = planifier().formules.map((f) => f.moment)
    expect(moments.slice(0, 2)).toEqual(['petit-dej', 'gouter'])
    expect(moments.slice(2).every((m) => m === 'collation')).toBe(true)
  })

  it('n’ajoute une collation que si le petit-déjeuner et le goûter ne suffisent pas', () => {
    const peu = { ...objectif, calories: BATCH_MOYEN.kcal + 700 }
    expect(planifier({ objectif: peu }).formules.map((f) => f.moment)).toEqual(['petit-dej', 'gouter'])
    expect(planifier().formules.length).toBeGreaterThan(2)
  })

  it('fait alterner les Formules préférées, et elles seules', () => {
    const semaine = jours(new Date(2026, 11, 21), 7).map((date) => planifier({ date }))
    const petitsDej = semaine.map((j) => j.formules[0]!.formule.id)
    expect(new Set(petitsDej)).toEqual(new Set(['tartines-fromage', 'avoine-banane-cacahuete']))
    expect(petitsDej[0]).not.toBe(petitsDej[1])
    for (const jour of semaine) {
      for (const f of jour.formules) expect(profil.formulesPreferees).toContain(f.formule.id)
      // Deux collations préférées : le goûter et la collation qui suit diffèrent.
      expect(jour.formules[1]!.formule.id).not.toBe(jour.formules[2]?.formule.id)
    }
  })

  it('prend toutes les Formules d’un moment si le Profil n’en retient aucune', () => {
    const semaine = jours(new Date(2026, 11, 21), 4).map((date) => planifier({ date, formulesPreferees: ['skyr-fruit'] }))
    expect(new Set(semaine.map((j) => j.formules[0]!.formule.id)).size).toBe(4)
    for (const jour of semaine) expect(jour.formules.slice(1).every((f) => f.formule.id === 'skyr-fruit')).toBe(true)
  })

  it('garde chaque quantité entre son minimum et son maximum, sur un pas', () => {
    for (const date of jours(new Date(2026, 11, 21), 7)) {
      for (const f of planifier({ date, formulesPreferees: TOUTES }).formules) {
        f.formule.composants.forEach((composant, i) => {
          if (estComposantFruit(composant)) return
          const { min, max, pas } = composant as ComposantAjustable
          const { quantite } = f.aliments[i]!
          expect(quantite).toBeGreaterThanOrEqual(min)
          expect(quantite).toBeLessThanOrEqual(max)
          expect(Number.isInteger((quantite - min) / pas)).toBe(true)
        })
      }
    }
  })
})

describe('Formules du jour : fruits de saison', () => {
  const fruitsDuMois = (mois: Mois) =>
    jours(new Date(2026, mois - 1, 1), 28).flatMap((date) =>
      planifier({ date, formulesPreferees: ['tartines-fromage', 'skyr-fruit'] })
        .formules.filter((f) => f.formule.id === 'skyr-fruit')
        .map((f) => f.aliments[1]!.ingredient),
    )

  it.each([1, 7, 10] as Mois[])('choisit des fruits de saison et les fait varier (mois %i)', (mois) => {
    const fruits = fruitsDuMois(mois)
    for (const fruit of fruits) expect(estDeSaison(INGREDIENTS[fruit], mois), fruit).toBe(true)
    expect(new Set(fruits).size).toBeGreaterThan(2)
  })

  it('suit les saisons : clémentines en hiver, fraises au printemps', () => {
    expect(fruitsDuMois(12)).toContain('clementine')
    expect(fruitsDuMois(12)).not.toContain('fraise')
    expect(fruitsDuMois(5)).toContain('fraise')
  })
})

describe('Formules du jour : Complément protéiné', () => {
  it('repère les Formules pauvres en protéines', () => {
    const pauvres = FORMULES.filter((f) => estPauvreEnProteines(f)).map((f) => f.id)
    expect(pauvres).toEqual(expect.arrayContaining(['tartines-sucrees', 'fruit-sec', 'tartines-cacahuete']))
    expect(pauvres).not.toContain('skyr-fruit')
    expect(pauvres).not.toContain('avoine-banane-cacahuete')
  })

  it('l’ajoute à une Formule pauvre en protéines', () => {
    const jour = planifier({ formulesPreferees: ['tartines-sucrees', 'fruit-sec'] })
    expect(jour.formules[0]!.complement).toBe('lait')
    expect(jour.formules[0]!.aliments.at(-1)!.ingredient).toBe('lait-demi-ecreme')
    expect(jour.formules[1]!.complement).toBe('skyr')
  })

  it('en ajoute à d’autres Formules, puis passe au skyr, quand les protéines manquent', () => {
    const jour = planifier({ objectif: { ...objectif, proteinesG: 400 }, formulesPreferees: TOUTES })
    for (const f of jour.formules) {
      const contientSkyr = f.formule.composants.some((c) => !estComposantFruit(c) && c.options.includes('skyr'))
      expect(f.complement, f.formule.id).toBe(contientSkyr ? f.formule.complement : 'skyr')
    }
  })

  it('le compte dans les valeurs de la Formule', () => {
    const jour = planifier({ formulesPreferees: ['tartines-sucrees', 'fruit-sec'] })
    const f = jour.formules[0]!
    const lait = f.aliments.at(-1)!
    expect(lait.quantite).toBe(COMPLEMENTS.lait.portion.quantite)
    expect(f.valeurs.kcal).toBeCloseTo(f.aliments.reduce((s, a) => s + a.valeurs.kcal, 0))
  })
})
