import { describe, expect, it } from 'vitest'
import { calculerObjectifNutritionnel } from '../alimentation/objectif'
import { ajouterJours, type JourIso } from '../dates'
import { profilExemple } from '../test/profil-exemple'
import {
  evolutionG,
  faireBilan,
  jugerEvolution,
  libelleBilan,
  libelleProchainBilan,
  noterPesee,
  prochainBilan,
  type PeseeNotee,
} from './bilan'
import type { Pesee } from './pesees'

const J1 = '2027-01-04'
/** Le n-ième jour du suivi ; le premier est J1. */
const jour = (n: number): JourIso => ajouterJours(J1, n - 1)
const pesee = (n: number, poidsKg: number): Pesee => ({ jour: jour(n), poidsKg })
/** Une Pesée au même poids chacun de ces jours. */
const pesees = (jours: readonly number[], poidsKg: number): Pesee[] => jours.map((n) => pesee(n, poidsKg))

const SEMAINE_1 = [1, 2, 3, 4, 5, 6, 7]
const SEMAINE_3 = [15, 16, 17, 18, 19, 20, 21]

const profil = profilExemple()
const VIDE: PeseeNotee = { pesees: [], bilans: [], profil }

/** Note ces Pesées une par une, comme l'app au fil des matins. */
const noter = (liste: readonly Pesee[], depart: PeseeNotee = VIDE): PeseeNotee =>
  liste.reduce((suite, p) => noterPesee(suite, suite.profil, p), depart)

describe('Décision du Bilan', () => {
  // À 72 kg, 0,25 à 0,5 % par semaine font 180 à 360 g : 360 à 720 g en 2 semaines.
  const reference = { jour: jour(7), tendanceKg: 72 }
  const apres = (tendanceKg: number, jours = 14) => jugerEvolution(reference, { jour: jour(7 + jours), tendanceKg })

  it('ne change rien tant que la prise est dans la cible, bornes comprises', () => {
    for (const kg of [72.36, 72.5, 72.72]) expect(apres(kg).ajustementKcal, String(kg)).toBe(0)
  })

  it('ajoute 150 kcal si la prise est trop lente, nulle ou négative', () => {
    for (const kg of [72.34, 72, 71.2]) expect(apres(kg).ajustementKcal, String(kg)).toBe(150)
  })

  it('retire 150 kcal si la prise est trop rapide', () => {
    for (const kg of [72.74, 74]) expect(apres(kg).ajustementKcal, String(kg)).toBe(-150)
  })

  it('ramène l’évolution à la semaine selon la durée réelle', () => {
    expect(evolutionG(apres(72.6))).toBe(300)
    expect(evolutionG(apres(72.6, 21))).toBe(200)
    // 900 g : trop en 2 semaines, dans la cible en 3.
    expect(apres(72.9).ajustementKcal).toBe(-150)
    expect(apres(72.9, 21).ajustementKcal).toBe(0)
  })
})

describe('Date du Bilan', () => {
  it('part du Poids tendance de la première semaine, puis attend 2 semaines', () => {
    const avant = [...pesees(SEMAINE_1, 72), ...pesees(SEMAINE_3.slice(0, -1), 72.5)]
    expect(faireBilan(avant, undefined)).toBeUndefined()
    expect(faireBilan([...avant, pesee(21, 72.5)], undefined)).toEqual({
      jour: jour(21),
      tendanceKg: 72.5,
      reference: { jour: jour(7), tendanceKg: 72 },
      ajustementKcal: 0,
    })
  })

  it('attend 3 Pesées pour la référence, même au-delà de la première semaine', () => {
    // 3 Pesées en 7 jours seulement le 10e jour : le Bilan se fait 14 jours plus tard.
    const debut = [pesee(1, 72), pesee(8, 72), pesee(9, 72), pesee(10, 72)]
    expect(faireBilan([...debut, ...pesees([21, 22, 23], 72.5)], undefined)).toBeUndefined()
    expect(faireBilan([...debut, ...pesees([22, 23, 24], 72.5)], undefined)?.reference.jour).toBe(jour(10))
  })

  it('repart de chaque Bilan pour le suivant', () => {
    const suite = noter([...pesees(SEMAINE_1, 72), ...pesees(SEMAINE_3, 72.5), ...pesees([33, 34, 35], 72.6)])
    expect(suite.bilans.map((b) => b.jour)).toEqual([jour(21), jour(35)])
    expect(suite.bilans[1]).toMatchObject({ reference: { jour: jour(21), tendanceKg: 72.5 }, ajustementKcal: 150 })
  })
})

