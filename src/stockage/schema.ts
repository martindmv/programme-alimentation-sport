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

export const MIGRATIONS: readonly Migration[] = [
  // v1 : réglages de l'app, en clé-valeur (clé hors ligne).
  (db) => {
    db.createObjectStore(MAGASIN_REGLAGES)
  },
  // v2 : le Profil, seul enregistrement du magasin (clé hors ligne, voir stockage/profil.ts).
  (db) => {
    db.createObjectStore(MAGASIN_PROFIL)
  },
]

export const VERSION_SCHEMA = MIGRATIONS.length
