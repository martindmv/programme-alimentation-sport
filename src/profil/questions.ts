import { FORMULES, formulesDuMoment, type MomentFormule } from '../alimentation/formules'
import {
  BORNES,
  FREQUENCES_SPORT,
  JOURS,
  LIEUX_ENTRAINEMENT,
  NIVEAUX,
  SEANCES_PAR_SEMAINE,
  SEXES,
  libelleFrequenceSport,
  libelleLimite,
  majuscule,
  type Profil,
  type Reponses,
} from './profil'

/**
 * Les questions du Questionnaire initial, une par écran, dans l'ordre.
 * Chaque question sait valider sa réponse et la résumer : c'est aussi la
 * validation d'un Profil complet (lu en base ou importé), qui doit passer
 * toutes les questions.
 */
export type IdQuestion =
  | 'taille'
  | 'poids'
  | 'age'
  | 'sexe'
  | 'lieu'
  | 'seances'
  | 'niveau'
  | 'sports'
  | 'exclusions'
  | 'limites'
  | 'tempsActif'
  | 'jourCourses'
  | 'congelateur'
  | 'petitDej'
  | 'collations'

export interface Question {
  id: IdQuestion
  /** Libellé court, pour le résumé du Profil dans les Réglages. */
  libelle: string
  /** La question posée. */
  titre: string
  aide?: string
  /** Message à montrer si la réponse est absente ou invalide, sinon null. */
  erreur(reponses: Reponses): string | null
  resume(profil: Profil): string
}

