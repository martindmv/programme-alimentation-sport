import type { IDBPObjectStore } from 'idb'
import type { Migration } from './base'

/**
 * Magasins de la base. Chaque issue qui a besoin de persister des données
 * ajoute ses magasins par une nouvelle migration en fin de liste.
 *
 * Règle : tout ce qui est stocké doit survivre à un aller-retour JSON
 * (dates en chaînes ISO, pas de Date, Map, Set ni Blob), sinon l'export
 * ne restaurerait pas les données à l'identique.
 */
export const MAGASIN_REGLAGES = 'reglages'
export const MAGASIN_PROFIL = 'profil'
export const MAGASIN_MENUS = 'menus'
export const MAGASIN_REPAS_HORS_PLAN = 'repasHorsPlan'
export const MAGASIN_ARTICLES_COCHES = 'articlesCoches'
export const MAGASIN_SEANCES = 'seances'
export const MAGASIN_SPORTS_DECLARES = 'sportsDeclares'
export const MAGASIN_REPAS_MANGES = 'repasManges'
export const MAGASIN_CUISSONS = 'cuissons'
export const MAGASIN_PESEES = 'pesees'
export const MAGASIN_BILANS = 'bilans'
export const MAGASIN_RESERVE = 'reserve'
export const MAGASIN_MENSURATIONS = 'mensurations'

export const MIGRATIONS: readonly Migration[] = [
  // v1 : réglages de l'app, en clé-valeur (clé hors ligne).
  (db) => {
    db.createObjectStore(MAGASIN_REGLAGES)
  },
  // v2 : le Profil, seul enregistrement du magasin (clé hors ligne, voir stockage/profil.ts).
  (db) => {
    db.createObjectStore(MAGASIN_PROFIL)
  },
  // v3 : l'étiquette d'Exclusion « épicé » devient « pimenté » : elle a toujours visé le piquant, pas les épices.
  (_db, tx) => {
    void renommerEtiquetteExclusion(tx.objectStore(MAGASIN_PROFIL), 'épicé', 'pimenté')
  },
  // v4 : les Menus de la semaine, par jour des courses, et les Repas hors plan déclarés, par jour et moment.
  (db) => {
    db.createObjectStore(MAGASIN_MENUS, { keyPath: 'dateCourses' })
    db.createObjectStore(MAGASIN_REPAS_HORS_PLAN, { keyPath: ['date', 'moment'] })
  },
  // v5 : les articles cochés dans les Listes de courses, par jour des courses et ingrédient.
  (db) => {
    db.createObjectStore(MAGASIN_ARTICLES_COCHES, { keyPath: ['dateCourses', 'ingredient'] })
  },
  // v6 : les Séances suivies, en cours et terminées, par instant de début.
  (db) => {
    db.createObjectStore(MAGASIN_SEANCES, { keyPath: 'debut' })
  },
  // v7 : les Sports annexes déclarés, par jour et nom du sport.
  (db) => {
    db.createObjectStore(MAGASIN_SPORTS_DECLARES, { keyPath: ['jour', 'sport'] })
  },
  // v8 : le suivi du quotidien : repas mangés, par jour et repas ; Batchs cuisinés, par jour des courses et Recette ; Pesées, par jour.
  (db) => {
    db.createObjectStore(MAGASIN_REPAS_MANGES, { keyPath: ['date', 'id'] })
    db.createObjectStore(MAGASIN_CUISSONS, { keyPath: ['dateCourses', 'recette'] })
    db.createObjectStore(MAGASIN_PESEES, { keyPath: 'jour' })
  },
  // v9 : les Bilans faits, par jour.
  (db) => {
    db.createObjectStore(MAGASIN_BILANS, { keyPath: 'jour' })
  },
  // v10 : les lots de portions mises en Réserve, par identifiant.
  (db) => {
    db.createObjectStore(MAGASIN_RESERVE, { keyPath: 'id' })
  },
  // v11 : les relevés de Mensurations, par jour.
  (db) => {
    db.createObjectStore(MAGASIN_MENSURATIONS, { keyPath: 'jour' })
  },
]

export const VERSION_SCHEMA = MIGRATIONS.length

/**
 * Renomme une étiquette d'Exclusion dans les Profils du magasin. Si le Profil
 * exclut déjà la nouvelle, l'ancienne est simplement retirée : un doublon
 * rendrait le Profil invalide, donc illisible.
 * Volontairement sans dépendance au code du Profil : une migration publiée ne change plus.
 */
async function renommerEtiquetteExclusion(
  magasin: IDBPObjectStore<unknown, string[], typeof MAGASIN_PROFIL, 'versionchange'>,
  ancienne: string,
  nouvelle: string,
): Promise<void> {
  const estEtiquette = (e: unknown, valeur: string) =>
    typeof e === 'object' && e !== null && 'type' in e && e.type === 'etiquette' && 'valeur' in e && e.valeur === valeur
  for (let curseur = await magasin.openCursor(); curseur; curseur = await curseur.continue()) {
    const profil: unknown = curseur.value
    if (typeof profil !== 'object' || profil === null || !('exclusions' in profil) || !Array.isArray(profil.exclusions)) continue
    const exclusions: unknown[] = profil.exclusions
    if (!exclusions.some((e) => estEtiquette(e, ancienne))) continue
    const dejaExclue = exclusions.some((e) => estEtiquette(e, nouvelle))
    const renommees = dejaExclue
      ? exclusions.filter((e) => !estEtiquette(e, ancienne))
      : exclusions.map((e) => (estEtiquette(e, ancienne) ? { type: 'etiquette', valeur: nouvelle } : e))
    await curseur.update({ ...profil, exclusions: renommees })
  }
}
