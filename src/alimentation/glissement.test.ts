import { describe, expect, it } from 'vitest'
import { ajouterJours, joursEntre } from '../dates'
import { profilExemple } from '../test/profil-exemple'
import { RECETTES } from './base-recettes'
import {
  declarerHorsPlan,
  portionDuRepas,
  repasDeReference,
  suivreMenus,
  surplusDuBatch,
  type RepasMange,
  type Suivi,
} from './glissement'
import {
  contexteMenu,
  gardeFrigoJours,
  proposerMenu,
  repasDeLaSemaine,
  type BatchDuMenu,
  type MenuSemaine,
  type RepasPrincipal,
} from './menu'
import { aProduitFrais, valeursParPortion } from './recettes'

/*
 * La semaine type, du samedi 26 décembre (courses) au samedi 2 janvier :
 *   Batch A  sam. soir → lun. midi  (4 portions), cuisiné samedi
 *   Batch B  lun. soir → mer. midi  (4 portions), cuisiné lundi
 *   Batch C  mer. soir → sam. midi  (6 portions), cuisiné mercredi
 */
const SAM = '2026-12-26'
const [DIM, LUN, MAR, MER, JEU, VEN, SAM2] = [1, 2, 3, 4, 5, 6, 7].map((n) => ajouterJours(SAM, n)) as [
  string, string, string, string, string, string, string,
]
const midi = (date: string): RepasPrincipal => ({ date, moment: 'dejeuner' })
const soir = (date: string): RepasPrincipal => ({ date, moment: 'diner' })

/** Des Recettes sans viande ni poisson cru, qui tiennent 3 jours. */
const SANS_CRU = RECETTES.filter(
  (r) => r.congelable && gardeFrigoJours(r) === 3 && !aProduitFrais(r),
)
const [A, B, C] = SANS_CRU.map((r) => r.id) as [string, string, string]
const recette = (id: string) => RECETTES.find((r) => r.id === id)!

const batch = (id: string, dateLimiteCuisson: string, repas: RepasPrincipal[], portions = repas.length): BatchDuMenu => ({
  recette: id,
  legumes: recette(id).legumesVariables.map((e) => e.options[0]!),
  portions,
  repas,
  dateLimiteCuisson,
})

const semaine = repasDeLaSemaine(SAM, SAM2)
const menuDe = (batchs: BatchDuMenu[], reste: Partial<MenuSemaine> = {}): MenuSemaine => ({
  dateCourses: SAM,
  jusquau: SAM2,
  batchs,
  repasNonCouverts: semaine.filter((r) => !batchs.some((b) => b.repas.some((x) => x.date === r.date && x.moment === r.moment))),
  reserve: [],
  refusees: [],
  empreinte: '',
  valideLe: `${SAM}T09:00:00.000Z`,
  ...reste,
})
const MENU = menuDe([
  batch(A, SAM, semaine.slice(0, 4)),
  batch(B, LUN, semaine.slice(4, 8)),
  batch(C, MER, semaine.slice(8)),
])

const RIEN: Suivi = { repasHorsPlan: [], manges: [], cuissons: [], reserve: [] }
const horsPlan = (...repasHorsPlan: RepasPrincipal[]): Suivi => ({ ...RIEN, repasHorsPlan })
const mange = ({ date, moment }: RepasPrincipal, id?: string): RepasMange => ({
  date,
  id: moment,
  moment,
  plat: '',
  aliments: [],
  ...(id !== undefined && { recette: id }),
})

const suivre = (suivi: Suivi, menu = MENU) => suivreMenus([menu], suivi)[0]!
/** Les repas de chaque Batch après glissement. */
const repasDe = (suivi: Suivi, menu = MENU) => suivre(suivi, menu).batchs.map((b) => b.repas)
/** Les portions sans repas de chaque Batch. */
const enTrop = (suivi: Suivi, menu = MENU) => suivre(suivi, menu).batchs.map((b) => b.portions - b.repas.length)
const cuissons = (suivi: Suivi, menu = MENU) => suivre(suivi, menu).batchs.map((b) => b.dateLimiteCuisson)

