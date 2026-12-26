import { describe, expect, it } from 'vitest'
import { profilExemple } from '../test/profil-exemple'
import { RECETTES } from './base-recettes'
import { collationDeSport, cuissonUnJourDeSport, cuissonsDuJour } from './jour-de-sport'
import type { Suivi } from './glissement'
import type { BatchDuMenu, MenuSemaine, RepasPrincipal } from './menu'

const profil = profilExemple()
const recette = RECETTES.find((r) => r.legumesVariables.length === 0 && r.conservationFrigoJours >= 3)!

const midi = (date: string): RepasPrincipal => ({ date, moment: 'dejeuner' })
const soir = (date: string): RepasPrincipal => ({ date, moment: 'diner' })
const batch = (dateLimiteCuisson: string, repas: RepasPrincipal[]): BatchDuMenu => ({
  recette: recette.id,
  legumes: [],
  portions: repas.length,
  repas,
  dateLimiteCuisson,
})

const batchSamedi = batch('2026-12-26', [soir('2026-12-26'), midi('2026-12-27'), soir('2026-12-27'), midi('2026-12-28')])
const batchLundi = batch('2026-12-28', [soir('2026-12-28'), midi('2026-12-29'), soir('2026-12-29'), midi('2026-12-30')])
const menu: MenuSemaine = {
  dateCourses: '2026-12-26',
  jusquau: '2027-01-02',
  batchs: [batchSamedi, batchLundi],
  repasNonCouverts: [],
  refusees: [],
  empreinte: '',
  valideLe: '2026-12-26T09:00:00.000Z',
}
const { valideLe: _, ...proposition } = menu

const foot = (jour: string) => ({ jour, sport: 'foot' })
const tennis = (jour: string) => ({ jour, sport: 'tennis' })

describe('Collation d’un jour de Sport annexe', () => {
  const rien: Suivi = { repasHorsPlan: [], manges: [], cuissons: [], reserve: [] }
  const collation = (
    jour: string,
    sports: { jour: string; sport: string }[],
    menus: MenuSemaine[] = [menu],
    suivi: Suivi = rien,
  ) =>
    collationDeSport({ profil, menus, suivi, sports, jour })

  it('ajoute une collation chiffrée, au nom du sport', () => {
    const c = collation('2026-12-27', [foot('2026-12-27')])
    expect(c).toMatchObject({ moment: 'collation', sportAnnexe: 'foot' })
    expect(c!.valeurs.kcal).toBeGreaterThan(0)
  })

  it('n’en ajoute qu’une pour deux sports le même jour', () => {
    expect(collation('2026-12-27', [foot('2026-12-27'), tennis('2026-12-27')])!.sportAnnexe).toBe('foot et tennis')
  })

  it('ne chiffre rien si un Menu validé ne couvre pas le déjeuner et le dîner', () => {
    expect(collation('2026-12-26', [foot('2026-12-26')])).toBeUndefined() // le dîner seul
    expect(collation('2026-12-27', [foot('2026-12-27')], [])).toBeUndefined()
    expect(collation('2026-12-27', [foot('2026-12-27')], [proposition])).toBeUndefined()
  })

  it('ne change pas quand un repas du jour devient un Repas hors plan', () => {
    const sports = [foot('2026-12-27')]
    const suivi = { ...rien, repasHorsPlan: [soir('2026-12-27')] }
    expect(collation('2026-12-27', sports, [menu], suivi)).toEqual(collation('2026-12-27', sports))
  })

  it('n’ajoute rien un jour sans Sport annexe', () => {
    expect(collation('2026-12-27', [foot('2026-12-28')])).toBeUndefined()
  })
})

describe('Sport annexe un jour de Date limite de cuisson', () => {
  const cuissons = (sports: { jour: string; sport: string }[], aujourdhui = '2026-12-26', menus: MenuSemaine[] = [menu]) =>
    cuissonsDuJour(menus, '2026-12-28', sports, aujourdhui)

  it('prévient, et conseille la veille quand elle convient', () => {
    expect(cuissons([foot('2026-12-28')])).toEqual([{ recette, laVeille: true }])
  })

  it('ne dit rien quand le sport tombe un autre jour, ou que le Menu n’est pas validé', () => {
    expect(cuissons([foot('2026-12-27'), tennis('2026-12-29')])).toEqual([])
    expect(cuissons([foot('2026-12-28')], '2026-12-26', [proposition])).toEqual([])
  })

  it('ne conseille pas la veille si elle est passée ou prise par un autre sport', () => {
    expect(cuissons([foot('2026-12-28')], '2026-12-28')).toEqual([{ recette, laVeille: false }])
    expect(cuissons([foot('2026-12-28'), tennis('2026-12-27')])).toEqual([{ recette, laVeille: false }])
  })

  it('ne conseille pas la veille si les courses ne sont pas faites', () => {
    expect(cuissonUnJourDeSport(batchSamedi, menu, [foot('2026-12-26')], '2026-12-24')).toEqual({ recette, laVeille: false })
  })

  it('ne conseille pas la veille si la dernière portion dépasserait 3 jours au frigo', () => {
    const long = batch('2026-12-28', [...batchLundi.repas, soir('2026-12-30'), midi('2026-12-31')])
    expect(cuissonUnJourDeSport(long, menu, [foot('2026-12-28')], '2026-12-26')).toEqual({ recette, laVeille: false })
  })

  it('n’alerte plus une fois le Batch cuisiné, ou la date passée', () => {
    const cuisine = { ...batchLundi, cuisineLe: '2026-12-28' }
    expect(cuissonUnJourDeSport(cuisine, menu, [foot('2026-12-28')], '2026-12-28')).toBeUndefined()
    expect(cuissonUnJourDeSport(batchLundi, menu, [foot('2026-12-28')], '2026-12-29')).toBeUndefined()
  })
})