export const QUESTIONS: readonly Question[] = [
  {
    id: 'taille',
    libelle: 'Taille',
    titre: 'Quelle est votre taille ?',
    erreur: (r) => erreurNombre(r.tailleCm, BORNES.tailleCm, 'une taille', 'cm', true),
    resume: (p) => `${p.tailleCm} cm`,
  },
  {
    id: 'poids',
    libelle: 'Poids',
    titre: 'Quel est votre poids ?',
    aide: 'Le matin, à jeun, si possible. Les Pesées suivantes affineront le suivi.',
    erreur: (r) => erreurNombre(r.poidsKg, BORNES.poidsKg, 'un poids', 'kg', false),
    resume: (p) => `${formaterNombre(p.poidsKg)} kg`,
  },
  {
    id: 'age',
    libelle: 'Âge',
    titre: 'Quel âge avez-vous ?',
    erreur: (r) => erreurNombre(r.age, BORNES.age, 'un âge', 'ans', true),
    resume: (p) => `${p.age} ans`,
  },
  {
    id: 'sexe',
    libelle: 'Sexe',
    titre: 'Quel est votre sexe ?',
    aide: 'Il entre dans le calcul du métabolisme de base.',
    erreur: (r) => (estCle(r.sexe, SEXES) ? null : 'Choisissez une réponse.'),
    resume: (p) => SEXES[p.sexe],
  },
  {
    id: 'lieu',
    libelle: 'Lieu d’entraînement',
    titre: 'Où allez-vous vous entraîner ?',
    aide: 'Le matériel disponible détermine les exercices proposés.',
    erreur: (r) => (estCle(r.lieuEntrainement, LIEUX_ENTRAINEMENT) ? null : 'Choisissez un Lieu d’entraînement.'),
    resume: (p) => LIEUX_ENTRAINEMENT[p.lieuEntrainement],
  },
  {
    id: 'seances',
    libelle: 'Séances par semaine',
    titre: 'Combien de Séances par semaine ?',
    aide: 'Environ 60 minutes chacune, échauffement compris.',
    erreur: (r) =>
      (SEANCES_PAR_SEMAINE as readonly unknown[]).includes(r.seancesParSemaine)
        ? null
        : 'Choisissez entre 2 et 5 Séances.',
    resume: (p) => `${p.seancesParSemaine} par semaine`,
  },
  {
    id: 'niveau',
    libelle: 'Niveau',
    titre: 'Quel est votre niveau en musculation ?',
    erreur: (r) => (estCle(r.niveau, NIVEAUX) ? null : 'Choisissez un niveau.'),
    resume: (p) => NIVEAUX[p.niveau],
  },
  {
    id: 'sports',
    libelle: 'Sports annexes',
    titre: 'Pratiquez-vous d’autres sports ?',
    aide: 'Les Sports annexes habituels et leur fréquence approximative. Les jours exacts se déclareront au fil de l’eau.',
    erreur: (r) => {
      const sports = r.sportsAnnexes
      if (!Array.isArray(sports)) return 'Réponse invalide.'
      if (!sports.every((s) => estObjet(s) && nomValide(s.nom) && FREQUENCES_SPORT.some((f) => f.parSemaine === s.parSemaine))) {
        return 'Chaque Sport annexe a besoin d’un nom et d’une fréquence.'
      }
      return sansDoublon(sports.map((s) => s.nom)) ? null : 'Ce Sport annexe est déjà dans la liste.'
    },
    resume: (p) =>
      p.sportsAnnexes.length === 0
        ? 'Aucun'
        : p.sportsAnnexes.map((s) => `${majuscule(s.nom)} (${libelleFrequenceSport(s.parSemaine)})`).join(', '),
  },
  {
    id: 'exclusions',
    libelle: 'Exclusions',
    titre: 'Que ne voulez-vous jamais manger ?',
    aide: 'Une Exclusion écarte définitivement les Recettes qui contiennent un ingrédient, ou qui portent une étiquette (pimenté, wrap…).',
    erreur: (r) => {
      const exclusions = r.exclusions
      if (!Array.isArray(exclusions)) return 'Réponse invalide.'
      if (!exclusions.every((e) => estObjet(e) && (e.type === 'ingredient' || e.type === 'etiquette') && nomValide(e.valeur))) {
        return 'Chaque Exclusion a besoin d’un nom.'
      }
      return sansDoublon(exclusions.map((e) => `${e.type}:${e.valeur}`)) ? null : 'Cette Exclusion est déjà dans la liste.'
    },
    resume: (p) => {
      const etiquettes = p.exclusions.filter((e) => e.type === 'etiquette').map((e) => e.valeur)
      const ingredients = p.exclusions.filter((e) => e.type === 'ingredient').map((e) => e.valeur)
      const parties = [
        etiquettes.length > 0 && `étiquettes : ${etiquettes.join(', ')}`,
        ingredients.length > 0 && `ingrédients : ${ingredients.join(', ')}`,
      ].filter((x): x is string => typeof x === 'string')
      return parties.length === 0 ? 'Aucune' : majuscule(parties.join(' ; '))
    },
  },
  {
    id: 'limites',
    libelle: 'Limites de fréquence',
    titre: 'Des ingrédients à limiter ?',
    aide: 'Une Limite de fréquence plafonne un ingrédient dans les Menus de la semaine, sans l’exclure (ex. bœuf : 1 Batch toutes les 2 semaines).',
    erreur: (r) => {
      const limites = r.limitesDeFrequence
      if (!Array.isArray(limites)) return 'Réponse invalide.'
      const valide = limites.every(
        (l) =>
          estObjet(l) &&
          nomValide(l.ingredient) &&
          entierEntre(l.batchs, BORNES.batchs) &&
          entierEntre(l.semaines, BORNES.semaines),
      )
      if (!valide) return 'Chaque Limite de fréquence a besoin d’un ingrédient, d’un nombre de Batchs et d’une période.'
      return sansDoublon(limites.map((l) => l.ingredient)) ? null : 'Cet ingrédient a déjà une Limite de fréquence.'
    },
    resume: (p) =>
      p.limitesDeFrequence.length === 0
        ? 'Aucune'
        : majuscule(p.limitesDeFrequence.map((l) => `${l.ingredient} : ${libelleLimite(l)}`).join(' ; ')),
  },
  {
    id: 'tempsActif',
    libelle: 'Temps actif max',
    titre: 'Combien de temps au plus voulez-vous passer en cuisine pour un Batch ?',
    aide: 'C’est le Temps actif : la cuisson passive (four, mijotage sans surveillance) n’en fait pas partie.',
    erreur: (r) =>
      entierEntre(r.tempsActifMaxMin, BORNES.tempsActifMaxMin) ? null : 'Choisissez un Temps actif max.',
    resume: (p) => `${p.tempsActifMaxMin} min`,
  },
  {
    id: 'jourCourses',
    libelle: 'Jour des courses',
    titre: 'Quel jour faites-vous les courses ?',
    aide: 'Le Menu de la semaine sera proposé ce jour-là, et le premier Batch cuisiné le jour même.',
    erreur: (r) => (estCle(r.jourDesCourses, JOURS) ? null : 'Choisissez un jour.'),
    resume: (p) => JOURS[p.jourDesCourses],
  },
  {
    id: 'congelateur',
    libelle: 'Congélateur',
    titre: 'Avez-vous un congélateur ?',
    aide: 'Il permet de garder une Réserve de portions de Batch surgelées.',
    erreur: (r) => (typeof r.congelateur === 'boolean' ? null : 'Choisissez une réponse.'),
    resume: (p) => (p.congelateur ? 'Oui' : 'Non'),
  },
  questionFormules('petitDej', 'petit-dej', 'Petit-déjeuner', 'Quels petits-déjeuners aimez-vous ?'),
  questionFormules('collations', 'collation', 'Goûter et collations', 'Quels goûters et collations aimez-vous ?'),
]

