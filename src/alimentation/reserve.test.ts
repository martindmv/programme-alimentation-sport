import { describe, expect, it } from 'vitest'
import { ajouterJours, joursEntre } from '../dates'
import type { Profil } from '../profil/profil'
import { profilExemple } from '../test/profil-exemple'
import { RECETTES } from './base-recettes'
import { journeeDuJour, portionsADecongeler, portionsEnTrop } from './du-jour'
import { declarerHorsPlan, suivreMenus, type LotReserve, type Suivi } from './glissement'
import { listeDeCourses } from './liste-de-courses'
import {
  BATCH_PREFERE,
  batchAAgrandir,
  changerTailleBatch,
  contexteMenu,
  estAJour,
  estAgrandi,
  garderLot,
  memeRepas,
  proposerMenu,
  remplacerBatch,
  repasCouverts,
  repasDeLaSemaine,
  reprendreLots,
  validerMenu,
  type ContexteMenu,
  type MenuSemaine,
  type RepasPrincipal,
} from './menu'
import { congeler, inventaire, lotAjoute, reservePourMenu } from './reserve'

const SAM = '2026-12-26'
const jour = (n: number) => ajouterJours(SAM, n)
const midi = (date: string): RepasPrincipal => ({ date, moment: 'dejeuner' })
const soir = (date: string): RepasPrincipal => ({ date, moment: 'diner' })
const profil = profilExemple()
const RIEN: Suivi = { repasHorsPlan: [], manges: [], cuissons: [], reserve: [] }
const recette = (id: string) => RECETTES.find((r) => r.id === id)!

/** Un hasard reproductible. */
const alea = (graine: number) => () => (graine = (graine * 16807) % 2147483647) / 2147483647

/** Un lot ajouté à la main, congelé bien avant les courses. */
const lot = (id: string, portions: number, congeleLe = jour(-30)): LotReserve => ({
  id: `lot ${id}`,
  recette: id,
  legumes: recette(id).legumesVariables.map((e) => e.options[0]!),
  cuisineLe: congeleLe,
  congeleLe,
  portions,
  correction: 0,
})
const [GOULASH, CHILI, DAHL] = ['goulash-boeuf', 'chili-con-carne-doux', 'poulet-lentilles-carottes']

interface Options {
  menus?: MenuSemaine[]
  dateCourses?: string
  profil?: Partial<Profil>
}
const contexte = (suivi: Suivi, { menus = [], dateCourses = SAM, profil: p }: Options = {}): ContexteMenu =>
  contexteMenu({
    profil: { ...profil, ...p },
    dateCourses,
    repasHorsPlan: suivi.repasHorsPlan,
    menus,
    reserve: reservePourMenu(menus, suivi),
  })
const avec = (...reserve: LotReserve[]): Suivi => ({ ...RIEN, reserve })
const proposer = (suivi: Suivi, options?: Options) => proposerMenu(contexte(suivi, options), { hasard: alea(7) })
/** Une proposition où un Batch peut être agrandi : toutes n'en ont pas, bien des Recettes sont déjà à leur Batch max. */
function proposerAAgrandir(ctx: ContexteMenu): { menu: MenuSemaine; index: number } {
  for (let graine = 1; graine <= 30; graine++) {
    const menu = proposerMenu(ctx, { hasard: alea(graine) })
    const index = batchAAgrandir(menu, ctx)
    if (index !== undefined) return { menu, index }
  }
  throw new Error('Aucune proposition à agrandir.')
}
const nbReserve = (menu: MenuSemaine) => menu.reserve!.reduce((n, r) => n + r.repas.length, 0)

describe('De la cuisson au Menu suivant', () => {
  it('une portion envoyée en Réserve est proposée dans un Menu suivant', () => {
    // On valide un Menu avec un Batch plus gros, pour la Réserve.
    const { menu: propose, index: i } = proposerAAgrandir(contexte(RIEN))
    const premier = validerMenu(changerTailleBatch(propose, i, true), profil)
    const { recette: id, dateLimiteCuisson } = premier.batchs[i]!

    // Une fois le Batch cuisiné, ses 2 portions en trop sont à congeler, et on confirme.
    const lendemain = ajouterJours(dateLimiteCuisson, 1)
    const [enTrop] = portionsEnTrop(suivreMenus([premier], RIEN), lendemain, true)
    expect(enTrop).toMatchObject({ portions: 2, aCongeler: true, recette: { id } })
    const { lot, cuisson } = congeler(enTrop!, RIEN, lendemain)
    expect(cuisson).toEqual({ dateCourses: SAM, recette: id, jour: dateLimiteCuisson })
    const suivi: Suivi = { ...RIEN, cuissons: [cuisson!], reserve: [lot] }
    expect(portionsEnTrop(suivreMenus([premier], suivi), lendemain, true)).toEqual([])
    // Les portions fraîches gardent leurs repas.
    expect(suivreMenus([premier], suivi)[0]!.batchs.map((b) => b.repas)).toEqual(premier.batchs.map((b) => b.repas))

    // Elle attend 2 semaines après la cuisson, puis un Menu la propose.
    const menus = [premier]
    const semaines = [7, 14, 21].map((n) => {
      const menu = proposer(suivi, { menus, dateCourses: jour(n) })
      menus.push(validerMenu(menu, profil))
      return menu
    })
    const servies = semaines.flatMap((m) => m.reserve!)
    expect(servies.every((r) => r.lot === lot.id && r.recette === id)).toBe(true)
    const repas = servies.flatMap((r) => r.repas)
    for (const r of repas) expect(joursEntre(dateLimiteCuisson, r.date)).toBeGreaterThanOrEqual(14)
    // Chaque portion sert une fois, et une seule.
    expect(repas).toHaveLength(2)
    expect(inventaire(menus, suivi, jour(29))).toEqual([])
  })
})

