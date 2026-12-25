import { describe, expect, it } from 'vitest'
import { ajouterJours } from '../dates'
import type { Profil } from '../profil/profil'
import { profilExemple } from '../test/profil-exemple'
import { RECETTES } from './base-recettes'
import { INGREDIENTS, type IdIngredient } from './catalogue-ingredients'
import { RAYONS } from './ingredients'
import {
  TOLERANCE_UNITE,
  libelleBesoin,
  libelleUnites,
  listeDeCourses,
  unitesPour,
  type ArticleDeCourses,
  type ListeDeCourses,
} from './liste-de-courses'
import {
  contexteMenu,
  menusPourLesCourses,
  proposerMenu,
  repasDeLaSemaine,
  validerMenu,
  type BatchDuMenu,
  type MenuSemaine,
} from './menu'

const SAMEDI = '2026-12-26'

/** Des Formules sans fruit frais, sans viande et sans riz, pour isoler les ingrédients des Batchs. */
const FORMULES_SIMPLES = ['tartines-fromage', 'fruit-sec']

function profil(modifs: Partial<Profil> = {}): Profil {
  return { ...profilExemple(), formulesPreferees: FORMULES_SIMPLES, ...modifs }
}

type BatchVoulu = Pick<BatchDuMenu, 'recette' | 'legumes' | 'portions'> & {
  /** Nombre de jours entre les courses et la Date limite de cuisson. */
  cuisson: number
  /** Les Repas principaux couverts ; toutes les portions par défaut. */
  nbRepas?: number
}

/** Un Menu validé, dont les Batchs couvrent les repas de la semaine à la suite. */
function menuDeTest(batchs: BatchVoulu[], jusquau = ajouterJours(SAMEDI, 7)): MenuSemaine {
  const repas = repasDeLaSemaine(SAMEDI, jusquau)
  return {
    dateCourses: SAMEDI,
    jusquau,
    batchs: batchs.map(({ recette, legumes, portions, cuisson, nbRepas = portions }) => ({
      recette,
      legumes,
      portions,
      repas: repas.splice(0, nbRepas),
      dateLimiteCuisson: ajouterJours(SAMEDI, cuisson),
    })),
    repasNonCouverts: repas,
    refusees: [],
    empreinte: '',
    valideLe: `${SAMEDI}T10:00:00.000Z`,
  }
}

const POULET_RIZ: BatchVoulu = { recette: 'poulet-riz-legume', legumes: ['courgette'], portions: 4, cuisson: 0 }

const tousLesArticles = (liste: ListeDeCourses) => [...liste.placard, ...liste.rayons.flatMap((r) => r.articles)]
const article = (liste: ListeDeCourses, id: IdIngredient): ArticleDeCourses | undefined =>
  tousLesArticles(liste).find((a) => a.ingredient === id)

