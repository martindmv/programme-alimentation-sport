import { describe, expect, it } from 'vitest'
import { LIEUX_ENTRAINEMENT, type LieuEntrainement } from '../profil/profil'
import { EXERCICES, type IdExercice } from './catalogue-exercices'
import {
  GROUPES_MUSCULAIRES,
  MATERIELS,
  MATERIEL_DU_LIEU,
  MOUVEMENTS,
  REPETITIONS,
  estFaisable,
  exercicesDuMouvement,
  lienRechercheVideo,
  variantes,
  type IdMouvement,
} from './exercices'

const IDS = Object.keys(EXERCICES) as IdExercice[]
const LIEUX = Object.keys(LIEUX_ENTRAINEMENT) as LieuEntrainement[]

describe("Bibliothèque d'exercices", () => {
  it('donne à chaque exercice un identifiant bien formé et un nom unique', () => {
    for (const id of IDS) expect(id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/)
    expect(new Set(IDS.map((id) => EXERCICES[id].nom)).size).toBe(IDS.length)
  })

  it('donne à chaque exercice 3 ou 4 consignes, écrites en phrases', () => {
    for (const id of IDS) {
      const { consignes } = EXERCICES[id]
      expect(consignes.length, id).toBeGreaterThanOrEqual(3)
      expect(consignes.length, id).toBeLessThanOrEqual(4)
      for (const consigne of consignes) expect(consigne, id).toMatch(/^\p{Lu}.*\.$/u)
    }
  })

  it('rend chaque exercice faisable dans au moins un Lieu d’entraînement', () => {
    for (const id of IDS) expect(LIEUX.some((lieu) => estFaisable(id, lieu)), id).toBe(true)
  })

  it('se sert de tout le matériel déclaré, et de chaque groupe musculaire comme groupe principal', () => {
    const utilises = new Set(IDS.flatMap((id) => EXERCICES[id].materiel))
    for (const materiel of Object.keys(MATERIELS)) expect([...utilises]).toContain(materiel)
    const principaux = Object.values(MOUVEMENTS).map((m) => m.groupes[0])
    for (const groupe of Object.keys(GROUPES_MUSCULAIRES)) expect(principaux).toContain(groupe)
  })

  it('vise 6 à 10 répétitions sur un polyarticulaire, 10 à 15 sur une isolation', () => {
    expect(REPETITIONS[MOUVEMENTS.squat.type]).toEqual({ min: 6, max: 10 })
    expect(REPETITIONS[MOUVEMENTS['flexion-coude'].type]).toEqual({ min: 10, max: 15 })
  })

  it('cherche la vidéo par le nom de l’exercice, sans rien intégrer', () => {
    const lien = new URL(lienRechercheVideo('developpe-couche-barre'))
    expect(lien.origin + lien.pathname).toBe('https://www.youtube.com/results')
    expect(lien.searchParams.get('search_query')).toBe('Développé couché à la barre musculation technique')
  })
})

describe.each(LIEUX)('Variantes en « %s »', (lieu) => {
  it('laisse le choix entre au moins deux exercices pour chaque mouvement', () => {
    for (const mouvement of Object.keys(MOUVEMENTS) as IdMouvement[]) {
      expect(exercicesDuMouvement(mouvement, lieu).length, mouvement).toBeGreaterThanOrEqual(2)
    }
  })

  it('ne propose que le même mouvement, avec le matériel du lieu', () => {
    for (const id of IDS) {
      const proposees = variantes(id, lieu)
      expect(proposees).not.toContain(id)
      for (const v of proposees) {
        expect(EXERCICES[v].mouvement, `${id} → ${v}`).toBe(EXERCICES[id].mouvement)
        for (const m of EXERCICES[v].materiel) expect(MATERIEL_DU_LIEU[lieu], v).toContain(m)
      }
    }
  })
})

describe('Ordre des Variantes', () => {
  it('commence par celles qui se passent du matériel pris', () => {
    const proposees = variantes('developpe-couche-barre', 'salle-complete')
    expect(proposees[0]).toBe('developpe-machine')
    // Les haltères demandent aussi un banc : ils viennent après ce qui ne partage rien.
    expect(proposees.indexOf('developpe-couche-halteres')).toBeGreaterThan(proposees.indexOf('dips'))
  })
})
