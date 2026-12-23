import { describe, expect, it } from 'vitest'
import { profilExemple } from '../test/profil-exemple'
import { lireNombre, normaliserNom, reponsesInitiales, type Reponses } from './profil'
import { QUESTIONS, finaliserProfil, premiereQuestionIncomplete, question, verifierProfil } from './questions'

describe('Questionnaire initial', () => {
  it('pose une question par champ, sans champ budget', () => {
    const champs = Object.keys(profilExemple()).filter((c) => c !== 'modifieLe')
    expect(champs).not.toContain('budget')
    expect(QUESTIONS.map((q) => q.id)).toEqual([
      'taille',
      'poids',
      'age',
      'sexe',
      'lieu',
      'seances',
      'niveau',
      'sports',
      'exclusions',
      'limites',
      'tempsActif',
      'jourCourses',
      'congelateur',
      'petitDej',
      'collations',
    ])
  })

  it('part du samedi comme jour des courses et de toutes les Formules', () => {
    const reponses = reponsesInitiales()
    expect(reponses.jourDesCourses).toBe('samedi')
    expect(question('petitDej').erreur(reponses)).toBeNull()
    expect(question('collations').erreur(reponses)).toBeNull()
    expect(premiereQuestionIncomplete(reponses)?.id).toBe('taille')
  })

  it('accepte des réponses vides pour les Sports annexes, Exclusions et Limites de fréquence', () => {
    const reponses = reponsesInitiales()
    expect(question('sports').erreur(reponses)).toBeNull()
    expect(question('exclusions').erreur(reponses)).toBeNull()
    expect(question('limites').erreur(reponses)).toBeNull()
  })

  it.each<[string, Reponses, string]>([
    ['une taille hors bornes', { tailleCm: 300 }, 'taille'],
    ['une taille décimale', { tailleCm: 180.5 }, 'taille'],
    ['un âge absent', {}, 'age'],
    ['5 à 6 Séances', { seancesParSemaine: 6 as never }, 'seances'],
    ['un Sport annexe sans nom', { sportsAnnexes: [{ nom: ' ', parSemaine: 1 }] }, 'sports'],
    ['une fréquence inconnue', { sportsAnnexes: [{ nom: 'foot', parSemaine: 0.6 }] }, 'sports'],
    ['un Sport annexe en double', { sportsAnnexes: [{ nom: 'foot', parSemaine: 1 }, { nom: 'foot', parSemaine: 2 }] }, 'sports'],
    ['une Exclusion en double', { exclusions: [{ type: 'etiquette', valeur: 'wrap' }, { type: 'etiquette', valeur: 'wrap' }] }, 'exclusions'],
    ['une Limite de fréquence à 0 Batch', { limitesDeFrequence: [{ ingredient: 'bœuf', batchs: 0, semaines: 2 }] }, 'limites'],
    ['aucune Formule de petit-déjeuner', { formulesPreferees: ['skyr-fruit'] }, 'petitDej'],
    ['aucune Formule de collation', { formulesPreferees: ['tartines-fromage'] }, 'collations'],
    ['une Formule inconnue', { formulesPreferees: ['tartines-fromage', 'skyr-fruit', 'poignee-de-noix'] }, 'collations'],
  ])('refuse %s', (_cas, reponses, id) => {
    expect(question(id as never).erreur(reponses)).not.toBeNull()
  })

  it('résume les réponses pour les Réglages', () => {
    const profil = profilExemple()
    const resumes = Object.fromEntries(QUESTIONS.map((q) => [q.id, q.resume(profil)]))
    expect(resumes).toMatchObject({
      poids: '71,5 kg',
      sports: 'Foot (toutes les 1 à 2 semaines), Tennis (1 fois par semaine)',
      exclusions: 'Étiquettes : pimenté, wrap',
      limites: 'Bœuf : 1 Batch toutes les 2 semaines ; thon : 1 Batch toutes les 2 semaines',
      jourCourses: 'Samedi',
      congelateur: 'Oui',
      petitDej: 'Tartines de fromage, Flocons d’avoine, lait, banane et beurre de cacahuète',
    })
  })
})

describe('Profil', () => {
  it('se construit à partir de réponses complètes, daté en ISO', () => {
    const { modifieLe: _, ...reponses } = profilExemple()
    const profil = finaliserProfil(reponses, new Date('2026-12-22T12:00:00Z'))
    expect(profil).toEqual({ ...profilExemple(), modifieLe: '2026-12-22T12:00:00.000Z' })
  })

  it('ne se construit pas à partir de réponses incomplètes', () => {
    expect(() => finaliserProfil(reponsesInitiales())).toThrow()
  })

  it('survit à un aller-retour JSON', () => {
    const profil = profilExemple()
    expect(verifierProfil(JSON.parse(JSON.stringify(profil)))).toEqual(profil)
  })

  it.each([
    ['rien', undefined],
    ['un tableau', []],
    ['un Profil sans date de modification', { ...profilExemple(), modifieLe: undefined }],
    ['un Profil incomplet', { ...profilExemple(), sexe: undefined }],
  ])('n’est pas reconnu dans %s', (_cas, valeur) => {
    expect(verifierProfil(valeur)).toBeUndefined()
  })
})

describe('saisie', () => {
  it.each([
    ['72,5', 72.5],
    [' 180 ', 180],
    ['72.5', 72.5],
    ['', undefined],
    ['72,', undefined],
    ['-3', undefined],
    ['abc', undefined],
  ])('lit « %s »', (texte, attendu) => {
    expect(lireNombre(texte)).toBe(attendu)
  })

  it('normalise les noms saisis', () => {
    expect(normaliserNom('  Bœuf   haché ')).toBe('bœuf haché')
  })
})
