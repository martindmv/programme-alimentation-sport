import { describe, expect, it } from 'vitest'
import { RECETTES } from './base-recettes'
import { INGREDIENTS } from './catalogue-ingredients'
import { TOUS_LES_MOIS, valeursPour } from './ingredients'
import { aProduitFrais, estRecetteDeSaison, type QuantiteIngredient } from './recettes'

/**
 * Deux semaines de Menu sans répétition demandent environ 8 Batchs, dont 2 de
 * poisson, et quelques-uns à longue conservation pour la fin de semaine. On
 * veut au moins le triple de choix chaque mois, pour que la saison reste une
 * préférence qui ne bloque jamais le Menu.
 */
const DE_SAISON_MIN = 24
const POISSON_DE_SAISON_MIN = 6
const LONGUE_CONSERVATION_DE_SAISON_MIN = 6

const poisson = (r: (typeof RECETTES)[number]) => r.etiquettes.includes('poisson')

describe('Base de Recettes intégrée', () => {
  it('compte une quarantaine de Recettes, aux identifiants uniques', () => {
    expect(RECETTES.length).toBeGreaterThanOrEqual(35)
    expect(new Set(RECETTES.map((r) => r.id)).size).toBe(RECETTES.length)
  })

  // « pimenté » désigne le piquant (harissa, piment…) ; curry, couscous ou moutarde n'en sont pas.
  it("n'a rien de pimenté ni de wrap", () => {
    for (const r of RECETTES) {
      expect(r.etiquettes).not.toContain('pimenté')
      expect(r.etiquettes).not.toContain('wrap')
    }
  })

  it('fait tourner au moins 5 espèces de poisson', () => {
    // L'espèce d'une Recette de poisson : son ingrédient qui apporte le plus de protéines.
    const proteines = (q: QuantiteIngredient) => valeursPour(INGREDIENTS[q.ingredient], q.g).proteinesG
    const especes = new Set(
      RECETTES.filter(poisson).map((r) => r.ingredients.reduce((max, q) => (proteines(q) > proteines(max) ? q : max)).ingredient),
    )
    expect(especes.size).toBeGreaterThanOrEqual(5)
  })

  it.each(TOUS_LES_MOIS)('garde assez de Recettes de saison au mois %i', (mois) => {
    const deSaison = RECETTES.filter((r) => estRecetteDeSaison(r, mois))
    expect(deSaison.length).toBeGreaterThanOrEqual(DE_SAISON_MIN)
    expect(deSaison.filter(poisson).length).toBeGreaterThanOrEqual(POISSON_DE_SAISON_MIN)
    expect(deSaison.filter((r) => !aProduitFrais(r)).length).toBeGreaterThanOrEqual(LONGUE_CONSERVATION_DE_SAISON_MIN)
  })
})
