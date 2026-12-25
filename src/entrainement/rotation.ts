import type { LieuEntrainement, Profil, SeancesParSemaine } from '../profil/profil'
import { EXERCICES, type IdExercice } from './catalogue-exercices'
import {
  MOUVEMENTS,
  REPOS_S,
  exercicesDuMouvement,
  variantes,
  type GroupeMusculaire,
  type IdMouvement,
} from './exercices'

/**
 * Rotation : la suite ordonnée des Séances du programme, suivie dans l'ordre
 * quel que soit le jour. Le nombre de Séances par semaine donne le modèle, le
 * Lieu d'entraînement donne les exercices.
 *
 * Elle se recalcule depuis le Profil et n'a pas besoin d'être stockée : il
 * suffit de retenir l'identifiant de la dernière Séance faite.
 */

/** Un mouvement à faire dans la Séance, avant de choisir l'exercice, et son nombre de séries. */
type Emplacement = readonly [mouvement: IdMouvement, series: number]

interface ModeleSeance {
  nom: string
  emplacements: readonly Emplacement[]
}

const HAUT: readonly Emplacement[] = [
  ['poussee-horizontale', 3],
  ['tirage-horizontal', 3],
  ['poussee-verticale', 3],
  ['tirage-vertical', 3],
  ['elevation-laterale', 2],
  ['flexion-coude', 2],
  ['extension-coude', 2],
]

const BAS: readonly Emplacement[] = [
  ['squat', 3],
  ['charniere', 3],
  ['fente', 3],
  ['flexion-genou', 3],
  ['mollets', 3],
  ['abdos', 3],
]

const MODELES = {
  'full-body-a': {
    nom: 'Full body A',
    emplacements: [
      ['squat', 3],
      ['poussee-horizontale', 3],
      ['tirage-horizontal', 3],
      ['poussee-verticale', 3],
      ['flexion-genou', 3],
      ['abdos', 3],
    ],
  },
  'full-body-b': {
    nom: 'Full body B',
    emplacements: [
      ['charniere', 3],
      ['poussee-horizontale', 3],
      ['tirage-vertical', 3],
      ['fente', 3],
      ['elevation-laterale', 3],
      ['flexion-coude', 3],
    ],
  },
  'full-body-c': {
    nom: 'Full body C',
    emplacements: [
      ['squat', 3],
      ['poussee-verticale', 3],
      ['tirage-horizontal', 3],
      ['ecarte', 3],
      ['mollets', 3],
      ['extension-coude', 3],
    ],
  },
  'haut-a': {
    nom: 'Haut A',
    emplacements: HAUT,
  },
  'bas-a': {
    nom: 'Bas A',
    emplacements: BAS,
  },
  'haut-b': {
    nom: 'Haut B',
    emplacements: [
      ['tirage-vertical', 3],
      ['poussee-horizontale', 3],
      ['tirage-horizontal', 3],
      ['poussee-verticale', 3],
      ['oiseau', 2],
      ['extension-coude', 2],
      ['flexion-coude', 2],
    ],
  },
  'bas-b': {
    nom: 'Bas B',
    emplacements: [
      ['charniere', 3],
      ['squat', 3],
      ['fente', 3],
      ['extension-genou', 3],
      ['mollets', 3],
      ['abdos', 3],
    ],
  },
  haut: {
    nom: 'Haut',
    emplacements: HAUT,
  },
  bas: {
    nom: 'Bas',
    emplacements: BAS,
  },
  push: {
    nom: 'Push',
    emplacements: [
      ['poussee-horizontale', 3],
      ['poussee-verticale', 3],
      ['poussee-horizontale', 3],
      ['ecarte', 3],
      ['elevation-laterale', 3],
      ['extension-coude', 3],
    ],
  },
  pull: {
    nom: 'Pull',
    emplacements: [
      ['tirage-vertical', 3],
      ['tirage-horizontal', 3],
      ['tirage-horizontal', 3],
      ['oiseau', 3],
      ['flexion-coude', 3],
      ['flexion-coude', 3],
    ],
  },
  legs: {
    nom: 'Legs',
    emplacements: [
      ['squat', 3],
      ['charniere', 3],
      ['fente', 3],
      ['extension-genou', 3],
      ['flexion-genou', 3],
      ['mollets', 3],
    ],
  },
} as const satisfies Record<string, ModeleSeance>

/** L'identifiant d'une Séance de la Rotation, retenu par l'historique : ne jamais le changer. */
export type IdSeance = keyof typeof MODELES

export function estIdSeance(id: string): id is IdSeance {
  return Object.hasOwn(MODELES, id)
}

export function nomSeance(id: IdSeance): string {
  return MODELES[id].nom
}

