import type { Base } from './base'
import { MAGASIN_REGLAGES } from './schema'
import { REGLAGE_DERNIER_EXPORT } from './reglages'

/**
 * Sauvegarde : l'export JSON de toutes les données de l'appareil.
 * C'est la seule façon de récupérer ses données si l'appareil est effacé (ADR 0001).
 *
 * Le format est générique : chaque magasin de la base est exporté, y compris
 * ceux qu'ajouteront les migrations futures, sans rien changer ici.
 */
export const FORMAT_SAUVEGARDE = 'programme-alimentation-sport'
export const VERSION_FORMAT = 1

/** Un enregistrement d'un magasin ; `cle` n'est présente que si la clé est hors de la valeur. */
export interface Entree {
  cle?: IDBValidKey
  valeur: unknown
}

export interface Sauvegarde {
  format: typeof FORMAT_SAUVEGARDE
  versionFormat: typeof VERSION_FORMAT
  /** Version de la base au moment de l'export (nombre de migrations appliquées). */
  versionSchema: number
  /** Date et heure de l'export, en ISO 8601. */
  exporteLe: string
  magasins: Record<string, Entree[]>
}

/** Erreur dont le message, en français, peut être montré tel quel à l'utilisateur. */
export class ErreurSauvegarde extends Error {
  override name = 'ErreurSauvegarde'
}

export async function exporter(db: Base, maintenant: Date = new Date()): Promise<Sauvegarde> {
  const noms = [...db.objectStoreNames]
  const magasins: Record<string, Entree[]> = {}
  if (noms.length > 0) {
    const tx = db.transaction(noms, 'readonly')
    for (const nom of noms) {
      const magasin = tx.objectStore(nom)
      const cleHorsValeur = magasin.keyPath === null
      const entrees: Entree[] = []
      for (let curseur = await magasin.openCursor(); curseur; curseur = await curseur.continue()) {
        verifierSerialisable(curseur.value, nom)
        if (cleHorsValeur) verifierSerialisable(curseur.key, nom)
        entrees.push(cleHorsValeur ? { cle: curseur.key, valeur: curseur.value } : { valeur: curseur.value })
      }
      magasins[nom] = entrees
    }
    await tx.done
  }
  return {
    format: FORMAT_SAUVEGARDE,
    versionFormat: VERSION_FORMAT,
    versionSchema: db.version,
    exporteLe: maintenant.toISOString(),
    magasins,
  }
}

/** Nom du fichier proposé à l'export, ex. « programme-sauvegarde-2026-12-14.json ». */
export function nomFichierSauvegarde(sauvegarde: Sauvegarde): string {
  return `programme-sauvegarde-${sauvegarde.exporteLe.slice(0, 10)}.json`
}

export function serialiser(sauvegarde: Sauvegarde): string {
  return JSON.stringify(sauvegarde, null, 2)
}

/**
 * Lit le contenu d'un fichier de sauvegarde et vérifie qu'il est restaurable
 * dans une base de version `versionSchema`. Ne touche pas à la base.
 */
