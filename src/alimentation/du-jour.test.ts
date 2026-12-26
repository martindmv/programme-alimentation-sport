import { describe, expect, it } from 'vitest'
import { ajouterJours } from '../dates'
import type { SportDeclare } from '../entrainement/jours-suggeres'
import { profilExemple } from '../test/profil-exemple'
import { RECETTES } from './base-recettes'
import { aSortirDuCongelateur, batchsACuisiner, journeeDuJour, portionsEnTrop, versRepasMange } from './du-jour'
import { suivreMenus, type Suivi } from './glissement'
import { kcalRepas, prochainRepas, type Journee } from './journee'
import { gardeFrigoJours, repasDeLaSemaine, type BatchDuMenu, type MenuSemaine, type RepasPrincipal } from './menu'
import { aProduitFrais } from './recettes'

const SAM = '2026-12-26'
const jour = (n: number) => ajouterJours(SAM, n)
const [DIM, LUN, MAR, MER] = [jour(1), jour(2), jour(3), jour(4)]
const semaine = repasDeLaSemaine(SAM, jour(7))
const midi = (date: string): RepasPrincipal => ({ date, moment: 'dejeuner' })
const soir = (date: string): RepasPrincipal => ({ date, moment: 'diner' })

const conserve = RECETTES.find((r) => r.congelable && gardeFrigoJours(r) === 3 && !aProduitFrais(r))!
const poulet = RECETTES.find((r) => r.id === 'poulet-riz-legume')!

const batch = (recette: typeof poulet, dateLimiteCuisson: string, repas: RepasPrincipal[]): BatchDuMenu => ({
  recette: recette.id,
  legumes: recette.legumesVariables.map((e) => e.options[0]!),
  portions: repas.length,
  repas,
  dateLimiteCuisson,
})
/** Sam. soir → lun. midi, lun. soir → mer. midi ; puis du poulet, congelé en rentrant, à partir de mercredi soir. */
const batchs = [
  batch(conserve, SAM, semaine.slice(0, 4)),
  batch(RECETTES.find((r) => r !== conserve && r.congelable && gardeFrigoJours(r) === 3 && !aProduitFrais(r))!, LUN, semaine.slice(4, 8)),
  batch(poulet, MER, semaine.slice(8, 12)),
]
const MENU: MenuSemaine = {
  dateCourses: SAM,
  jusquau: jour(7),
  batchs,
  repasNonCouverts: semaine.slice(12),
  refusees: [],
  empreinte: '',
  valideLe: `${SAM}T09:00:00.000Z`,
}

const profil = profilExemple()
const RIEN: Suivi = { repasHorsPlan: [], manges: [], cuissons: [], reserve: [] }
const journee = (date: string, suivi: Suivi = RIEN, menus = [MENU], sports: SportDeclare[] = []) =>
  journeeDuJour({ profil, menus, suivi, sports, jour: date })
const repas = (j: Journee, id: string) => j.repas.find((r) => r.id === id)!
const formules = (j: Journee) => j.repas.filter((r) => r.moment !== 'dejeuner' && r.moment !== 'diner')

describe('Repas du jour', () => {
  it('réunit les portions du Menu et les Formules', () => {
    const j = journee(DIM)
    expect(j.repas.slice(0, 4).map((r) => r.moment)).toEqual(['petit-dej', 'dejeuner', 'gouter', 'diner'])
    expect(repas(j, 'dejeuner')).toMatchObject({ plat: conserve.nom, precision: 'portion 2 sur 4', recette: conserve.id })
    expect(repas(j, 'diner').precision).toBe('portion 3 sur 4')
  })

  it('un Repas hors plan n’est ni compensé ni estimé', () => {
    const avant = journee(DIM)
    const apres = journee(DIM, { ...RIEN, repasHorsPlan: [soir(DIM)] })
    expect(repas(apres, 'diner')).toMatchObject({ sansPortion: 'hors-plan', aliments: [], mange: false })
    expect(formules(apres)).toEqual(formules(avant))
    // Les calories visées perdent seulement la portion remplacée, sans rien demander de plus aux autres repas.
    const perdues = avant.cibleKcal! - apres.cibleKcal!
    expect(Math.abs(perdues - kcalRepas(repas(avant, 'diner')))).toBeLessThan(5)
  })

  it('suit l’ajustement des Bilans', () => {
    const revise = { ...profil, ajustementKcal: 150 }
    const apres = journeeDuJour({ profil: revise, menus: [MENU], suivi: RIEN, sports: [], jour: DIM })
    expect(apres.cibleKcal! - journee(DIM).cibleKcal!).toBe(150)
  })

  it('ne propose pas de cocher un repas sans portion', () => {
    const suivi = { ...RIEN, repasHorsPlan: [midi(DIM)] }
    const petitDej = versRepasMange(journee(DIM, suivi).repas[0]!, DIM)
    expect(prochainRepas(journee(DIM, { ...suivi, manges: [petitDej] }))?.id).toBe('gouter')
  })

  it('garde un repas mangé tel qu’il a été mangé', () => {
    const petitDej = versRepasMange(journee(DIM).repas[0]!, DIM)
    const j = journee(DIM, { ...RIEN, manges: [petitDej] }, [MENU], [{ jour: DIM, sport: 'foot' }])
    expect(j.repas[0]).toEqual({ ...journee(DIM).repas[0], mange: true })
    expect(j.repas.at(-1)!.precision).toContain('jour de foot')
  })

  it('ne compte pas deux fois la même portion quand un repas passé devient hors plan', () => {
    const dejeuner = versRepasMange(repas(journee(MAR), 'dejeuner'), MAR)
    expect(dejeuner.precision).toBe('portion 2 sur 4')
    const j = journee(MAR, { ...RIEN, repasHorsPlan: [midi(LUN)], manges: [dejeuner] })
    expect(repas(j, 'dejeuner')).toMatchObject({ mange: true, precision: 'portion 1 sur 4' })
    expect(repas(j, 'diner').precision).toBe('portion 2 sur 4')
  })

  it('garde une collation mangée que le jour ne prévoit plus', () => {
    const sport = [{ jour: DIM, sport: 'foot' }]
    const collation = versRepasMange(journee(DIM, RIEN, [MENU], sport).repas.at(-1)!, DIM)
    const j = journee(DIM, { ...RIEN, manges: [collation] })
    expect(j.repas.filter((r) => r.mange).map((r) => r.plat)).toEqual([collation.plat])
    expect(new Set(j.repas.map((r) => r.id)).size).toBe(j.repas.length)
  })

  it('sans Menu validé, montre les Formules et le dit pour les Repas principaux', () => {
    const j = journee(DIM, RIEN, [])
    expect(repas(j, 'dejeuner').sansPortion).toBe('sans-menu')
    expect(repas(j, 'diner').sansPortion).toBe('sans-menu')
    expect(formules(j).length).toBeGreaterThanOrEqual(2)
    expect(j.cibleKcal).toBeGreaterThan(0)
  })

  it('le jour des courses suivant, le déjeuner est du Menu qui finit et le dîner d’aucun', () => {
    const j = journee(jour(7))
    expect(repas(j, 'dejeuner').sansPortion).toBe('sans-batch')
    expect(repas(j, 'diner').sansPortion).toBe('sans-menu')
  })
})

