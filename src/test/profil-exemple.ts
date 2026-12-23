import type { Profil } from '../profil/profil'

/** Un Profil complet et valide, pour les tests. */
export function profilExemple(): Profil {
  return {
    tailleCm: 180,
    poidsKg: 71.5,
    age: 29,
    sexe: 'homme',
    lieuEntrainement: 'salle-complete',
    seancesParSemaine: 3,
    niveau: 'debutant',
    sportsAnnexes: [
      { nom: 'foot', parSemaine: 0.75 },
      { nom: 'tennis', parSemaine: 1 },
    ],
    exclusions: [
      { type: 'etiquette', valeur: 'pimenté' },
      { type: 'etiquette', valeur: 'wrap' },
    ],
    limitesDeFrequence: [
      { ingredient: 'bœuf', batchs: 1, semaines: 2 },
      { ingredient: 'thon', batchs: 1, semaines: 2 },
    ],
    tempsActifMaxMin: 45,
    jourDesCourses: 'samedi',
    congelateur: true,
    formulesPreferees: ['tartines-fromage', 'avoine-banane-cacahuete', 'skyr-fruit', 'lait-banane'],
    modifieLe: '2026-12-22T10:00:00.000Z',
  }
}
