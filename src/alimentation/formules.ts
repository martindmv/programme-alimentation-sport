/**
 * Catalogue des Formules par défaut, sans cuisine. Le Profil retient celles
 * que l'on aime (Formules préférées) par leur identifiant : on ne change donc
 * jamais l'identifiant d'une Formule publiée.
 *
 * Le goûter et les collations puisent dans les mêmes Formules (« collation »).
 * Les ingrédients et les quantités ajustables viendront avec #7.
 */
export type MomentFormule = 'petit-dej' | 'collation'

export interface FormuleCatalogue {
  id: string
  moment: MomentFormule
  nom: string
}

export const FORMULES: readonly FormuleCatalogue[] = [
  { id: 'tartines-fromage', moment: 'petit-dej', nom: 'Tartines de fromage' },
  { id: 'tartines-sucrees', moment: 'petit-dej', nom: 'Petites tartines de pâte à tartiner ou de confiture' },
  { id: 'crunchy-lait', moment: 'petit-dej', nom: 'Bol de crunchy et lait' },
  { id: 'avoine-banane-cacahuete', moment: 'petit-dej', nom: 'Flocons d’avoine, lait, banane et beurre de cacahuète' },
  { id: 'skyr-fruit', moment: 'collation', nom: 'Skyr et fruit' },
  { id: 'tartines-cacahuete', moment: 'collation', nom: 'Tartines de beurre de cacahuète' },
  { id: 'fruit-sec', moment: 'collation', nom: 'Fruit sec' },
  { id: 'lait-banane', moment: 'collation', nom: 'Verre de lait et banane' },
]

export function formulesDuMoment(moment: MomentFormule): readonly FormuleCatalogue[] {
  return FORMULES.filter((f) => f.moment === moment)
}
