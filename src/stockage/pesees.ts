import { estJourIso } from '../dates'
import { noterPesee, type Bilan, type PeseeNotee, type Reference, type SuiviPoids } from '../profil/bilan'
import type { Pesee } from '../profil/pesees'
import { verifierProfil } from '../profil/questions'
import type { Base } from './base'
import { CLE_PROFIL } from './profil'
import { MAGASIN_BILANS, MAGASIN_PESEES, MAGASIN_PROFIL } from './schema'

/** Les Pesées et les Bilans, dans l'ordre des jours ; les enregistrements illisibles sont ignorés. */
export async function lireSuiviPoids(db: Base): Promise<SuiviPoids> {
  const [pesees, bilans] = await Promise.all([db.getAll(MAGASIN_PESEES), db.getAll(MAGASIN_BILANS)])
  return { pesees: pesees.filter(estPesee), bilans: bilans.filter(estBilan) }
}

/**
 * Garde cette Pesée, à la place de celle du même jour s'il y en a une, avec le
 * Bilan qu'elle permet et le Profil qu'il révise. Tout est écrit, ou rien.
 */
export async function enregistrerPesee(db: Base, { jour, poidsKg }: Pesee): Promise<PeseeNotee> {
  const tx = db.transaction([MAGASIN_PESEES, MAGASIN_BILANS, MAGASIN_PROFIL], 'readwrite')
  const magasins = {
    pesees: tx.objectStore(MAGASIN_PESEES),
    bilans: tx.objectStore(MAGASIN_BILANS),
    profil: tx.objectStore(MAGASIN_PROFIL),
  }
  const [pesees, bilans, lu] = await Promise.all([
    magasins.pesees.getAll(),
    magasins.bilans.getAll(),
    magasins.profil.get(CLE_PROFIL),
  ])
  const profil = verifierProfil(lu)
  if (!profil) {
    await tx.done
    throw new Error('Pas de Profil lisible : la Pesée ne peut pas être enregistrée.')
  }
  const avant: SuiviPoids = { pesees: pesees.filter(estPesee), bilans: bilans.filter(estBilan) }
  const suite = noterPesee(avant, profil, { jour, poidsKg })
  await Promise.all([
    magasins.pesees.put({ jour, poidsKg }),
    // Un Bilan refait garde son jour, donc sa clé : aucun n'est à effacer.
    ...suite.bilans.filter((b) => !avant.bilans.includes(b)).map((b) => magasins.bilans.put(b)),
    ...(suite.profil === profil ? [] : [magasins.profil.put(suite.profil, CLE_PROFIL)]),
    tx.done,
  ])
  return suite
}

function estObjet(valeur: unknown): valeur is Record<string, unknown> {
  return typeof valeur === 'object' && valeur !== null
}

function estPesee(valeur: unknown): valeur is Pesee {
  return estObjet(valeur) && estJourIso(valeur.jour) && Number.isFinite(valeur.poidsKg)
}

function estReference(valeur: unknown): valeur is Reference {
  return estObjet(valeur) && estJourIso(valeur.jour) && Number.isFinite(valeur.tendanceKg)
}

function estBilan(valeur: unknown): valeur is Bilan {
  return (
    estReference(valeur) &&
    'reference' in valeur &&
    estReference(valeur.reference) &&
    'ajustementKcal' in valeur &&
    Number.isFinite(valeur.ajustementKcal)
  )
}