/** Les Séances de chaque Rotation, dans l'ordre. */
export const MODELES_ROTATION: Readonly<Record<SeancesParSemaine, readonly IdSeance[]>> = {
  2: ['full-body-a', 'full-body-b'],
  3: ['full-body-a', 'full-body-b', 'full-body-c'],
  4: ['haut-a', 'bas-a', 'haut-b', 'bas-b'],
  5: ['haut', 'bas', 'push', 'pull', 'legs'],
}

export interface ExercicePrevu {
  exercice: IdExercice
  series: number
}

export interface Seance {
  id: IdSeance
  nom: string
  /** Dans l'ordre où les faire : les plus exigeants en premier. */
  exercices: readonly ExercicePrevu[]
}

export type Rotation = readonly Seance[]

/**
 * Chaque fois qu'un mouvement revient dans la Rotation, il prend l'exercice
 * préféré suivant du Lieu d'entraînement, puis repart du premier : les Séances
 * varient sans changer d'une semaine à l'autre.
 */
export function construireRotation({
  seancesParSemaine,
  lieuEntrainement,
}: Pick<Profil, 'seancesParSemaine' | 'lieuEntrainement'>): Rotation {
  const passages = new Map<IdMouvement, number>()
  const exerciceSuivant = (mouvement: IdMouvement): IdExercice => {
    const passage = passages.get(mouvement) ?? 0
    passages.set(mouvement, passage + 1)
    const choix = exercicesDuMouvement(mouvement, lieuEntrainement)
    const exercice = choix[passage % choix.length]
    if (!exercice) throw new Error(`Aucun exercice « ${mouvement} » pour le Lieu d'entraînement « ${lieuEntrainement} ».`)
    return exercice
  }
  return MODELES_ROTATION[seancesParSemaine].map((id) => ({
    id,
    nom: MODELES[id].nom,
    exercices: MODELES[id].emplacements.map(([mouvement, series]) => ({ exercice: exerciceSuivant(mouvement), series })),
  }))
}

/**
 * La Séance qui suit la dernière faite. On commence par la première quand rien
 * n'a été fait, ou quand la dernière faite n'est plus dans la Rotation parce
 * que le nombre de Séances par semaine a changé.
 */
export function prochaineSeance(rotation: Rotation, derniereFaite?: IdSeance): Seance {
  // findIndex donne -1 quand la Séance est absente : la suivante est alors la première.
  const indice = rotation.findIndex((s) => s.id === derniereFaite)
  const prochaine = rotation[(indice + 1) % rotation.length]
  if (!prochaine) throw new Error('La Rotation n’a aucune Séance.')
  return prochaine
}

/** Les Variantes qui peuvent remplacer un exercice de la Séance, sans doubler un autre de ses exercices. */
export function remplacantsPossibles(seance: Seance, exercice: IdExercice, lieu: LieuEntrainement): IdExercice[] {
  return variantes(exercice, lieu).filter((v) => !seance.exercices.some((e) => e.exercice === v))
}

/** La Séance avec un exercice remplacé par l'une de ses Variantes, à la même place et pour autant de séries. */
export function remplacerExercice(
  seance: Seance,
  exercice: IdExercice,
  remplacant: IdExercice,
  lieu: LieuEntrainement,
): Seance {
  if (!seance.exercices.some((e) => e.exercice === exercice)) {
    throw new Error(`« ${EXERCICES[exercice].nom} » n'est pas dans la Séance « ${seance.nom} ».`)
  }
  if (!remplacantsPossibles(seance, exercice, lieu).includes(remplacant)) {
    throw new Error(`« ${EXERCICES[remplacant].nom} » ne peut pas remplacer « ${EXERCICES[exercice].nom} ».`)
  }
  return {
    ...seance,
    exercices: seance.exercices.map((e) => (e.exercice === exercice ? { ...e, exercice: remplacant } : e)),
  }
}

/** Les groupes musculaires que la Séance sollicite, même secondairement. */
export function groupesSollicites(seance: Seance): ReadonlySet<GroupeMusculaire> {
  return new Set(seance.exercices.flatMap((e) => MOUVEMENTS[EXERCICES[e.exercice].mouvement].groupes))
}

export const ECHAUFFEMENT_MIN = 8

/** Durée d'une série, pour chaque côté s'il y en a deux. */
const SERIE_S = 40
/** Passer d'un exercice à l'autre : s'installer, régler la charge. */
const INSTALLATION_S = 60

/** Durée estimée de la Séance, échauffement et repos compris, en minutes. */
export function dureeEstimeeMin(seance: Seance): number {
  const secondes = seance.exercices.reduce((total, { exercice, series }) => {
    const { mouvement, parCote } = EXERCICES[exercice]
    const serie = SERIE_S * (parCote ? 2 : 1) + REPOS_S[MOUVEMENTS[mouvement].type]
    return total + INSTALLATION_S + series * serie
  }, 0)
  return Math.round(ECHAUFFEMENT_MIN + secondes / 60)
}