describe('En cuisine', () => {
  const suivis = (suivi: Suivi = RIEN) => suivreMenus([MENU], suivi)
  const aCuisiner = (date: string, suivi?: Suivi, sports: SportDeclare[] = []) =>
    batchsACuisiner(suivis(suivi), sports, date).map((c) => [c.recette.id, c.fait])
  const cuisson = (i: number, date: string) => ({ dateCourses: SAM, recette: batchs[i]!.recette, jour: date })

  it('annonce un Batch la veille et le jour de sa Date limite de cuisson', () => {
    expect(aCuisiner(jour(-1))).toEqual([])
    expect(aCuisiner(SAM)).toEqual([[batchs[0]!.recette, false]])
    expect(aCuisiner(DIM)).toEqual([[batchs[1]!.recette, false]])
    expect(aCuisiner(LUN)).toEqual([[batchs[1]!.recette, false]])
    expect(aCuisiner(MAR)).toEqual([[poulet.id, false]])
  })

  it('ne l’annonce plus une fois cuisiné, sauf ce jour-là pour pouvoir l’annuler', () => {
    const suivi = { ...RIEN, cuissons: [cuisson(1, DIM)] }
    expect(aCuisiner(DIM, suivi)).toEqual([[batchs[1]!.recette, true]])
    expect(aCuisiner(LUN, suivi)).toEqual([])
  })

  it('fait sortir la viande du congélateur la veille de la cuisson, glissement compris', () => {
    const sortir = (date: string, suivi?: Suivi, sports: SportDeclare[] = [], congelateur = true) =>
      aSortirDuCongelateur([MENU], suivis(suivi), sports, date, congelateur).flatMap((d) => d.ingredients)
    const viande = [{ ingredient: 'filet-poulet', g: 180 * 4 }]
    expect(sortir(MAR)).toEqual(viande)
    expect(sortir(LUN)).toEqual([])
    expect(sortir(MER)).toEqual([])
    expect(sortir(MAR, undefined, [], false)).toEqual([])
    expect(sortir(MAR, { ...RIEN, cuissons: [cuisson(2, MAR)] })).toEqual([])
    // La première portion passe de mercredi soir à jeudi soir : la cuisson aussi.
    const glisse = { ...RIEN, repasHorsPlan: [soir(MER), midi(jour(5))] }
    expect(sortir(MAR, glisse)).toEqual([])
    expect(sortir(MER, glisse)).toEqual(viande)
  })

  it('ne fait rien sortir pour un Batch cuisiné tant que la viande est fraîche', () => {
    const menu = { ...MENU, batchs: [batch(poulet, LUN, semaine.slice(4, 8))] }
    expect(aSortirDuCongelateur([menu], suivreMenus([menu], RIEN), [], DIM, true)).toEqual([])
  })

  it('signale les portions en trop une fois le Batch cuisiné, tant qu’elles se gardent', () => {
    const suivi = { ...RIEN, repasHorsPlan: [midi(LUN), soir(LUN), midi(MAR), soir(MAR)], cuissons: [cuisson(0, SAM)] }
    const enTrop = (date: string) => portionsEnTrop(suivis(suivi), date, true).map((p) => [p.recette.id, p.portions, p.jusquau])
    expect(enTrop(SAM)).toEqual([[conserve.id, 1, MAR]])
    expect(enTrop(MAR)).toEqual([[conserve.id, 1, MAR]])
    expect(enTrop(MER)).toEqual([])
    expect(portionsEnTrop(suivis(), LUN, true)).toEqual([])
  })
})