describe('Quantités des Batchs', () => {
  it('compte toutes les portions, celles à congeler comprises, et arrondit à l’unité d’achat supérieure', () => {
    const liste = listeDeCourses(menuDeTest([{ ...POULET_RIZ, nbRepas: 3 }]), profil())
    // 4 portions de 180 g : une barquette de 500 g ne suffit pas.
    expect(article(liste, 'filet-poulet')).toMatchObject({ g: 720, unites: 2 })
    // 4 portions de 150 g : 2,4 courgettes de 250 g.
    expect(article(liste, 'courgette')).toMatchObject({ g: 600, unites: 3 })
  })

  it('additionne un ingrédient présent dans plusieurs Batchs avant d’arrondir', () => {
    const liste = listeDeCourses(
      menuDeTest([
        POULET_RIZ,
        { recette: 'blanquette-poulet', legumes: ['poireau'], portions: 4, cuisson: 2 },
      ]),
      profil(),
    )
    expect(article(liste, 'filet-poulet')).toMatchObject({ g: 4 * 180 + 4 * 170, unites: 3 })
    expect(article(liste, 'riz-basmati')).toMatchObject({ g: 4 * 90 + 4 * 80, unites: 1 })
    expect(tousLesArticles(liste).filter((a) => a.ingredient === 'filet-poulet')).toHaveLength(1)
  })

  it('n’achète pas une unité de plus pour un dépassement de 5 % d’une unité au plus', () => {
    const unites = (id: IdIngredient, g: number) => unitesPour(g, INGREDIENTS[id].achat)
    expect(unites('baguette', 510)).toBe(2)
    expect(unites('baguette', 520)).toBe(3)
    expect(unites('emmental', 260)).toBe(1)
    // Jamais un fruit de moins, même quand il en faut beaucoup.
    expect(unites('banane', 20 * 120)).toBe(20)
    expect(unites('banane', 21 * 120)).toBe(21)
    expect(unites('muscade', 1)).toBe(1)
  })

  it('indique le légume choisi pour chaque Légume variable, et lui seul', () => {
    const liste = listeDeCourses(menuDeTest([{ ...POULET_RIZ, legumes: ['brocoli'] }]), profil())
    expect(article(liste, 'brocoli')).toMatchObject({ g: 600, unites: 2 })
    for (const autre of ['courgette', 'poivron', 'carotte', 'haricots-verts-surgeles'] as const) {
      expect(article(liste, autre)).toBeUndefined()
    }
  })
})

describe('Rayons et placard', () => {
  const liste = listeDeCourses(
    menuDeTest([
      POULET_RIZ,
      { recette: 'gratin-lieu-legume-riz', legumes: ['epinards-surgeles'], portions: 4, cuisson: 2 },
    ]),
    profil(),
  )

  it('regroupe par rayon, dans l’ordre des rayons, sans rayon vide', () => {
    const ordre = Object.keys(RAYONS)
    const rayons = liste.rayons.map((r) => r.rayon)
    expect(rayons).toEqual(ordre.filter((r) => rayons.includes(r as (typeof rayons)[number])))
    expect(rayons).toContain('surgeles')
    expect(rayons).not.toContain('poissonnerie')
    for (const { rayon, articles } of liste.rayons) {
      expect(articles.length).toBeGreaterThan(0)
      for (const a of articles) expect(INGREDIENTS[a.ingredient].rayon).toBe(rayon)
    }
  })

  it('met les Produits de placard à part, et eux seuls', () => {
    expect(liste.placard.map((a) => a.ingredient)).toEqual(expect.arrayContaining(['riz-basmati', 'huile-olive']))
    expect(liste.placard.every((a) => INGREDIENTS[a.ingredient].placard)).toBe(true)
    expect(liste.rayons.flatMap((r) => r.articles).some((a) => INGREDIENTS[a.ingredient].placard)).toBe(false)
  })
})

