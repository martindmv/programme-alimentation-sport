import { FORMULES } from '../alimentation/formules'

/**
 * Profil : les caractéristiques à partir desquelles tout le plan est calculé.
 * Un seul Profil par appareil. Construit par le Questionnaire initial,
 * modifiable ensuite depuis les Réglages.
 *
 * Toutes les valeurs survivent à un aller-retour JSON (voir stockage/schema.ts).
 */

export const SEXES = { homme: 'Homme', femme: 'Femme' } as const
export type Sexe = keyof typeof SEXES

export const LIEUX_ENTRAINEMENT = {
  'salle-complete': 'Salle complète',
  'maison-equipee': 'Maison équipée',
  'poids-du-corps': 'Poids du corps',
} as const
export type LieuEntrainement = keyof typeof LIEUX_ENTRAINEMENT

export const NIVEAUX = { debutant: 'Débutant', intermediaire: 'Intermédiaire' } as const
export type Niveau = keyof typeof NIVEAUX

export const SEANCES_PAR_SEMAINE = [2, 3, 4, 5] as const
export type SeancesParSemaine = (typeof SEANCES_PAR_SEMAINE)[number]

export const JOURS = {
  lundi: 'Lundi',
  mardi: 'Mardi',
  mercredi: 'Mercredi',
  jeudi: 'Jeudi',
  vendredi: 'Vendredi',
  samedi: 'Samedi',
  dimanche: 'Dimanche',
} as const
export type Jour = keyof typeof JOURS

/**
 * Fréquences approximatives proposées pour un Sport annexe, en nombre moyen
 * de fois par semaine (ce dont a besoin le facteur d'activité).
 */
export const FREQUENCES_SPORT: readonly { parSemaine: number; libelle: string }[] = [
  { parSemaine: 3, libelle: '3 fois par semaine' },
  { parSemaine: 2, libelle: '2 fois par semaine' },
  { parSemaine: 1, libelle: '1 fois par semaine' },
  { parSemaine: 0.75, libelle: 'toutes les 1 à 2 semaines' },
  { parSemaine: 0.5, libelle: 'toutes les 2 semaines' },
  { parSemaine: 0.25, libelle: 'environ 1 fois par mois' },
]

export const TEMPS_ACTIF_PROPOSES = [20, 30, 45, 60, 90] as const

export const BORNES = {
  tailleCm: { min: 120, max: 230 },
  poidsKg: { min: 35, max: 250 },
  age: { min: 15, max: 100 },
  tempsActifMaxMin: { min: 10, max: 240 },
  /** Limite de fréquence : au plus `batchs` Batchs toutes les `semaines` semaines. */
  batchs: { min: 1, max: 3 },
  semaines: { min: 1, max: 8 },
} as const

export interface SportAnnexe {
  nom: string
  /** Nombre moyen de fois par semaine, parmi FREQUENCES_SPORT. */
  parSemaine: number
}

export type TypeExclusion = 'ingredient' | 'etiquette'

export interface Exclusion {
  type: TypeExclusion
  valeur: string
}

export interface LimiteDeFrequence {
  ingredient: string
  batchs: number
  semaines: number
}

export interface Profil {
  tailleCm: number
  poidsKg: number
  age: number
  sexe: Sexe
  lieuEntrainement: LieuEntrainement
  seancesParSemaine: SeancesParSemaine
  niveau: Niveau
  sportsAnnexes: SportAnnexe[]
  exclusions: Exclusion[]
  limitesDeFrequence: LimiteDeFrequence[]
  /** Temps actif max par Batch, en minutes ; la cuisson passive n'en fait pas partie. */
  tempsActifMaxMin: number
  jourDesCourses: Jour
  congelateur: boolean
  /** Identifiants de Formules du catalogue (alimentation/formules.ts). */
  formulesPreferees: string[]
  /**
   * Ce que les Bilans ont ajouté ou retiré à l'Objectif nutritionnel, en kcal
   * par jour ; absent avant le premier ajustement. Ce n'est pas une réponse :
   * rejouer le Questionnaire initial le garde.
   */
  ajustementKcal?: number
  /** Date et heure de la dernière modification par l'utilisateur, en ISO 8601 ; un Bilan n'y touche pas. */
  modifieLe: string
}

/** Les réponses en cours de saisie : un Profil incomplet. */
export type Reponses = Partial<Omit<Profil, 'modifieLe'>>

/** Réponses de départ du Questionnaire initial. */
export function reponsesInitiales(): Reponses {
  return {
    sportsAnnexes: [],
    exclusions: [],
    limitesDeFrequence: [],
    jourDesCourses: 'samedi',
    formulesPreferees: FORMULES.map((f) => f.id),
  }
}

/** Les réponses d'un Profil existant, pour rejouer le Questionnaire ou modifier une réponse. */
export function reponsesDuProfil({ modifieLe: _modifieLe, ...reponses }: Profil): Reponses {
  return reponses
}

/** « Bœuf  » → « bœuf » : les noms saisis sont comparés sans casse ni espaces superflus. */
export function normaliserNom(texte: string): string {
  return texte.trim().replace(/\s+/g, ' ').toLocaleLowerCase('fr-FR')
}

/** Lit un nombre saisi au clavier français (« 72,5 »). */
export function lireNombre(texte: string): number | undefined {
  const propre = texte.trim().replace(',', '.')
  if (propre === '' || !/^\d+(\.\d+)?$/.test(propre)) return undefined
  return Number(propre)
}

export function libelleFrequenceSport(parSemaine: number): string {
  return FREQUENCES_SPORT.find((f) => f.parSemaine === parSemaine)?.libelle ?? `${parSemaine} fois par semaine`
}

export function libelleLimite({ batchs, semaines }: LimiteDeFrequence): string {
  const quantite = `${batchs} Batch${batchs > 1 ? 's' : ''}`
  return semaines === 1 ? `${quantite} par semaine` : `${quantite} toutes les ${semaines} semaines`
}

/** « foot » → « Foot » */
export function majuscule(texte: string): string {
  return texte.charAt(0).toLocaleUpperCase('fr-FR') + texte.slice(1)
}