export function question(id: IdQuestion): Question {
  return QUESTIONS.find((q) => q.id === id)!
}

/** Le Profil, si la valeur en est un valide ; undefined sinon. */
export function verifierProfil(valeur: unknown): Profil | undefined {
  if (!estObjet(valeur)) return undefined
  if (typeof valeur.modifieLe !== 'string' || Number.isNaN(Date.parse(valeur.modifieLe))) return undefined
  if (valeur.ajustementKcal !== undefined && !Number.isFinite(valeur.ajustementKcal)) return undefined
  if (!sansErreur(valeur as Reponses)) return undefined
  return valeur as unknown as Profil
}

/** Construit le Profil à partir de réponses complètes ; lève une erreur sinon. */
export function finaliserProfil(reponses: Reponses, maintenant: Date = new Date()): Profil {
  const profil = verifierProfil({ ...reponses, modifieLe: maintenant.toISOString() })
  if (!profil) throw new Error('Réponses incomplètes : le Profil ne peut pas être enregistré.')
  return profil
}

/** La première question sans réponse valide, s'il y en a une. */
export function premiereQuestionIncomplete(reponses: Reponses): Question | undefined {
  return QUESTIONS.find((q) => q.erreur(reponses) !== null)
}

function sansErreur(reponses: Reponses): boolean {
  return premiereQuestionIncomplete(reponses) === undefined
}

function questionFormules(id: IdQuestion, moment: MomentFormule, libelle: string, titre: string): Question {
  const duMoment = new Set(formulesDuMoment(moment).map((f) => f.id))
  return {
    id,
    libelle,
    titre,
    aide: 'Ces Formules, sans cuisine, alterneront ; leurs quantités s’ajusteront pour atteindre l’Objectif nutritionnel.',
    erreur: (r) => {
      const ids = r.formulesPreferees
      if (!Array.isArray(ids) || !ids.every((x) => FORMULES.some((f) => f.id === x)) || !sansDoublon(ids)) {
        return 'Réponse invalide.'
      }
      return ids.some((x) => duMoment.has(x)) ? null : 'Choisissez au moins une Formule.'
    },
    resume: (p) =>
      FORMULES.filter((f) => duMoment.has(f.id) && p.formulesPreferees.includes(f.id))
        .map((f) => f.nom)
        .join(', '),
  }
}

function erreurNombre(
  valeur: unknown,
  { min, max }: { min: number; max: number },
  quoi: string,
  unite: string,
  entier: boolean,
): string | null {
  const valide =
    typeof valeur === 'number' && Number.isFinite(valeur) && valeur >= min && valeur <= max && (!entier || Number.isInteger(valeur))
  return valide ? null : `Indiquez ${quoi} entre ${min} et ${max} ${unite}${entier ? ', sans décimale' : ''}.`
}

function entierEntre(valeur: unknown, { min, max }: { min: number; max: number }): boolean {
  return typeof valeur === 'number' && Number.isInteger(valeur) && valeur >= min && valeur <= max
}

function estCle<T extends object>(valeur: unknown, options: T): valeur is keyof T {
  return typeof valeur === 'string' && Object.hasOwn(options, valeur)
}

function estObjet(valeur: unknown): valeur is Record<string, unknown> {
  return typeof valeur === 'object' && valeur !== null && !Array.isArray(valeur)
}

function nomValide(valeur: unknown): valeur is string {
  return typeof valeur === 'string' && valeur.trim() !== '' && valeur.length <= 60
}

function sansDoublon(valeurs: readonly unknown[]): boolean {
  return new Set(valeurs).size === valeurs.length
}

const nombreFr = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 })

function formaterNombre(n: number): string {
  return nombreFr.format(n)
}
