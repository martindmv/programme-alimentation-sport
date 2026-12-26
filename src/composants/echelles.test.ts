import { describe, expect, it } from 'vitest'
import { graduations, reperesDates } from './echelles'

describe('Graduations', () => {
  it('sont rondes et encadrent les valeurs', () => {
    expect(graduations(70.8, 73.1, 2)).toEqual([70, 71, 72, 73, 74])
    expect(graduations(40, 62.5, 5)).toEqual([40, 50, 60, 70])
  })

  it('montrent au moins l’amplitude demandée, sans descendre sous zéro', () => {
    expect(graduations(72, 72, 2)).toEqual([71, 71.5, 72, 72.5, 73])
    expect(graduations(1, 1, 4)).toEqual([0, 1, 2, 3, 4])
  })

  it('restent peu nombreuses quelle que soit l’étendue', () => {
    for (let etendue = 0; etendue < 300; etendue += 0.5) {
      const valeurs = graduations(37.5, 37.5 + etendue, 4)
      expect(valeurs.length, `${etendue}`).toBeLessThanOrEqual(6)
      expect(valeurs[0]!).toBeLessThanOrEqual(37.5)
      expect(valeurs.at(-1)!).toBeGreaterThanOrEqual(37.5 + etendue)
    }
  })
})

describe('Dates sous l’axe', () => {
  const libelles = (debut: string, fin: string) => reperesDates(debut, fin).map((r) => r.libelle)

  it('sont des jours sur une courte période', () => {
    expect(libelles('2026-12-01', '2026-12-28')).toEqual(['1 déc.', '8 déc.', '15 déc.', '22 déc.'])
    expect(libelles('2026-11-10', '2026-12-28')).toEqual(['10 nov.', '24 nov.', '8 déc.', '22 déc.'])
  })

  it('sont des débuts de mois au-delà, l’année à la place de janvier', () => {
    expect(libelles('2026-10-20', '2027-01-18')).toEqual(['nov.', 'déc.', '2027'])
    expect(libelles('2026-03-10', '2027-03-09')).toEqual(['avr.', 'juil.', 'oct.', '2027'])
    expect(libelles('2026-03-10', '2031-03-09')).toEqual(['2027', '2028', '2029', '2030', '2031'])
  })

  it('sont entre 2 et 5 quelle que soit la durée', () => {
    for (let mois = 1; mois <= 120; mois++) {
      const fin = new Date(Date.UTC(2026, 6 + mois, 20)).toISOString().slice(0, 10)
      const nombre = reperesDates('2026-07-20', fin).length
      expect(nombre, `${mois} mois`).toBeGreaterThanOrEqual(2)
      expect(nombre, `${mois} mois`).toBeLessThanOrEqual(5)
    }
  })
})