describe('Réserve dans le Menu', () => {
  const semaine = repasDeLaSemaine(SAM, jour(7))

  it('couvre la fin de la semaine, et les Batchs le reste', () => {
    const menu = proposer(avec(lot(GOULASH!, 2)))
    expect(menu.reserve).toMatchObject([{ recette: GOULASH, repas: [soir(jour(6)), midi(jour(7))] }])
    expect(menu.repasNonCouverts).toEqual([])
    expect(repasCouverts(menu)).toEqual(semaine)
    for (const b of menu.batchs) expect(b.portions).toBeGreaterThanOrEqual(BATCH_PREFERE)
  })

  it('prend au plus 4 portions, les plus anciennes d’abord', () => {
    const menu = proposer(avec(lot(CHILI!, 3, jour(-20)), lot(DAHL!, 3, jour(-40))))
    expect(nbReserve(menu)).toBe(4)
    expect(menu.reserve!.map((r) => [r.recette, r.repas.length])).toEqual([[CHILI, 1], [DAHL, 3]])
    expect(repasCouverts(menu)).toEqual(semaine)
  })

  it('ne sert rien le jour des courses, faute de pouvoir décongeler la veille', () => {
    const repasHorsPlan = semaine.slice(3)
    const menu = proposer({ ...avec(lot(GOULASH!, 4)), repasHorsPlan })
    expect(repasCouverts({ ...menu, batchs: [] }).every((r) => r.date > SAM)).toBe(true)
  })

  it('ne congèle pas des portions neuves pour en sortir d’anciennes', () => {
    for (let n = 1; n <= 8; n++) {
      const menu = proposer({ ...avec(lot(GOULASH!, 4)), repasHorsPlan: semaine.slice(n) })
      if (nbReserve(menu) > 1) expect(menu.batchs.every((b) => b.portions === b.repas.length), `${n} repas`).toBe(true)
    }
  })

  it('attend 2 semaines après la cuisson, et ne recuisine pas la Recette autour', () => {
    expect(nbReserve(proposer(avec(lot(GOULASH!, 4, jour(-6)))))).toBe(0)
    // Cuisinée 10 jours avant les courses, elle ne sert qu'à partir du 4e jour.
    const repas = proposer(avec(lot(GOULASH!, 4, jour(-10)))).reserve!.flatMap((r) => r.repas)
    expect(repas.length).toBeGreaterThan(0)
    expect(repas.every((r) => r.date >= jour(4))).toBe(true)

    const suivi = avec(...RECETTES.filter((r) => r.congelable).slice(0, 12).map((r) => lot(r.id, 1)))
    for (let graine = 1; graine <= 10; graine++) {
      const ctx = contexte(suivi)
      let menu = proposerMenu(ctx, { hasard: alea(graine) })
      menu = remplacerBatch(menu, 0, ctx, alea(graine)) ?? menu
      const servies = menu.reserve!.map((r) => r.recette)
      expect(menu.batchs.some((b) => servies.includes(b.recette))).toBe(false)
    }
  })

  it('ne recuisine pas la Recette dans le Menu suivant, et ne ressert pas le reste du lot', () => {
    const suivi = avec(lot(DAHL!, 6))
    const premier = validerMenu(proposer(suivi), profil)
    expect(nbReserve(premier)).toBe(4)
    const second = proposer(suivi, { menus: [premier], dateCourses: jour(7) })
    expect(nbReserve(second)).toBe(0)
    expect(second.batchs.some((b) => b.recette === DAHL)).toBe(false)
    const troisieme = proposer(suivi, { menus: [premier, validerMenu(second, profil)], dateCourses: jour(14) })
    // Le dernier repas du premier Menu est le 7e jour : seul celui du 21e est à 2 semaines.
    expect(troisieme.reserve).toMatchObject([{ repas: [midi(jour(21))] }])
  })

  it('laisse de côté ce qui est trop vieux, exclu, ou sans congélateur', () => {
    expect(nbReserve(proposer(avec(lot(DAHL!, 2, jour(-90)))))).toBe(2)
    expect(nbReserve(proposer(avec(lot(DAHL!, 2, jour(-91)))))).toBe(0)
    const sansCarotte = { exclusions: [{ type: 'ingredient' as const, valeur: 'carotte' }] }
    expect(nbReserve(proposer(avec(lot(DAHL!, 2)), { profil: sansCarotte }))).toBe(0)
    expect(nbReserve(proposer(avec(lot(DAHL!, 2)), { profil: { congelateur: false } }))).toBe(0)
  })

  it('refait la proposition quand la Réserve change', () => {
    const menu = proposer(RIEN)
    expect(estAJour(menu, contexte(RIEN))).toBe(true)
    expect(estAJour(menu, contexte(avec(lot(GOULASH!, 1))))).toBe(false)
  })

  it('garde un lot pour un autre Menu, puis le reprend', () => {
    const ctx = contexte(avec(lot(DAHL!, 4), lot(CHILI!, 1, jour(-20))))
    const menu = proposerMenu(ctx, { hasard: alea(5) })
    const sans = garderLot(menu, menu.reserve!.find((r) => r.recette === DAHL)!.lot, ctx, alea(5))
    expect(sans.reserve!.map((r) => r.recette)).toEqual([CHILI])
    expect(repasCouverts(sans)).toEqual(semaine)
    expect(reprendreLots(sans, ctx, alea(5)).reserve!.some((r) => r.recette === DAHL)).toBe(true)
  })

  it('n’ajoute rien à la Liste de courses', () => {
    const menu = proposer(avec(lot(GOULASH!, 2)))
    const ingredients = (m: MenuSemaine) => {
      const { placard, rayons } = listeDeCourses(m, profil)
      return [...placard, ...rayons.flatMap((r) => r.articles)].map((a) => a.ingredient)
    }
    expect(ingredients({ ...menu, batchs: [] })).not.toContain('boeuf-a-braiser')
    expect(ingredients(menu).length).toBeGreaterThan(0)
  })
})

