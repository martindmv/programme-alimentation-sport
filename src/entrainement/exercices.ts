import type { LieuEntrainement } from '../profil/profil'
import { EXERCICES, type IdExercice } from './catalogue-exercices'

/**
 * Un exercice réalise un schéma de mouvement avec un matériel donné. Deux
 * exercices du même mouvement sont des Variantes : ils se remplacent l'un
 * l'autre, sans changer ce que la Séance fait travailler.
 *
 * La bibliothèque est dans catalogue-exercices.ts.
 */

export const GROUPES_MUSCULAIRES = {
  jambes: 'Jambes',
  dos: 'Dos',
  pectoraux: 'Pectoraux',
  epaules: 'Épaules',
  biceps: 'Biceps',
  triceps: 'Triceps',
  abdos: 'Abdos',
} as const
export type GroupeMusculaire = keyof typeof GROUPES_MUSCULAIRES

/**
 * Un polyarticulaire engage plusieurs articulations et se fait plus lourd ;
 * une isolation en vise une seule, plus léger et avec moins de repos.
 */
export type TypeMouvement = 'polyarticulaire' | 'isolation'

export interface Fourchette {
  min: number
  max: number
}

/** Répétitions visées par série ; par côté pour un exercice qui se fait un côté après l'autre. */
export const REPETITIONS: Readonly<Record<TypeMouvement, Fourchette>> = {
  polyarticulaire: { min: 6, max: 10 },
  isolation: { min: 10, max: 15 },
}

/** Repos entre deux séries, en secondes. */
export const REPOS_S: Readonly<Record<TypeMouvement, number>> = {
  polyarticulaire: 120,
  isolation: 75,
}

export interface Mouvement {
  nom: string
  type: TypeMouvement
  /** Les groupes musculaires sollicités, le principal en premier : les mêmes pour toutes les Variantes. */
  groupes: readonly [principal: GroupeMusculaire, ...secondaires: GroupeMusculaire[]]
}

const CATALOGUE_MOUVEMENTS = {
  squat: { nom: 'Squat', type: 'polyarticulaire', groupes: ['jambes'] },
  charniere: { nom: 'Charnière de hanche', type: 'polyarticulaire', groupes: ['jambes', 'dos'] },
  fente: { nom: 'Fente', type: 'polyarticulaire', groupes: ['jambes'] },
  'poussee-horizontale': {
    nom: 'Poussée horizontale',
    type: 'polyarticulaire',
    groupes: ['pectoraux', 'triceps', 'epaules'],
  },
  'poussee-verticale': { nom: 'Poussée verticale', type: 'polyarticulaire', groupes: ['epaules', 'triceps'] },
  'tirage-horizontal': { nom: 'Tirage horizontal', type: 'polyarticulaire', groupes: ['dos', 'biceps', 'epaules'] },
  'tirage-vertical': { nom: 'Tirage vertical', type: 'polyarticulaire', groupes: ['dos', 'biceps'] },
  'flexion-genou': { nom: 'Flexion du genou', type: 'isolation', groupes: ['jambes'] },
  'extension-genou': { nom: 'Extension du genou', type: 'isolation', groupes: ['jambes'] },
  mollets: { nom: 'Extension de la cheville', type: 'isolation', groupes: ['jambes'] },
  ecarte: { nom: 'Écarté', type: 'isolation', groupes: ['pectoraux'] },
  'elevation-laterale': { nom: 'Élévation latérale', type: 'isolation', groupes: ['epaules'] },
  oiseau: { nom: 'Oiseau', type: 'isolation', groupes: ['epaules', 'dos'] },
  'flexion-coude': { nom: 'Flexion du coude', type: 'isolation', groupes: ['biceps'] },
  'extension-coude': { nom: 'Extension du coude', type: 'isolation', groupes: ['triceps'] },
  abdos: { nom: 'Flexion du tronc', type: 'isolation', groupes: ['abdos'] },
} as const satisfies Record<string, Mouvement>

export type IdMouvement = keyof typeof CATALOGUE_MOUVEMENTS

export const MOUVEMENTS: Readonly<Record<IdMouvement, Mouvement>> = CATALOGUE_MOUVEMENTS

export const MATERIELS = {
  barre: 'Barre et disques',
  machine: 'Machine guidée',
  poulie: 'Poulie',
  'barres-paralleles': 'Barres parallèles',
  halteres: 'Haltères',
  banc: 'Banc réglable',
  'barre-traction': 'Barre de traction',
  elastique: 'Élastique',
  'sac-a-dos': 'Sac à dos lesté',
  bouteilles: 'Bouteilles d’eau',
  chaise: 'Chaise stable',
  table: 'Table solide',
  serviette: 'Serviette',
} as const
export type Materiel = keyof typeof MATERIELS

/** Sans matériel de sport, on se sert de ce que l'on a chez soi : de quoi tirer et se lester. */
const OBJETS_DU_QUOTIDIEN = ['sac-a-dos', 'bouteilles', 'chaise', 'table', 'serviette'] as const satisfies readonly Materiel[]

/** Le matériel sur lequel on peut compter dans chaque Lieu d'entraînement. */
export const MATERIEL_DU_LIEU: Readonly<Record<LieuEntrainement, readonly Materiel[]>> = {
  'salle-complete': [
    'barre',
    'machine',
    'poulie',
    'barres-paralleles',
    'halteres',
    'banc',
    'barre-traction',
    'elastique',
  ],
  'maison-equipee': ['halteres', 'banc', 'barre-traction', 'elastique', ...OBJETS_DU_QUOTIDIEN],
  'poids-du-corps': OBJETS_DU_QUOTIDIEN,
}

export interface Exercice {
  nom: string
  mouvement: IdMouvement
  /** Tout ce qu'il faut pour le faire ; vide quand le sol suffit. */
  materiel: readonly Materiel[]
  /** Les consignes clés, une phrase chacune, dans l'ordre de l'exécution. */
  consignes: readonly string[]
  /** Se fait un côté après l'autre : les répétitions comptent pour chaque côté. */
  parCote?: true
}

export function estFaisable(id: IdExercice, lieu: LieuEntrainement): boolean {
  return EXERCICES[id].materiel.every((m) => MATERIEL_DU_LIEU[lieu].includes(m))
}

/** Les exercices d'un mouvement faisables dans ce Lieu d'entraînement, par ordre de préférence. */
export function exercicesDuMouvement(mouvement: IdMouvement, lieu: LieuEntrainement): IdExercice[] {
  return (Object.keys(EXERCICES) as IdExercice[]).filter(
    (id) => EXERCICES[id].mouvement === mouvement && estFaisable(id, lieu),
  )
}

/**
 * Les Variantes d'un exercice dans ce Lieu d'entraînement. Celles qui
 * partagent le moins de matériel avec lui viennent en premier : on en cherche
 * une le plus souvent parce que ce matériel est pris.
 */
export function variantes(id: IdExercice, lieu: LieuEntrainement): IdExercice[] {
  const { mouvement, materiel } = EXERCICES[id]
  const enCommun = (autre: IdExercice) => EXERCICES[autre].materiel.filter((m) => materiel.includes(m)).length
  return exercicesDuMouvement(mouvement, lieu)
    .filter((autre) => autre !== id)
    .sort((a, b) => enCommun(a) - enCommun(b))
}

/** Une recherche de démonstrations en vidéo : un lien à ouvrir, rien n'est intégré à l'app. */
export function lienRechercheVideo(id: IdExercice): string {
  const recherche = new URLSearchParams({ search_query: `${EXERCICES[id].nom} musculation technique` })
  return `https://www.youtube.com/results?${recherche}`
}
