import { estIdIngredient, type IdIngredient } from '../alimentation/catalogue-ingredients'
import { estJourIso, type JourIso } from '../dates'
import type { Base } from './base'
import { MAGASIN_ARTICLES_COCHES } from './schema'

/** Un article coché dans la Liste de courses de ce jour des courses. */
export interface ArticleCoche {
  dateCourses: JourIso
  ingredient: IdIngredient
}

/** Les articles cochés de toutes les Listes de courses ; les illisibles sont ignorés. */
export async function lireArticlesCoches(db: Base): Promise<ArticleCoche[]> {
  return (await db.getAll(MAGASIN_ARTICLES_COCHES)).filter(estArticleCoche)
}

/** Coche ou décoche un article. Chacun a son enregistrement : cocher vite plusieurs articles n'en perd aucun. */
export async function cocherArticle(db: Base, { dateCourses, ingredient }: ArticleCoche, coche: boolean): Promise<void> {
  if (coche) await db.put(MAGASIN_ARTICLES_COCHES, { dateCourses, ingredient })
  else await db.delete(MAGASIN_ARTICLES_COCHES, [dateCourses, ingredient])
}

function estArticleCoche(valeur: unknown): valeur is ArticleCoche {
  if (typeof valeur !== 'object' || valeur === null) return false
  const { dateCourses, ingredient } = valeur as Record<string, unknown>
  return estJourIso(dateCourses) && typeof ingredient === 'string' && estIdIngredient(ingredient)
}