describe('À congeler en rentrant', () => {
  /** Ce qu'il faut congeler sur ce Menu, en grammes par ingrédient. */
  const aCongeler = (...batchs: BatchVoulu[]) =>
    Object.fromEntries(
      tousLesArticles(listeDeCourses(menuDeTest(batchs), profil()))
        .filter((a) => a.aCongelerG > 0)
        .map((a) => [a.ingredient, a.aCongelerG]),
    )
  const SAUMON: BatchVoulu = { recette: 'saumon-pommes-de-terre-poireaux', legumes: [], portions: 4, cuisson: 1 }
  const saumonG = 4 * RECETTES.find((r) => r.id === SAUMON.recette)!.ingredients.find((q) => q.ingredient === 'saumon')!.g

  it('marque la viande et le poisson crus des Batchs cuisinés trop tard, et rien d’autre', () => {
    expect(
      aCongeler(
        POULET_RIZ,
        { ...SAUMON, cuisson: 2 },
        { recette: 'goulash-boeuf', legumes: legumesDe('goulash-boeuf'), portions: 4, cuisson: 4 },
      ),
    ).toEqual({ saumon: saumonG, 'boeuf-a-braiser': 4 * 170 })
  })

  it('garde au frigo la viande 2 jours et le poisson 1 jour', () => {
    expect(aCongeler({ ...POULET_RIZ, cuisson: 2 })).toEqual({})
    expect(aCongeler({ ...POULET_RIZ, cuisson: 3 })).toEqual({ 'filet-poulet': 720 })
    expect(aCongeler({ ...SAUMON, cuisson: 1 })).toEqual({})
    expect(aCongeler({ ...SAUMON, cuisson: 2 })).toEqual({ saumon: saumonG })
  })

  it('ne congèle que la part du Batch tardif quand deux Batchs se partagent la viande', () => {
    expect(
      aCongeler(POULET_RIZ, { recette: 'blanquette-poulet', legumes: ['poireau'], portions: 4, cuisson: 4 }),
    ).toEqual({ 'filet-poulet': 4 * 170 })
  })

  it('ne concerne ni le poisson surgelé ni les conserves', () => {
    expect(
      aCongeler(
        { recette: 'gratin-lieu-legume-riz', legumes: ['epinards-surgeles'], portions: 4, cuisson: 5 },
        { recette: 'pates-thon-tomate', legumes: legumesDe('pates-thon-tomate'), portions: 4, cuisson: 6 },
      ),
    ).toEqual({})
  })
})

/** La première option de chaque Légume variable. */
function legumesDe(id: string): IdIngredient[] {
  return RECETTES.find((r) => r.id === id)!.legumesVariables.map((e) => e.options[0]!)
}

describe('Formules de la semaine', () => {
  /** Une banane à chaque petit-déjeuner, aucune au goûter. */
  const BANANE = { formulesPreferees: ['avoine-banane-cacahuete', 'fruit-sec'] }

  it('compte 7 petits-déjeuners, du lendemain des courses au jour des courses suivant', () => {
    const liste = listeDeCourses(menuDeTest([POULET_RIZ]), profil(BANANE))
    expect(article(liste, 'banane')).toMatchObject({ g: 7 * 120, unites: 7 })
    expect(article(liste, 'beurre-cacahuete')).toBeDefined()
  })

  it('suit une semaine plus courte', () => {
    const liste = listeDeCourses(menuDeTest([{ ...POULET_RIZ, portions: 3 }], ajouterJours(SAMEDI, 3)), profil(BANANE))
    expect(article(liste, 'banane')).toMatchObject({ g: 3 * 120, unites: 3 })
  })

  it('ne grossit pas les Formules pour compenser un Repas hors plan', () => {
    const formules = (nbRepas: number) => {
      const liste = listeDeCourses(menuDeTest([{ ...POULET_RIZ, nbRepas }]), profil())
      return (['baguette', 'emmental', 'abricot-sec', 'pruneau'] as const).map((id) => article(liste, id)?.g)
    }
    expect(formules(4)).toEqual(formules(1))
    expect(formules(4)[0]).toBeGreaterThan(0)
  })

  it('garde l’Objectif nutritionnel de la validation quand un Bilan le révise', () => {
    const avant = profil(BANANE)
    const apres = { ...avant, poidsKg: 73, ajustementKcal: 150 }
    const proposition = menuDeTest([POULET_RIZ])
    const valide = validerMenu(proposition, avant)
    expect(listeDeCourses(valide, apres)).toEqual(listeDeCourses(valide, avant))
    // Le Menu validé après le Bilan compte, lui, le nouvel objectif.
    expect(listeDeCourses(validerMenu(proposition, apres), apres)).not.toEqual(listeDeCourses(valide, apres))
  })

  it('additionne ce que Batchs et Formules ont en commun', () => {
    const crunchy = { formulesPreferees: ['crunchy-lait', 'fruit-sec'] }
    const laitG = (batch: BatchVoulu) => article(listeDeCourses(menuDeTest([batch]), profil(crunchy)), 'lait-demi-ecreme')!.g
    // 120 g de lait par portion d'endives au jambon, en plus des 7 bols d'au moins 200 ml.
    const endives = laitG({ recette: 'endives-jambon', legumes: legumesDe('endives-jambon'), portions: 4, cuisson: 0 })
    expect(endives).toBeGreaterThanOrEqual(4 * 120 + 7 * 200)
    expect(laitG(POULET_RIZ)).toBeGreaterThanOrEqual(7 * 200)
  })
})