describe('Glissement des portions', () => {
  it('ne change rien sans Repas hors plan', () => {
    expect(suivre(RIEN)).toEqual(MENU)
  })

  it('ignore les Menus qui ne sont pas validés', () => {
    expect(suivreMenus([{ ...MENU, valideLe: undefined }], RIEN)).toEqual([])
  })

  it('décale d’un repas toutes les portions qui suivent, et la cuisson des Batchs avec elles', () => {
    const suivi = horsPlan(soir(DIM))
    expect(repasDe(suivi)).toEqual([
      [soir(SAM), midi(DIM), midi(LUN), soir(LUN)],
      [midi(MAR), soir(MAR), midi(MER), soir(MER)],
      [midi(JEU), soir(JEU), midi(VEN), soir(VEN), midi(SAM2)],
    ])
    // Un déjeuner se cuisine la veille : le 2e Batch reste au lundi, le 3e aussi à mercredi.
    expect(cuissons(suivi)).toEqual([SAM, LUN, MER])
  })

  it('repousse la cuisson quand la première portion passe à un dîner', () => {
    const suivi = horsPlan(soir(LUN), midi(MAR))
    expect(repasDe(suivi)[1]).toEqual([soir(MAR), midi(MER), soir(MER), midi(JEU)])
    expect(cuissons(suivi)).toEqual([SAM, MAR, JEU])
  })

  it('donne le retard au premier repas laissé sans Batch, et ne va pas plus loin', () => {
    // Mercredi midi n'est couvert par rien.
    const menu = menuDe([batch(A, SAM, semaine.slice(0, 4)), batch(B, LUN, semaine.slice(4, 7)), batch(C, MER, semaine.slice(8))])
    expect(menu.repasNonCouverts).toEqual([midi(MER)])
    const suivi = horsPlan(midi(MAR))
    expect(repasDe(suivi, menu)).toEqual([semaine.slice(0, 4), [soir(LUN), soir(MAR), midi(MER)], semaine.slice(8)])
    expect(enTrop(suivi, menu)).toEqual([0, 0, 0])
    expect(suivre(suivi, menu).repasNonCouverts).toEqual([])
    // Sans déclaration, personne n'avance pour combler le trou.
    expect(repasDe(RIEN, menu)).toEqual(menu.batchs.map((b) => b.repas))
  })

  it('remet tout en place quand la déclaration est annulée', () => {
    const { suivi } = declarerHorsPlan([MENU], RIEN, soir(JEU), true, SAM)
    expect(repasDe(suivi)).not.toEqual(repasDe(RIEN))
    expect(suivre(declarerHorsPlan([MENU], suivi, soir(JEU), false, SAM).suivi)).toEqual(MENU)
  })
})

describe('Portions qui ne tiendraient pas 3 jours', () => {
  it('sortent de la file, et les Batchs suivants reprennent leur place', () => {
    // La dernière portion du 1er Batch, cuisiné samedi, passerait à mercredi : trop tard.
    const suivi = { ...horsPlan(midi(LUN), soir(LUN), midi(MAR), soir(MAR)), cuissons: [{ dateCourses: SAM, recette: A, jour: SAM }] }
    expect(repasDe(suivi)[0]).toEqual([soir(SAM), midi(DIM), soir(DIM)])
    expect(enTrop(suivi)[0]).toBe(1)
    expect(repasDe(suivi)[1]![0]).toEqual(midi(MER))
  })

  it('peuvent se manger le 3e jour, pas le 4e', () => {
    const jusquA = (dernier: string) => {
      const sansBatch = menuDe([batch(A, SAM, semaine.slice(0, 4))])
      const absents = semaine.slice(3).filter((r) => r.date < dernier)
      return enTrop(horsPlan(...absents), sansBatch)
    }
    expect(jusquA(MAR)).toEqual([0])
    expect(jusquA(MER)).toEqual([1])
  })

  it('comptent depuis le jour de cuisson déclaré', () => {
    // Cuisiné dimanche au lieu de lundi, le 2e Batch ne tient plus jusqu'à jeudi.
    const suivi: Suivi = { ...horsPlan(soir(LUN), midi(MAR)), cuissons: [{ dateCourses: SAM, recette: B, jour: DIM }] }
    expect(repasDe(suivi)[1]).toEqual([soir(MAR), midi(MER), soir(MER)])
    expect(enTrop(suivi)[1]).toBe(1)
  })

  it('ne font pas attendre la viande crue au frigo plus que sa conservation', () => {
    const poulet = 'poulet-riz-legume' // 2 jours cru
    const repas = semaine.slice(3, 7) // de lundi midi à mardi soir, cuisiné dimanche
    const menu = menuDe([batch(poulet, DIM, repas)])
    const suivi = horsPlan(midi(LUN), soir(LUN), midi(MAR))
    // Première portion mardi soir, mais à cuisiner lundi au plus tard.
    expect(cuissons(suivi, menu)).toEqual([LUN])
    // Prévu mercredi dans le Menu, il a été congelé en rentrant : la cuisson peut glisser.
    const tardif = menuDe([batch(poulet, MER, semaine.slice(8, 12))])
    expect(cuissons(horsPlan(soir(MER), midi(JEU)), tardif)).toEqual([JEU])
  })
})