describe('Report du Bilan', () => {
  const debut = pesees(SEMAINE_1, 72)

  it('attend que 7 jours glissants comptent 3 Pesées', () => {
    const deux = [...debut, pesee(20, 72.6), pesee(21, 72.6)]
    expect(faireBilan(deux, undefined)).toBeUndefined()
    expect(faireBilan([...deux, pesee(24, 72.6)], undefined)).toMatchObject({ jour: jour(24), tendanceKg: 72.6 })
    // Une semaine plus tard, les deux premières ne comptent plus.
    expect(faireBilan([...deux, pesee(28, 72.6)], undefined)).toBeUndefined()
  })

  it('après 4 semaines sans Bilan possible, repart d’une nouvelle première semaine', () => {
    const reprise = [...debut, ...pesees([40, 42, 44, 46], 70)]
    expect(faireBilan(reprise, undefined)).toBeUndefined()
    expect(prochainBilan(reprise, undefined, jour(46))).toEqual({ etat: 'prevu', jour: jour(60) })
    expect(faireBilan([...reprise, ...pesees([58, 59, 60], 70.5)], undefined)).toMatchObject({
      reference: { jour: jour(46), tendanceKg: 70 },
      ajustementKcal: 0,
    })
  })

  it('le dernier jour possible est le 28e après la référence', () => {
    expect(faireBilan([...debut, ...pesees([33, 34, 35], 73)], undefined)?.jour).toBe(jour(35))
    expect(faireBilan([...debut, ...pesees([34, 35, 36], 73)], undefined)).toBeUndefined()
  })

  it('annonce où en est le prochain Bilan', () => {
    const etat = (liste: Pesee[], n: number) => prochainBilan(liste, undefined, jour(n)).etat
    expect(etat([], 1)).toBe('sans-reference')
    expect(etat(debut.slice(0, 6), 6)).toBe('sans-reference')
    expect(prochainBilan(debut, undefined, jour(12))).toEqual({ etat: 'prevu', jour: jour(21) })
    // Le jour venu, avant de se peser : assez de Pesées, ou pas.
    expect(etat([...debut, ...pesees([19, 20], 72.5)], 21)).toBe('attendu')
    expect(etat([...debut, pesee(20, 72.5)], 21)).toBe('reporte')
    // Déjà pesé ce matin, sans que cela suffise : c'est demain qui compte.
    expect(etat([...debut, pesee(20, 72.5), pesee(21, 72.5)], 21)).toBe('attendu')
    expect(etat([...debut, pesee(15, 72.5), pesee(21, 72.5)], 21)).toBe('reporte')
    expect(etat([...debut, pesee(21, 72.5)], 40)).toBe('sans-reference')
  })
})