describe('Menus proposés', () => {
  it('achètent assez à la tolérance près, sans une unité de trop, et ne congèlent que du cru', () => {
    for (let s = 0; s < 8; s++) {
      const dateCourses = ajouterJours(SAMEDI, 7 * s * 6)
      const p = profilExemple()
      const menu = proposerMenu(contexteMenu({ profil: p, dateCourses, repasHorsPlan: [], menus: [] }), {
        hasard: () => (s + 0.5) / 8,
      })
      for (const a of tousLesArticles(listeDeCourses(menu, p))) {
        const { achat, aCuisinerVite } = INGREDIENTS[a.ingredient]
        expect((a.unites + TOLERANCE_UNITE) * achat.g).toBeGreaterThanOrEqual(a.g)
        expect((a.unites - 1) * achat.g).toBeLessThan(a.g)
        expect(a.aCongelerG).toBeLessThanOrEqual(aCuisinerVite ? a.g : 0)
      }
    }
  })

  it('n’ont une Liste de courses qu’une fois validés, jusqu’au jour des courses suivant', () => {
    const valide = menuDeTest([POULET_RIZ])
    const { valideLe: _, ...propose } = { ...valide, dateCourses: valide.jusquau, jusquau: ajouterJours(valide.jusquau, 7) }
    const menus = [valide, propose]
    expect(menusPourLesCourses('2026-12-24', menus)).toEqual([valide])
    expect(menusPourLesCourses('2027-01-01', menus)).toEqual([valide])
    expect(menusPourLesCourses(valide.jusquau, menus)).toEqual([])
  })
})

describe('Libellés', () => {
  it('accorde les unités d’achat', () => {
    const unites = (n: number, id: IdIngredient) => libelleUnites(n, INGREDIENTS[id].achat)
    expect(unites(1, 'pates')).toBe('1 paquet de 500 g')
    expect(unites(2, 'filet-poulet')).toBe('2 barquettes de 4 filets')
    expect(unites(3, 'courgette')).toBe('3 courgettes')
    expect(unites(2, 'panais')).toBe('2 panais')
    expect(unites(2, 'ail')).toBe('2 têtes d’ail')
    expect(unites(2, 'chou-fleur')).toBe('2 choux-fleurs')
    expect(unites(2, 'patate-douce')).toBe('2 patates douces')
    expect(unites(2, 'emmental')).toBe('2 morceaux de 250 g')
  })

  it('donne un pluriel à toute unité que la règle générale n’accorde pas', () => {
    const irreguliers = Object.values(INGREDIENTS).filter(({ achat }) => /^\S*(-\S+|al|au|eu)(\s|$)/.test(achat.nom))
    expect(irreguliers.length).toBeGreaterThan(0)
    for (const { achat } of irreguliers) expect(achat.pluriel, achat.nom).toBeDefined()
  })

  it('dit le besoin en grammes ou en kilos, à la pièce ou en litres quand c’est plus parlant', () => {
    expect(libelleBesoin('filet-poulet', 720)).toBe('720 g')
    expect(libelleBesoin('filet-poulet', 1400)).toBe('1,4 kg')
    expect(libelleBesoin('oeuf', 50)).toBe('1 œuf')
    expect(libelleBesoin('oeuf', 400)).toBe('8 œufs')
    expect(libelleBesoin('lait-demi-ecreme', 1957)).toBe('1,9 L')
    expect(libelleBesoin('bouillon-volaille', 18)).toBe('1,8 cube')
    expect(libelleBesoin('bouquet-garni', 6)).toBe('2 bouquets')
  })
})