describe('Fin de semaine', () => {
  it('une portion sans repas libre avant la fin du Menu est à congeler', () => {
    const suivi = horsPlan(soir(JEU))
    expect(repasDe(suivi)[2]).toEqual([soir(MER), midi(JEU), midi(VEN), soir(VEN), midi(SAM2)])
    expect(enTrop(suivi)).toEqual([0, 0, 1])
  })

  it('le dernier déjeuner hors plan laisse sa portion, sans déborder sur le dîner des courses', () => {
    const suivi = horsPlan(midi(SAM2))
    expect(enTrop(suivi)).toEqual([0, 0, 1])
    expect(repasDe(suivi).flat().some((r) => r.date === SAM2)).toBe(false)
  })

  it('ne touche pas au Menu suivant, même validé', () => {
    const suivant: MenuSemaine = {
      ...menuDe([batch(SANS_CRU[3]!.id, SAM2, [soir(SAM2), midi(ajouterJours(SAM2, 1)), soir(ajouterJours(SAM2, 1))])]),
      dateCourses: SAM2,
      jusquau: ajouterJours(SAM2, 7),
      repasNonCouverts: [],
    }
    const [premier, second] = suivreMenus([suivant, MENU], horsPlan(soir(VEN)))
    expect(premier!.batchs[2]!.portions - premier!.batchs[2]!.repas.length).toBe(1)
    expect(second).toEqual(suivant)
  })

  it('plusieurs Repas hors plan laissent autant de portions, dans les Batchs qui ne tiennent plus', () => {
    const suivi = horsPlan(soir(MER), midi(JEU), soir(JEU), midi(VEN), soir(VEN), midi(SAM2))
    expect(repasDe(suivi)[2]).toEqual([])
    expect(enTrop(suivi)).toEqual([0, 0, 6])
    // Sans repas à couvrir, la Date limite de cuisson reste celle du Menu.
    expect(cuissons(suivi)[2]).toBe(MER)
  })

  it('dit quoi faire des portions en trop, et jusqu’à quand', () => {
    const dernier = suivre(horsPlan(soir(JEU))).batchs[2]!
    expect(surplusDuBatch(dernier, true)).toEqual({ portions: 1, aCongeler: true, jusquau: SAM2 })
    expect(surplusDuBatch(dernier, false)).toEqual({ portions: 1, aCongeler: false, jusquau: SAM2 })
    expect(surplusDuBatch(MENU.batchs[0]!, true)).toBeUndefined()
  })
})