export function lireSauvegarde(texte: string, versionSchema: number): Sauvegarde {
  let donnees: unknown
  try {
    donnees = JSON.parse(texte)
  } catch {
    throw new ErreurSauvegarde('Ce fichier n’est pas une sauvegarde valide (JSON illisible).')
  }
  if (!estObjet(donnees) || donnees.format !== FORMAT_SAUVEGARDE) {
    throw new ErreurSauvegarde('Ce fichier n’est pas une sauvegarde de l’app.')
  }
  if (donnees.versionFormat !== VERSION_FORMAT) {
    throw new ErreurSauvegarde('Format de sauvegarde inconnu. Mettez l’app à jour puis réessayez.')
  }
  const { versionSchema: versionFichier, exporteLe, magasins } = donnees
  if (typeof versionFichier !== 'number' || !Number.isInteger(versionFichier) || versionFichier < 1) {
    throw new ErreurSauvegarde('Sauvegarde corrompue : version des données invalide.')
  }
  if (versionFichier > versionSchema) {
    throw new ErreurSauvegarde(
      'Cette sauvegarde vient d’une version plus récente de l’app. Mettez l’app à jour puis réessayez.',
    )
  }
  if (typeof exporteLe !== 'string' || Number.isNaN(Date.parse(exporteLe))) {
    throw new ErreurSauvegarde('Sauvegarde corrompue : date d’export invalide.')
  }
  if (!estObjet(magasins)) {
    throw new ErreurSauvegarde('Sauvegarde corrompue : données absentes.')
  }
  for (const [nom, entrees] of Object.entries(magasins)) {
    if (!Array.isArray(entrees) || !entrees.every((e) => estObjet(e) && 'valeur' in e)) {
      throw new ErreurSauvegarde(`Sauvegarde corrompue : données « ${nom} » illisibles.`)
    }
  }
  return donnees as unknown as Sauvegarde
}

/**
 * Remplace toutes les données de l'appareil par celles de la sauvegarde.
 * Tout ou rien : en cas d'échec, les données d'avant restent intactes.
 * Le dernier export devient la date de la sauvegarde restaurée.
 */
export async function restaurer(db: Base, sauvegarde: Sauvegarde): Promise<void> {
  const noms = [...db.objectStoreNames]
  for (const nom of Object.keys(sauvegarde.magasins)) {
    if (!noms.includes(nom)) {
      throw new ErreurSauvegarde(`Sauvegarde incompatible : données « ${nom} » inconnues de cette version de l’app.`)
    }
  }
  if (noms.length === 0) return

  const tx = db.transaction(noms, 'readwrite')
  const operations: Promise<unknown>[] = []
  try {
    for (const nom of noms) {
      const magasin = tx.objectStore(nom)
      operations.push(magasin.clear())
      const cleHorsValeur = magasin.keyPath === null
      for (const { cle, valeur } of sauvegarde.magasins[nom] ?? []) {
        operations.push(cleHorsValeur ? magasin.put(valeur, cle) : magasin.put(valeur))
      }
    }
    if (noms.includes(MAGASIN_REGLAGES)) {
      operations.push(tx.objectStore(MAGASIN_REGLAGES).put(sauvegarde.exporteLe, REGLAGE_DERNIER_EXPORT))
    }
    await Promise.all([...operations, tx.done])
  } catch (cause) {
    // L'annulation fait échouer toutes les écritures en cours : leur échec est attendu.
    for (const operation of [...operations, tx.done]) operation.catch(() => {})
    try {
      tx.abort()
    } catch {
      // déjà annulée par l'échec d'une écriture
    }
    throw new ErreurSauvegarde('La restauration a échoué ; les données de l’appareil n’ont pas été modifiées.', {
      cause,
    })
  }
}

function estObjet(valeur: unknown): valeur is Record<string, unknown> {
  return typeof valeur === 'object' && valeur !== null && !Array.isArray(valeur)
}

/** Garde-fou : refuse d'exporter une valeur qu'un aller-retour JSON altérerait. */
function verifierSerialisable(valeur: unknown, magasin: string): void {
  if (valeur === null || typeof valeur === 'string' || typeof valeur === 'boolean') return
  if (typeof valeur === 'number') {
    if (Number.isFinite(valeur)) return
  } else if (Array.isArray(valeur)) {
    for (const element of valeur) verifierSerialisable(element, magasin)
    return
  } else if (typeof valeur === 'object' && Object.getPrototypeOf(valeur) === Object.prototype) {
    for (const element of Object.values(valeur)) {
      if (element !== undefined) verifierSerialisable(element, magasin)
    }
    return
  }
  throw new ErreurSauvegarde(`Donnée non exportable dans « ${magasin} » : ${String(valeur)}.`)
}