describe('Ce qu’une Pesée change', () => {
  const avant = noter([...pesees(SEMAINE_1, 72), ...pesees(SEMAINE_3.slice(0, -1), 72)])

  it('laisse le Profil tel quel sans Bilan', () => {
    expect(avant.bilans).toEqual([])
    expect(avant.profil).toBe(profil)
  })

  it('le Bilan ajuste le Profil et lui donne le Poids tendance, sans compter comme une modification', () => {
    const { bilans, profil: revise } = noter([pesee(21, 72)], avant)
    expect(bilans).toHaveLength(1)
    expect(revise).toEqual({ ...profil, poidsKg: 72, ajustementKcal: 150 })
    // 2 800 kcal à 71,5 kg ; 72 kg en ajoutent 7, et le Bilan 150.
    expect(calculerObjectifNutritionnel(revise)).toMatchObject({ calories: 2960, proteinesG: 130 })
  })

  it('les ajustements s’additionnent d’un Bilan à l’autre', () => {
    const suite = noter([pesee(21, 72), ...pesees([33, 34, 35], 72), ...pesees([47, 48, 49], 74)], avant)
    expect(suite.bilans.map((b) => b.ajustementKcal)).toEqual([150, 150, -150])
    expect(suite.profil.ajustementKcal).toBe(150)
  })

  it('corriger une faute de frappe refait le Bilan du jour, sans rien cumuler', () => {
    const faute = noter([pesee(21, 82)], avant)
    expect(faute.profil).toMatchObject({ ajustementKcal: -150, poidsKg: 73.4 })
    const corrige = noter([pesee(21, 72)], faute)
    expect(corrige).toEqual(noter([pesee(21, 72)], avant))
  })

  it('une Pesée oubliée peut permettre un Bilan reporté', () => {
    const reporte = noter([...pesees(SEMAINE_1, 72), pesee(18, 72.5), pesee(21, 72.5)])
    expect(reporte.bilans).toEqual([])
    const suite = noter([pesee(19, 72.5)], reporte)
    expect(suite.bilans.map((b) => b.jour)).toEqual([jour(21)])
    expect(suite.pesees.map((p) => p.jour)).toEqual([1, 2, 3, 4, 5, 6, 7, 18, 19, 21].map(jour))
  })

  it('ne touche plus aux Bilans plus anciens que le dernier', () => {
    const deux = noter([pesee(21, 72), ...pesees([33, 34, 35], 72.5)], avant)
    const suite = noter([pesee(20, 75)], deux)
    expect(suite.bilans).toEqual(deux.bilans)
    expect(suite.profil).toEqual(deux.profil)
  })

  it('ne refait pas le Bilan si le Poids tendance ne change pas', () => {
    const fait = noter([pesee(21, 72)], avant)
    const aLaMain = { ...fait, profil: { ...fait.profil, poidsKg: 73 } }
    expect(noter([pesee(21, 72)], aLaMain).profil).toBe(aLaMain.profil)
  })
})

describe('Libellés', () => {
  const phrase = (tendanceKg: number) =>
    libelleBilan(jugerEvolution({ jour: jour(7), tendanceKg: 72 }, { jour: jour(21), tendanceKg }))

  it('disent le résultat en une phrase', () => {
    expect(phrase(72.5)).toBe('Vous prenez 250 g par semaine, dans les 180 à 360 g visés : rien à changer.')
    expect(phrase(72.2)).toBe(
      'Vous prenez 100 g par semaine, un peu moins que les 180 à 360 g visés : on ajoute 150 kcal par jour.',
    )
    expect(phrase(72)).toBe(
      'Votre Poids tendance est stable, pour une prise visée de 180 à 360 g par semaine : on ajoute 150 kcal par jour.',
    )
    expect(phrase(71.6)).toBe(
      'Votre Poids tendance a baissé de 200 g par semaine, pour une prise visée de 180 à 360 g : on ajoute 150 kcal par jour.',
    )
    expect(phrase(73)).toBe(
      'Vous prenez 500 g par semaine, plus que les 180 à 360 g visés : on retire 150 kcal par jour, pour prendre surtout du muscle.',
    )
  })

  it('disent quand viendra le prochain', () => {
    expect(libelleProchainBilan({ etat: 'prevu', jour: '2027-01-24' })).toBe(
      'Prochain Bilan à partir du dimanche 24 janvier.',
    )
    expect(libelleProchainBilan({ etat: 'reporte' })).toBe('Bilan reporté : il se fera dès que 7 jours compteront 3 Pesées.')
  })
})