describe('Déclaration après coup', () => {
  it('suppose cuisinés à leur Date limite les Batchs dont elle est passée', () => {
    // Mercredi, on déclare le dîner de lundi : le 2e Batch avait été cuisiné lundi.
    const { suivi, cuissons: notees } = declarerHorsPlan([MENU], RIEN, soir(LUN), true, MER)
    expect(notees).toEqual([
      { dateCourses: SAM, recette: A, jour: SAM },
      { dateCourses: SAM, recette: B, jour: LUN },
    ])
    expect(suivre(suivi).batchs[1]).toMatchObject({ cuisineLe: LUN, dateLimiteCuisson: LUN })
    // Déclarer encore ne note rien de plus.
    expect(declarerHorsPlan([MENU], suivi, midi(MAR), true, MER).cuissons).toEqual([])
  })

  it('garde aux repas déjà mangés la portion qui a été mangée', () => {
    // Lundi midi, la dernière portion du 1er Batch n'a pas été mangée ; le dîner, coché, était bien du 2e.
    const suivi: Suivi = { ...horsPlan(midi(LUN)), manges: [mange(soir(LUN), B)] }
    const [a, b] = repasDe(suivi)
    expect(b![0]).toEqual(soir(LUN))
    expect(a!.at(-1)).toEqual(midi(MAR))
    expect(portionDuRepas(suivreMenus([MENU], suivi), soir(LUN))).toMatchObject({ precision: 'portion 1 sur 4', recette: { id: B } })
  })

  it('un repas déclaré hors plan n’est plus mangé', () => {
    const suivi: Suivi = { ...RIEN, manges: [mange(soir(DIM), A), mange(midi(DIM), A)] }
    expect(declarerHorsPlan([MENU], suivi, soir(DIM), true, DIM).suivi.manges).toEqual([mange(midi(DIM), A)])
  })
})

describe('Repère pour les Formules', () => {
  const kcalDe = (b: BatchDuMenu) => valeursParPortion(recette(b.recette), b.legumes).kcal

  it('compte un Repas hors plan comme la portion qu’il remplace', () => {
    expect(repasDeReference([MENU], horsPlan(soir(MAR)), MAR)).toEqual(repasDeReference([MENU], RIEN, MAR))
  })

  it('compte un repas sans Batch comme une portion moyenne du Menu', () => {
    const menu = menuDe(MENU.batchs.slice(0, 2))
    const { diner } = repasDeReference([menu], RIEN, JEU)
    expect(diner.portion).toBe(false)
    expect(diner.valeurs.kcal).toBeCloseTo((kcalDe(menu.batchs[0]!) + kcalDe(menu.batchs[1]!)) / 2)
  })

  it('compte une portion moyenne de la base de Recettes sans Menu validé', () => {
    const { dejeuner } = repasDeReference([], RIEN, JEU)
    expect(dejeuner.portion).toBe(false)
    expect(dejeuner.valeurs.kcal).toBeGreaterThan(400)
    expect(dejeuner.valeurs.kcal).toBeLessThan(1000)
  })
})

describe('Sur de vrais Menus', () => {
  const profil = profilExemple()

  it('quels que soient les Repas hors plan, aucune portion n’est perdue, avancée ni gardée trop longtemps', () => {
    let graine = 7
    const hasard = () => (graine = (graine * 16807) % 2147483647) / 2147483647
    for (let i = 0; i < 40; i++) {
      const propose = proposerMenu(contexteMenu({ profil, dateCourses: SAM, repasHorsPlan: [], menus: [] }), { hasard })
      const menu = { ...propose, valideLe: `${SAM}T09:00:00.000Z` }
      const absents = semaine.filter(() => hasard() < 0.25)
      const suivi = suivreMenus([menu], horsPlan(...absents))[0]!
      const servis = suivi.batchs.flatMap((b) => b.repas)
      expect(new Set(servis.map((r) => `${r.date} ${r.moment}`)).size).toBe(servis.length)
      expect(servis.some((r) => absents.some((a) => a.date === r.date && a.moment === r.moment))).toBe(false)
      suivi.batchs.forEach((b, j) => {
        const prevu = menu.batchs[j]!
        expect(b.portions).toBe(prevu.portions)
        expect(b.repas.length).toBeLessThanOrEqual(prevu.repas.length)
        expect(b.dateLimiteCuisson >= prevu.dateLimiteCuisson).toBe(true)
        b.repas.forEach((r, k) => {
          expect(joursEntre(b.dateLimiteCuisson, r.date)).toBeLessThanOrEqual(gardeFrigoJours(recette(b.recette)))
          expect(r.date >= prevu.repas[k]!.date).toBe(true)
        })
      })
    }
  })
})
