import { describe, expect, it } from 'vitest'
import {
  annulerDerniereSerie,
  commencerSeance,
  estToutFait,
  noterSerie,
  prolongerRepos,
  remplacerPendantSeance,
  sansRepos,
  seanceEnCours,
  seancesFaites,
  terminerSeance,
  type SeanceSuivie,
} from './deroule'
import { construireRotation, prochaineSeance } from './rotation'

const MAINTENANT = new Date(2027, 0, 4, 18, 0, 0)
const dans = (secondes: number) => new Date(MAINTENANT.getTime() + secondes * 1000)
const rotation = construireRotation({ seancesParSemaine: 3, lieuEntrainement: 'salle-complete' })
const prevue = prochaineSeance(rotation)
const commencee = commencerSeance(prevue, undefined, MAINTENANT)

function toutFaire(suivie: SeanceSuivie): SeanceSuivie {
  return suivie.exercices.reduce((s, { exercice, seriesPrevues }) => {
    for (let i = 0; i < seriesPrevues; i++) s = noterSerie(s, exercice, { chargeKg: 20, reps: 8 }, MAINTENANT)
    return s
  }, suivie)
}

describe('Déroulé de la Séance', () => {
  it('commence avec les exercices prévus, sans série faite', () => {
    expect(commencee).toMatchObject({ jour: '2027-01-04', seance: 'full-body-a' })
    expect(commencee.exercices.map((e) => [e.exercice, e.seriesPrevues])).toEqual(
      prevue.exercices.map((e) => [e.exercice, e.series]),
    )
    expect(commencee.exercices.every((e) => e.series.length === 0)).toBe(true)
  })

  it('retire une série par exercice en Décharge, et en retient le motif', () => {
    const allegee = commencerSeance(prevue, { type: 'periode' }, MAINTENANT)
    expect(allegee.decharge).toEqual({ type: 'periode' })
    expect(allegee.exercices.map((e) => e.seriesPrevues)).toEqual(prevue.exercices.map((e) => e.series - 1))
  })

  it('note les séries et lance un repos adapté à l’exercice', () => {
    const squat = noterSerie(commencee, 'squat-barre', { chargeKg: 40, reps: 9 }, MAINTENANT)
    expect(squat.exercices[0]!.series).toEqual([{ chargeKg: 40, reps: 9 }])
    expect(squat.finRepos).toBe(dans(120).toISOString())
    expect(noterSerie(squat, 'leg-curl-allonge', { chargeKg: 20, reps: 12 }, MAINTENANT).finRepos).toBe(
      dans(75).toISOString(),
    )
    expect(commencee.exercices[0]!.series).toEqual([])
  })

  it('prolonge ou passe le repos', () => {
    const enRepos = noterSerie(commencee, 'squat-barre', { chargeKg: 40, reps: 9 }, MAINTENANT)
    expect(prolongerRepos(enRepos, 30, dans(10)).finRepos).toBe(dans(150).toISOString())
    // Une fois le repos fini, on repart de maintenant.
    expect(prolongerRepos(enRepos, 30, dans(200)).finRepos).toBe(dans(230).toISOString())
    expect('finRepos' in sansRepos(enRepos)).toBe(false)
  })

  it('n’accepte pas plus de séries que prévu, et ne lance pas de repos après la dernière', () => {
    const complete = toutFaire(commencee)
    expect(estToutFait(complete)).toBe(true)
    expect(complete.finRepos).toBeUndefined()
    expect(() => noterSerie(complete, 'squat-barre', { chargeKg: 40, reps: 8 }, MAINTENANT)).toThrow('déjà faites')
  })

  it('annule la dernière série pour la corriger', () => {
    const deux = [9, 80].reduce((s, reps) => noterSerie(s, 'squat-barre', { chargeKg: 40, reps }, MAINTENANT), commencee)
    const corrigee = annulerDerniereSerie(deux, 'squat-barre')
    expect(corrigee.exercices[0]!.series).toEqual([{ chargeKg: 40, reps: 9 }])
    expect(corrigee.finRepos).toBeUndefined()
  })

  it('remplace un exercice pas encore commencé', () => {
    const remplacee = remplacerPendantSeance(commencee, 'squat-barre', 'presse-a-cuisses', 'salle-complete')
    expect(remplacee.exercices[0]).toEqual({ exercice: 'presse-a-cuisses', seriesPrevues: 3, series: [] })
    const entamee = noterSerie(commencee, 'squat-barre', { chargeKg: 40, reps: 9 }, MAINTENANT)
    expect(() => remplacerPendantSeance(entamee, 'squat-barre', 'presse-a-cuisses', 'salle-complete')).toThrow('commencé')
    expect(() => remplacerPendantSeance(commencee, 'squat-barre', 'dips', 'salle-complete')).toThrow(
      'ne peut pas remplacer',
    )
  })

  it('se termine en ne gardant que les exercices faits', () => {
    const entamee = noterSerie(commencee, 'squat-barre', { chargeKg: 40, reps: 9 }, MAINTENANT)
    const terminee = terminerSeance(entamee, dans(600))
    expect(terminee.exercices.map((e) => e.exercice)).toEqual(['squat-barre'])
    expect(terminee.exercices[0]!.seriesPrevues).toBe(3)
    expect(terminee.fin).toBe(dans(600).toISOString())
    expect('finRepos' in terminee).toBe(false)
    expect(() => terminerSeance(commencee, MAINTENANT)).toThrow('sans aucune série')
  })
})

describe('Séance manquée', () => {
  it('n’avance pas la Rotation : elle reprend où elle en était, quel que soit le temps passé', () => {
    const terminee = terminerSeance(toutFaire(commencee), dans(3600))
    const suivante = commencerSeance(prochaineSeance(rotation, terminee.seance), undefined, new Date(2027, 1, 20))
    expect(suivante.seance).toBe('full-body-b')
    // Celle-ci n'est pas terminée : elle reste la Prochaine Séance.
    const faites = seancesFaites([suivante, terminee])
    expect(faites).toEqual([terminee])
    expect(prochaineSeance(rotation, faites.at(-1)?.seance).id).toBe('full-body-b')
    expect(seanceEnCours([terminee, suivante])).toEqual(suivante)
  })
})
