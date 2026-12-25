import { describe, expect, it } from 'vitest'
import { profilExemple } from '../test/profil-exemple'
import {
  KCAL_PAR_G,
  calculerObjectifNutritionnel,
  facteurActivite,
  metabolismeDeBase,
  type DonneesObjectif,
} from './objectif'

/** Homme de 180 cm, 71,5 kg, 29 ans ; 3 Séances, foot toutes les 1 à 2 semaines et tennis 1 fois par semaine. */
const homme = profilExemple()

/** Femme de 165 cm, 60 kg, 35 ans ; 2 Séances, aucun Sport annexe. */
const femme: DonneesObjectif = {
  tailleCm: 165,
  poidsKg: 60,
  age: 35,
  sexe: 'femme',
  seancesParSemaine: 2,
  sportsAnnexes: [],
}

/** Homme de 190 cm, 90 kg, 22 ans ; 5 Séances et 7 Sports annexes par semaine. */
const tresActif: DonneesObjectif = {
  tailleCm: 190,
  poidsKg: 90,
  age: 22,
  sexe: 'homme',
  seancesParSemaine: 5,
  sportsAnnexes: [
    { nom: 'foot', parSemaine: 3 },
    { nom: 'tennis', parSemaine: 3 },
    { nom: 'course', parSemaine: 1 },
  ],
}

describe('Métabolisme de base (Mifflin-St Jeor)', () => {
  it('ajoute 5 kcal pour un homme', () => {
    // 10 × 71,5 + 6,25 × 180 − 5 × 29 + 5
    expect(metabolismeDeBase(homme)).toBe(1700)
  })

  it('retire 161 kcal pour une femme', () => {
    // 10 × 60 + 6,25 × 165 − 5 × 35 − 161 = 1 295,25
    expect(metabolismeDeBase(femme)).toBe(1295)
  })
})

describe("Facteur d'activité", () => {
  it('part de 1,2 et ajoute 0,05 par Séance et 0,07 par Sport annexe hebdomadaire', () => {
    // 1,2 + 3 × 0,05 + 1,75 × 0,07 = 1,4725
    expect(facteurActivite(homme)).toEqual({ facteur: 1.47, sportsAnnexesParSemaine: 1.75, plafonne: false })
    expect(facteurActivite(femme)).toEqual({ facteur: 1.3, sportsAnnexesParSemaine: 0, plafonne: false })
  })

  it('plafonne à 1,9', () => {
    // 1,2 + 5 × 0,05 + 7 × 0,07 = 1,94
    expect(facteurActivite(tresActif)).toEqual({ facteur: 1.9, sportsAnnexesParSemaine: 7, plafonne: true })
  })

  it('augmente avec chaque Séance et chaque Sport annexe', () => {
    const plusDeSeances = facteurActivite({ ...homme, seancesParSemaine: 4 }).facteur
    const plusDeSport = facteurActivite({ ...homme, sportsAnnexes: [...homme.sportsAnnexes, { nom: 'vélo', parSemaine: 1 }] }).facteur
    expect(plusDeSeances).toBe(1.52)
    expect(plusDeSport).toBe(1.54)
  })
})

describe('Objectif nutritionnel sur des profils de référence', () => {
  it('homme de 71,5 kg modérément actif', () => {
    expect(calculerObjectifNutritionnel(homme)).toEqual({
      calories: 2800, // 1 700 × 1,47 = 2 499, + 300 = 2 799
      proteinesG: 129, // 1,8 × 71,5
      lipidesMinG: 57, // 0,8 × 71,5
      glucidesG: 443, // (2 800 − 129 × 4 − 57 × 9) / 4
      detail: {
        metabolismeDeBase: 1700,
        facteurActivite: 1.47,
        sportsAnnexesParSemaine: 1.75,
        facteurPlafonne: false,
        depenseJournaliere: 2499,
        surplusKcal: 300,
        ajustementKcal: 0,
        priseViseeG: { min: 180, max: 360 },
      },
    })
  })

  it('femme de 60 kg sans Sport annexe', () => {
    const objectif = calculerObjectifNutritionnel(femme)
    expect(objectif.detail.depenseJournaliere).toBe(1684) // 1 295 × 1,30 = 1 683,5
    expect(objectif).toMatchObject({ calories: 1980, proteinesG: 108, lipidesMinG: 48, glucidesG: 279 })
  })

  it('homme de 90 kg très actif, au facteur plafonné', () => {
    const objectif = calculerObjectifNutritionnel(tresActif)
    expect(objectif.detail).toMatchObject({ metabolismeDeBase: 1983, depenseJournaliere: 3768, facteurPlafonne: true })
    expect(objectif).toMatchObject({ calories: 4070, proteinesG: 162, lipidesMinG: 72, glucidesG: 694 })
  })

  it('retombe sur les calories visées en kcal des macronutriments, à l’arrondi près', () => {
    for (const profil of [homme, femme, tresActif]) {
      const { calories, proteinesG, lipidesMinG, glucidesG } = calculerObjectifNutritionnel(profil)
      expect(Math.abs(proteinesG * 4 + lipidesMinG * 9 + glucidesG * 4 - calories)).toBeLessThanOrEqual(2)
    }
  })
})

