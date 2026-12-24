import { describe, expect, it } from 'vitest'
import { ajouterJours, joursEntre, moisDuJour } from '../dates'
import type { Profil } from '../profil/profil'
import { profilExemple } from '../test/profil-exemple'
import { RECETTES } from './base-recettes'
import { INGREDIENTS } from './catalogue-ingredients'
import { estDeSaison } from './ingredients'
import {
  changerLegume,
  contexteMenu,
  coursesSuivantes,
  datesDeCourses,
  estAJour,
  memeRepas,
  menuEnCours,
  proposerMenu,
  remplacerBatch,
  repasDeLaSemaine,
  type BatchDuMenu,
  type ContexteMenu,
  type MenuSemaine,
  type RepasPrincipal,
} from './menu'
import { BATCH_MIN, aProduitFrais, estRecetteDeSaison, type Recette } from './recettes'

const SAMEDI = '2026-12-26'

/** Un hasard reproductible (mulberry32). */
function alea(graine: number): () => number {
  let a = graine
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

interface Options {
  profil?: Partial<Profil>
  dateCourses?: string
  repasHorsPlan?: RepasPrincipal[]
  menus?: MenuSemaine[]
  recettes?: readonly Recette[]
}

function contexte({ profil, dateCourses = SAMEDI, repasHorsPlan = [], menus = [], recettes }: Options = {}): ContexteMenu {
  return contexteMenu({ profil: { ...profilExemple(), ...profil }, dateCourses, repasHorsPlan, menus, recettes })
}

const valider = (menu: MenuSemaine): MenuSemaine => ({ ...menu, valideLe: `${menu.dateCourses}T10:00:00.000Z` })
const recetteDe = (b: BatchDuMenu) => RECETTES.find((r) => r.id === b.recette)!
const estPoisson = (b: BatchDuMenu) => recetteDe(b).etiquettes.includes('poisson')
const ingredientsDe = (b: BatchDuMenu) => [...recetteDe(b).ingredients.map((q) => q.ingredient), ...b.legumes]

/** Les dates de cuisson des Batchs qui contiennent l'un de ces ingrédients. */
const datesAvec = (menus: MenuSemaine[], ids: string[]) =>
  menus
    .flatMap((m) => m.batchs)
    .filter((b) => ingredientsDe(b).some((id) => ids.includes(id)))
    .map((b) => b.dateLimiteCuisson)

const estRemplacee = (semaine: number) => semaine % 3 === 2
const sansRemplacement = (menus: MenuSemaine[]) => menus.filter((_, s) => !estRemplacee(s))

/** `n` semaines validées à la suite ; une sur trois l'est après le remplacement de chaque Batch. */
function enchainer(n: number, graine: number, options: Options = {}): MenuSemaine[] {
  const hasard = alea(graine)
  const menus: MenuSemaine[] = []
  for (let s = 0; s < n; s++) {
    const ctx = contexte({ ...options, dateCourses: ajouterJours(options.dateCourses ?? SAMEDI, 7 * s), menus })
    let menu = proposerMenu(ctx, { hasard })
    if (estRemplacee(s)) for (let i = 0; i < menu.batchs.length; i++) menu = remplacerBatch(menu, i, ctx, hasard) ?? menu
    menus.push(valider(menu))
  }
  return menus
}

/** Deux semestres de Menus validés, l'un d'hiver, l'autre d'été : une année en tout. */
const SEMESTRES = [enchainer(26, 1), enchainer(26, 2, { dateCourses: '2027-06-26' })]
const TOUS = SEMESTRES.flat()

describe('Semaine à couvrir', () => {
  it('va du dîner du jour des courses au déjeuner du suivant : 14 Repas principaux', () => {
    const repas = repasDeLaSemaine(SAMEDI, coursesSuivantes(SAMEDI, 'samedi'))
    expect(repas).toHaveLength(14)
    expect(repas[0]).toEqual({ date: '2026-12-26', moment: 'diner' })
    expect(repas.at(-1)).toEqual({ date: '2027-01-02', moment: 'dejeuner' })
  })

  it('retire les Repas hors plan déclarés et les repas couverts par un autre Menu validé', () => {
    const horsPlan: RepasPrincipal = { date: '2026-12-31', moment: 'diner' }
    expect(contexte({ repasHorsPlan: [horsPlan] }).repas).toHaveLength(13)

    // Le jour des courses passe du samedi au mercredi : les deux semaines se chevauchent.
    const menu = valider(proposerMenu(contexte(), { hasard: alea(1) }))
    const mercredi = contexte({ profil: { jourDesCourses: 'mercredi' }, dateCourses: '2026-12-30', menus: [menu] })
    expect(mercredi.repas[0]).toEqual({ date: '2027-01-02', moment: 'diner' })
  })

  it('propose aujourd’hui et le prochain jour des courses, sauf si la semaine est déjà couverte', () => {
    expect(datesDeCourses('2026-12-24', 'samedi', [])).toEqual(['2026-12-24', SAMEDI])
    expect(datesDeCourses(SAMEDI, 'samedi', [])).toEqual([SAMEDI, '2027-01-02'])
    // La veille des courses, il ne reste que 2 repas : pas de quoi faire un Batch.
    expect(datesDeCourses('2026-12-25', 'samedi', [])).toEqual([SAMEDI])

    const menu = valider(proposerMenu(contexte(), { hasard: alea(1) }))
    expect(menuEnCours('2026-12-28', [menu])).toBe(menu)
    expect(datesDeCourses('2026-12-28', 'samedi', [menu])).toEqual(['2027-01-02'])
    // Le jour des courses suivant, le Menu est à refaire.
    expect(menuEnCours('2027-01-02', [menu])).toBeUndefined()
  })
})

describe('Menu proposé : une année de semaines validées', () => {
  it('couvre chaque Repas principal une seule fois, d’affilée', () => {
    for (const menu of TOUS) {
      expect(menu.repasNonCouverts).toEqual([])
      expect(menu.batchs.flatMap((b) => b.repas)).toEqual(repasDeLaSemaine(menu.dateCourses, menu.jusquau))
    }
  })

  it('fait des Batchs de 4 portions ou plus, sans dépasser la taille max de la Recette', () => {
    for (const batch of TOUS.flatMap((m) => m.batchs)) {
      expect(batch.portions).toBeGreaterThanOrEqual(4)
      expect(batch.portions).toBe(batch.repas.length)
      expect(batch.portions).toBeLessThanOrEqual(recetteDe(batch).batchMax)
    }
  })

  it('ne laisse aucune portion plus de 3 jours au frigo, ni plus que ce que la Recette supporte', () => {
    for (const batch of TOUS.flatMap((m) => m.batchs)) {
      const garde = joursEntre(batch.dateLimiteCuisson, batch.repas.at(-1)!.date)
      expect(garde, batch.recette).toBeLessThanOrEqual(3)
      expect(garde, batch.recette).toBeLessThanOrEqual(recetteDe(batch).conservationFrigoJours)
    }
  })

  it('fait cuisiner le premier Batch le jour des courses, et les autres avant leur premier repas', () => {
    for (const menu of TOUS) {
      expect(menu.batchs[0]!.dateLimiteCuisson).toBe(menu.dateCourses)
      for (const { dateLimiteCuisson, repas } of menu.batchs) {
        const premier = repas[0]!
        expect(dateLimiteCuisson).toBe(premier.moment === 'dejeuner' ? ajouterJours(premier.date, -1) : premier.date)
      }
    }
  })

  it('ne répète aucune Recette sur 2 semaines glissantes', () => {
    for (const semestre of SEMESTRES) {
      const batchs = semestre.flatMap((m) => m.batchs)
      batchs.forEach((b, i) => {
        for (const suivant of batchs.slice(i + 1)) {
          if (suivant.recette !== b.recette) continue
          expect(joursEntre(b.dateLimiteCuisson, suivant.dateLimiteCuisson), b.recette).toBeGreaterThanOrEqual(14)
        }
      })
    }
  })

  it('propose un Batch de poisson par semaine, et jamais deux même après des remplacements', () => {
    for (const menu of SEMESTRES.flatMap(sansRemplacement)) expect(menu.batchs.filter(estPoisson)).toHaveLength(1)
    for (const menu of TOUS) expect(menu.batchs.filter(estPoisson).length).toBeLessThanOrEqual(1)
  })

  it('respecte la Limite de fréquence du Profil : 1 Batch de bœuf toutes les 2 semaines', () => {
    for (const semestre of SEMESTRES) {
      const dates = datesAvec(semestre, ['boeuf-hache', 'boeuf-a-braiser'])
      expect(dates.length).toBeGreaterThan(1)
      dates.slice(1).forEach((date, i) => expect(joursEntre(dates[i]!, date)).toBeGreaterThanOrEqual(14))
    }
  })

  it('place les Batchs avec du frais en premier, et une longue conservation en fin de semaine', () => {
    for (const menu of TOUS) {
      const frais = menu.batchs.map((b) => aProduitFrais(recetteDe(b)))
      expect(frais).toEqual([...frais].sort((a, b) => Number(b) - Number(a)))
      expect(frais.at(-1)).toBe(false)
    }
  })

  it('propose des Menus variés d’une semaine à l’autre', () => {
    expect(new Set(TOUS.flatMap((m) => m.batchs.map((b) => b.recette))).size).toBeGreaterThan(30)
  })
})

describe('Menu proposé : préférences du Profil', () => {
  it('écarte les Exclusions, par ingrédient ou par étiquette', () => {
    const profil = {
      exclusions: [
        { type: 'ingredient', valeur: 'porc' },
        { type: 'ingredient', valeur: 'courgettes' },
        { type: 'etiquette', valeur: 'mijoté' },
      ] as const,
    }
    for (const menu of enchainer(12, 3, { profil: { exclusions: [...profil.exclusions] } })) {
      for (const batch of menu.batchs) {
        const ids = ingredientsDe(batch)
        for (const exclu of ['courgette', 'jambon-blanc', 'lardons', 'filet-mignon-porc', 'echine-porc', 'saute-porc']) {
          expect(ids).not.toContain(exclu)
        }
        expect(recetteDe(batch).etiquettes).not.toContain('mijoté')
      }
    }
  })

  it('respecte une Limite de plusieurs Batchs sur plusieurs semaines glissantes', () => {
    const limitesDeFrequence = [{ ingredient: 'poulet', batchs: 2, semaines: 3 }]
    const dates = datesAvec(enchainer(12, 19, { profil: { limitesDeFrequence } }), ['filet-poulet', 'haut-cuisse-poulet'])
    expect(dates.length).toBeGreaterThan(4)
    dates.slice(2).forEach((date, i) => expect(joursEntre(dates[i]!, date)).toBeGreaterThanOrEqual(21))
  })

  it('respecte le Temps actif max', () => {
    for (const menu of enchainer(8, 4, { profil: { tempsActifMaxMin: 15 } })) {
      for (const batch of menu.batchs) expect(recetteDe(batch).tempsActifMin).toBeLessThanOrEqual(15)
    }
  })

  it('se passe de poisson quand il est exclu', () => {
    const menu = proposerMenu(contexte({ profil: { exclusions: [{ type: 'etiquette', valeur: 'poisson' }] } }), {
      hasard: alea(5),
    })
    expect(menu.repasNonCouverts).toEqual([])
    expect(menu.batchs.some(estPoisson)).toBe(false)
  })

  it('dit quels repas il ne peut pas couvrir plutôt que d’enfreindre une règle', () => {
    const seule = RECETTES.filter((r) => r.id === 'poulet-riz-legume')
    const menu = proposerMenu(contexte({ recettes: seule }), { hasard: alea(6) })
    expect(menu.batchs).toHaveLength(1)
    expect(menu.repasNonCouverts).toHaveLength(10)
  })
})

describe('Menu proposé : saison', () => {
  it('ne prend que des Recettes de saison quand il y en a assez', () => {
    for (const batch of SEMESTRES.flatMap(sansRemplacement).flatMap((m) => m.batchs)) {
      expect(estRecetteDeSaison(recetteDe(batch), moisDuJour(batch.dateLimiteCuisson)), batch.recette).toBe(true)
    }
  })

  it('produit un Menu complet même quand aucune Recette n’est de saison', () => {
    // La courgette n'est pas de saison en décembre.
    const recettes = RECETTES.map((r) => ({ ...r, legumesVariables: [{ options: ['courgette' as const], g: 100 }] }))
    const menu = proposerMenu(contexte({ recettes }), { hasard: alea(7) })
    expect(menu.repasNonCouverts).toEqual([])
    expect(menu.batchs.flatMap((b) => b.repas)).toHaveLength(14)
  })

  it('produit un Menu complet quand trop peu de Recettes sont de saison, en prenant celles qui le sont', () => {
    const recettes = RECETTES.map((r, i) =>
      r.id === 'dahl-lentilles-corail' ? r : { ...r, legumesVariables: [{ options: ['courgette' as const], g: 100 + i }] },
    )
    const menu = proposerMenu(contexte({ recettes }), { hasard: alea(8) })
    expect(menu.repasNonCouverts).toEqual([])
    expect(menu.batchs.map((b) => b.recette)).toContain('dahl-lentilles-corail')
  })

  it('remplit chaque Légume variable avec une de ses options, de saison ou surgelée', () => {
    for (const batch of TOUS.flatMap((m) => m.batchs)) {
      const { legumesVariables } = recetteDe(batch)
      expect(batch.legumes).toHaveLength(legumesVariables.length)
      batch.legumes.forEach((legume, i) => {
        expect(legumesVariables[i]!.options).toContain(legume)
        const mois = moisDuJour(batch.dateLimiteCuisson)
        if (legumesVariables[i]!.options.some((id) => estDeSaison(INGREDIENTS[id], mois))) {
          expect(estDeSaison(INGREDIENTS[legume], mois), `${batch.recette}, ${legume}`).toBe(true)
        }
      })
    }
  })

  it('préfère un légume surgelé en fin de semaine, un frais au début', () => {
    const recette = RECETTES.find((r) => r.id === 'dahl-lentilles-corail')!
    const recettes = ['a', 'b', 'c'].map((id) => ({
      ...recette,
      id,
      legumesVariables: [{ options: ['carotte', 'epinards-surgeles'] as const, g: 100 }],
    }))
    const { batchs } = proposerMenu(contexte({ recettes }), { hasard: alea(9) })
    expect(batchs[0]!.legumes).toEqual(['carotte'])
    expect(batchs.at(-1)!.legumes).toEqual(['epinards-surgeles'])
  })
})

describe('Repas hors plan', () => {
  it('ne couvre pas ces repas, et tient les 3 jours au frigo malgré les trous', () => {
    const semaine = repasDeLaSemaine(SAMEDI, coursesSuivantes(SAMEDI, 'samedi'))
    const hasard = alea(10)
    for (let essai = 0; essai < 40; essai++) {
      const repasHorsPlan = semaine.filter(() => hasard() < essai / 40)
      const menu = proposerMenu(contexte({ repasHorsPlan }), { hasard })
      const couverts = menu.batchs.flatMap((b) => b.repas)
      expect(couverts).toHaveLength(14 - repasHorsPlan.length)
      expect(couverts.some((r) => repasHorsPlan.some((h) => memeRepas(h, r)))).toBe(false)
      for (const batch of menu.batchs) {
        expect(batch.portions).toBeGreaterThanOrEqual(BATCH_MIN)
        const garde = joursEntre(batch.dateLimiteCuisson, batch.repas.at(-1)!.date)
        expect(garde).toBeLessThanOrEqual(Math.min(3, recetteDe(batch).conservationFrigoJours))
        // Les portions de trop ne vont qu'à une Recette qui se congèle.
        if (batch.portions > batch.repas.length) expect(recetteDe(batch).congelable).toBe(true)
      }
    }
  })

  it('ne cuisine pas de portion de trop sans congélateur', () => {
    const semaine = repasDeLaSemaine(SAMEDI, coursesSuivantes(SAMEDI, 'samedi'))
    const ctx = contexte({ profil: { congelateur: false }, repasHorsPlan: semaine.slice(2) })
    const menu = proposerMenu(ctx, { hasard: alea(11) })
    expect(menu.batchs).toEqual([])
    expect(menu.repasNonCouverts).toEqual(semaine.slice(0, 2))
  })

  it('refait la proposition en gardant les Recettes qui conviennent encore', () => {
    const avant = proposerMenu(contexte(), { hasard: alea(12) })
    const ctx = contexte({ repasHorsPlan: [{ date: '2027-01-02', moment: 'dejeuner' }] })
    expect(estAJour(avant, contexte())).toBe(true)
    expect(estAJour(avant, ctx)).toBe(false)
    const apres = proposerMenu(ctx, { hasard: alea(13), precedente: avant })
    expect(apres.batchs.map((b) => b.recette).sort()).toEqual(avant.batchs.map((b) => b.recette).sort())
  })
})

describe('Remplacer un Batch', () => {
  const ctx = contexte()
  const menu = proposerMenu(ctx, { hasard: alea(14) })

  it('propose une autre Recette pour les mêmes repas, sans toucher aux autres Batchs', () => {
    menu.batchs.forEach((batch, i) => {
      const apres = remplacerBatch(menu, i, ctx, alea(15))!
      expect(apres.batchs[i]!.recette).not.toBe(batch.recette)
      expect(apres.batchs[i]!.repas).toEqual(batch.repas)
      expect(apres.batchs.filter((_, j) => j !== i)).toEqual(menu.batchs.filter((_, j) => j !== i))
    })
  })

  it('ne repropose une Recette refusée qu’une fois toutes les autres vues', () => {
    const vues = new Set([menu.batchs[0]!.recette])
    let courant = menu
    for (;;) {
      courant = remplacerBatch(courant, 0, ctx, alea(16))!
      const { recette } = courant.batchs[0]!
      if (vues.has(recette)) break
      vues.add(recette)
    }
    expect(vues.size).toBeGreaterThan(10)
  })

  it('ne propose rien quand aucune autre Recette ne convient', () => {
    const recettes = RECETTES.filter((r) => menu.batchs.some((b) => b.recette === r.id))
    const petit = contexte({ recettes })
    expect(remplacerBatch(proposerMenu(petit, { hasard: alea(17) }), 0, petit)).toBeUndefined()
  })

  it('change le légume choisi pour un Légume variable', () => {
    const avecLegume = contexte({ recettes: RECETTES.filter((r) => r.legumesVariables.length > 0) })
    const avant = proposerMenu(avecLegume, { hasard: alea(18) })
    const { legumes } = avant.batchs[1]!
    const autre = recetteDe(avant.batchs[1]!).legumesVariables[0]!.options.find((id) => id !== legumes[0])!
    const apres = changerLegume(avant, 1, 0, autre)
    expect(apres.batchs[1]!.legumes[0]).toBe(autre)
    expect(apres.batchs[0]).toEqual(avant.batchs[0])
    expect(avant.batchs[1]!.legumes).toEqual(legumes)
  })
})