describe('Réserve et glissement', () => {
  const suivi = avec(lot(GOULASH!, 2))
  const menu = validerMenu(proposer(suivi), profil)
  const suivre = (s: Suivi) => suivreMenus([menu], s)[0]!

  it('suit le Menu tel quel sans Repas hors plan', () => {
    expect(suivre(suivi)).toEqual(menu)
  })

  it('un Batch qui glisse prend la place d’une portion, qui reste en Réserve', () => {
    const { suivi: suite } = declarerHorsPlan([menu], suivi, soir(jour(5)), true, SAM)
    const apres = suivre(suite)
    expect(apres.batchs.every((b) => b.repas.length === b.portions)).toBe(true)
    expect(apres.reserve).toMatchObject([{ repas: [midi(jour(7))] }])
    expect(reservePourMenu([menu], suite).lots).toMatchObject([{ portions: 1 }])
    expect(suivre(declarerHorsPlan([menu], suite, soir(jour(5)), false, SAM).suivi)).toEqual(menu)
  })

  it('une portion retirée du congélateur laisse son repas libre', () => {
    const corrige = avec({ ...lot(GOULASH!, 2), correction: -1 })
    expect(suivre(corrige).reserve).toMatchObject([{ repas: [soir(jour(6))] }])
    const { repas } = journeeDuJour({ profil, menus: [menu], suivi: corrige, sports: [], jour: jour(7) })
    expect(repas.find((r) => r.id === 'dejeuner')!.sansPortion).toBe('sans-batch')
  })

  it('une portion congelée ne revient pas dans son Batch quand le Repas hors plan est annulé', () => {
    const plein = validerMenu(proposer(RIEN), profil)
    const horsPlan = { ...RIEN, repasHorsPlan: [midi(jour(7))] }
    const veille = jour(6)
    const dernier = plein.batchs.at(-1)!
    const enTrop = portionsEnTrop(suivreMenus([plein], horsPlan), veille, true)[0]!
    expect(enTrop.recette.id).toBe(dernier.recette)
    const congelee = { ...RIEN, reserve: [congeler(enTrop, horsPlan, veille).lot] }
    const apres = suivreMenus([plein], congelee)[0]!.batchs.at(-1)!
    expect(apres.repas).toEqual(dernier.repas.slice(0, -1))
    expect(portionsEnTrop(suivreMenus([plein], congelee), veille, true)).toEqual([])
  })
})

