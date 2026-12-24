import { describe, expect, it } from 'vitest'
import { ajouterJours, estJourIso, jourDeLaSemaine, joursEntre, versDate, versJour } from './dates'

describe('Jours du calendrier', () => {
  it('prend le jour de l’appareil, même tard le soir', () => {
    expect(versJour(new Date(2026, 11, 26, 23, 59))).toBe('2026-12-26')
    expect(versJour(versDate('2027-03-28'))).toBe('2027-03-28')
  })

  it('traverse les changements d’heure, de mois et d’année', () => {
    expect(ajouterJours('2026-12-31', 1)).toBe('2027-01-01')
    expect(ajouterJours('2027-03-27', 2)).toBe('2027-03-29')
    expect(joursEntre('2027-03-27', '2027-03-29')).toBe(2)
    expect(joursEntre('2027-03-29', '2027-03-27')).toBe(-2)
  })

  it('donne le jour de la semaine', () => {
    expect(jourDeLaSemaine('2026-12-26')).toBe('samedi')
    expect(jourDeLaSemaine('2026-12-27')).toBe('dimanche')
    expect(jourDeLaSemaine('2026-12-28')).toBe('lundi')
  })

  it('reconnaît un jour bien formé', () => {
    expect(estJourIso('2026-12-26')).toBe(true)
    for (const v of ['2026-13-01', '26/12/2026', 20261226, undefined]) expect(estJourIso(v)).toBe(false)
  })
})