describe('Surplus', () => {
  it('vaut +300 kcal par défaut, pour la prise de masse', () => {
    expect(calculerObjectifNutritionnel(homme).detail.surplusKcal).toBe(300)
  })

  it('est un paramètre : 0 au maintien, négatif en sèche', () => {
    expect(calculerObjectifNutritionnel(homme, { surplusKcal: 0 }).calories).toBe(2500)
    expect(calculerObjectifNutritionnel(homme, { surplusKcal: -500 }).calories).toBe(2000)
  })

  it('ne donne jamais de glucides négatifs', () => {
    const objectif = calculerObjectifNutritionnel(homme, { surplusKcal: -2000 })
    expect(objectif.calories).toBe(500)
    expect(objectif.glucidesG).toBe(0)
  })
})

describe('Ajustement des Bilans', () => {
  it('s’ajoute au surplus, et les glucides suivent seuls', () => {
    const avant = calculerObjectifNutritionnel(homme)
    const plus = calculerObjectifNutritionnel({ ...homme, ajustementKcal: 150 })
    expect(plus).toMatchObject({ calories: 2950, proteinesG: avant.proteinesG, lipidesMinG: avant.lipidesMinG })
    expect(plus.detail).toMatchObject({ surplusKcal: 300, ajustementKcal: 150 })
    expect(calculerObjectifNutritionnel({ ...homme, ajustementKcal: -300 }).calories).toBe(2500)
  })
})

describe('Recalcul quand le Profil change', () => {
  it('suit le poids', () => {
    const avant = calculerObjectifNutritionnel(homme)
    const apres = calculerObjectifNutritionnel({ ...homme, poidsKg: 75 })
    // 10 × 75 + 6,25 × 180 − 5 × 29 + 5 = 1 735 ; × 1,47 = 2 550,45
    expect(apres).toMatchObject({ calories: 2850, proteinesG: 135, lipidesMinG: 60 })
    expect(apres.calories).toBeGreaterThan(avant.calories)
  })

  it('suit le nombre de Séances et les Sports annexes', () => {
    expect(calculerObjectifNutritionnel({ ...homme, seancesParSemaine: 5 }).calories).toBe(2970) // 1 700 × 1,57 + 300
    expect(calculerObjectifNutritionnel({ ...homme, sportsAnnexes: [] }).calories).toBe(2600) // 1 700 × 1,35 + 300
  })

  it('ignore les champs du Profil sans effet sur le calcul', () => {
    const autre = { ...homme, exclusions: [], jourDesCourses: 'mercredi' as const, congelateur: false }
    expect(calculerObjectifNutritionnel(autre)).toEqual(calculerObjectifNutritionnel(homme))
  })
})

describe('Cohérence des macronutriments avec les calories', () => {
  it('protéines × 4 + lipides × 9 + glucides × 4 tombe à 2 kcal près de l’objectif', () => {
    // Seul l'arrondi des glucides au gramme (4 kcal) crée un écart, de −2 à +2 kcal.
    for (const sexe of ['homme', 'femme'] as const)
      for (let tailleCm = 140; tailleCm <= 220; tailleCm += 5)
        for (let poidsKg = 40; poidsKg <= 160; poidsKg += 3.7)
          for (let age = 16; age <= 80; age += 8)
            for (const seancesParSemaine of [2, 3, 4, 5] as const) {
              const profil: DonneesObjectif = { sexe, tailleCm, poidsKg, age, seancesParSemaine, sportsAnnexes: [] }
              const { calories, proteinesG, lipidesMinG, glucidesG } = calculerObjectifNutritionnel(profil)
              const somme =
                proteinesG * KCAL_PAR_G.proteines + lipidesMinG * KCAL_PAR_G.lipides + glucidesG * KCAL_PAR_G.glucides
              expect(Math.abs(somme - calories), JSON.stringify(profil)).toBeLessThanOrEqual(2)
            }
  })

  it('vaut 2 801 kcal pour 2 800 sur le profil de référence', () => {
    const { proteinesG, lipidesMinG, glucidesG } = calculerObjectifNutritionnel(homme)
    expect(proteinesG * 4 + lipidesMinG * 9 + glucidesG * 4).toBe(2801)
  })
})