describe('Au quotidien', () => {
  const suivi = avec(lot(GOULASH!, 2))
  const menu = validerMenu(proposer(suivi), profil)

  it('fait passer les portions au frigo la veille de leurs repas', () => {
    const suivis = suivreMenus([menu], suivi)
    const rappel = (n: number) => portionsADecongeler(suivis, jour(n)).map((p) => [p.recette.id, p.repas])
    expect(rappel(4)).toEqual([])
    expect(rappel(5)).toEqual([[GOULASH, [soir(jour(6))]]])
    expect(rappel(6)).toEqual([[GOULASH, [midi(jour(7))]]])
    expect(rappel(7)).toEqual([])
  })

  it('montre la portion parmi les repas du jour, comptée dans les calories', () => {
    const { repas } = journeeDuJour({ profil, menus: [menu], suivi, sports: [], jour: jour(6) })
    const diner = repas.find((r) => r.id === 'diner')!
    expect(diner).toMatchObject({ plat: recette(GOULASH!).nom, precision: 'de la Réserve', recette: GOULASH })
    expect(diner.aliments.length).toBeGreaterThan(3)
  })
})

describe('Inventaire', () => {
  it('compte ce qui est au congélateur : la portion du jour en est sortie', () => {
    const suivi = avec(lot(GOULASH!, 3))
    const propose = proposer({ ...suivi, reserve: [lot(GOULASH!, 2)] })
    const menus = [validerMenu(propose, profil)]
    const voir = (n: number) => inventaire(menus, suivi, jour(n)).map((l) => [l.portions, l.prevues.length])
    expect(voir(0)).toEqual([[3, 2]])
    expect(voir(6)).toEqual([[2, 1]])
    expect(voir(7)).toEqual([[1, 0]])
  })

  it('signale les lots trop vieux et dit quand les autres seront proposés', () => {
    const lots = inventaire([], avec(lot(CHILI!, 1, SAM), lot(GOULASH!, 1, jour(-91))), SAM)
    expect(lots.map((l) => [l.recette.id, l.tropVieux, l.proposeDes])).toEqual([
      [GOULASH, true, undefined],
      [CHILI, false, jour(14)],
    ])
  })

  it('ajoute un lot à la main, et cumule deux congélations du même Batch le même jour', () => {
    const ajoute = lotAjoute({ recette: GOULASH!, legumes: [], congeleLe: SAM, portions: 2 }, new Date(0))
    expect(ajoute).toMatchObject({ id: 'ajout 1970-01-01T00:00:00.000Z', cuisineLe: SAM, portions: 2, correction: 0 })

    const batch = { ...proposer(RIEN).batchs[0]!, cuisineLe: SAM }
    const { lot: un, cuisson } = congeler({ dateCourses: SAM, batch, portions: 1 }, RIEN, SAM)
    expect(cuisson).toBeUndefined()
    expect(congeler({ dateCourses: SAM, batch, portions: 1 }, avec(un), SAM).lot).toEqual({ ...un, portions: 2 })
  })
})

describe('Batch plus gros', () => {
  const ctx = contexte(RIEN)
  const { menu, index: i } = proposerAAgrandir(ctx)

  it('en suggère un seul, dont la Recette se congèle et peut faire 2 portions de plus', () => {
    const choisi = recette(menu.batchs[i]!.recette)
    expect(choisi.congelable).toBe(true)
    expect(menu.batchs[i]!.portions + 2).toBeLessThanOrEqual(choisi.batchMax)
    const gros = changerTailleBatch(menu, i, true)
    expect(gros.batchs[i]!.portions).toBe(menu.batchs[i]!.portions + 2)
    expect(gros.batchs[i]!.repas).toEqual(menu.batchs[i]!.repas)
    expect(batchAAgrandir(gros, ctx)).toBeUndefined()
    expect(changerTailleBatch(gros, i, false)).toEqual(menu)
  })

  it('ne suggère rien si la Réserve compte déjà 4 portions, ou sans congélateur', () => {
    const suggere = (suivi: Suivi, options?: Options) => batchAAgrandir(menu, contexte(suivi, options)) !== undefined
    expect(suggere(avec(lot(GOULASH!, 3)))).toBe(true)
    expect(suggere(avec(lot(GOULASH!, 4)))).toBe(false)
    expect(suggere(avec(lot(GOULASH!, 4, jour(-91))))).toBe(true)
    expect(suggere(RIEN, { profil: { congelateur: false } })).toBe(false)
  })

  it('garde le Batch agrandi quand la proposition est refaite', () => {
    const gros = changerTailleBatch(menu, i, true)
    const refait = proposerMenu(ctx, { hasard: alea(1), precedente: gros })
    const { recette: id } = gros.batchs[i]!
    expect(refait.batchs.filter(estAgrandi).map((b) => b.recette)).toEqual([id])
    expect(repasCouverts(refait).every((r, j) => memeRepas(r, repasCouverts(menu)[j]!))).toBe(true)
  })
})
