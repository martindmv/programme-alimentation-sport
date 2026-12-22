import { useRef, useState } from 'preact/hooks'
import { formaterDateHeure } from '../format'
import { baseApp } from '../stockage/base-app'
import { ErreurSauvegarde, lireSauvegarde, restaurer, type Sauvegarde } from '../stockage/sauvegarde'

interface PropsImport {
  libelle: string
  disabled?: boolean
  /** Après la restauration : toutes les données de l'appareil, Profil compris, ont été remplacées. */
  onRestaure: (sauvegarde: Sauvegarde) => void
}

/** Choisir un fichier de sauvegarde, confirmer, puis remplacer les données de l'appareil. */
export function ImportSauvegarde({ libelle, disabled = false, onRestaure }: PropsImport) {
  const [aConfirmer, setAConfirmer] = useState<Sauvegarde | null>(null)
  const [enCours, setEnCours] = useState(false)
  const [erreur, setErreur] = useState<string | null>(null)
  const selecteur = useRef<HTMLInputElement>(null)

  async function agir(action: () => Promise<void>) {
    setErreur(null)
    setEnCours(true)
    try {
      await action()
    } catch (e) {
      setErreur(messageErreur(e))
    } finally {
      setEnCours(false)
    }
  }

  const lireFichierChoisi = (evenement: Event) => {
    const champ = evenement.currentTarget as HTMLInputElement
    const fichier = champ.files?.[0]
    champ.value = '' // pour pouvoir choisir à nouveau le même fichier
    if (!fichier) return
    void agir(async () => {
      const db = await baseApp()
      setAConfirmer(lireSauvegarde(await fichier.text(), db.version))
    })
  }

  const confirmer = (sauvegarde: Sauvegarde) =>
    agir(async () => {
      await restaurer(await baseApp(), sauvegarde)
      setAConfirmer(null)
      onRestaure(sauvegarde)
    })

  return (
    <>
      {aConfirmer ? (
        <div class="confirmation" role="alertdialog" aria-labelledby="titre-confirmation">
          <p id="titre-confirmation">
            <strong>Sauvegarde du {formaterDateHeure(aConfirmer.exporteLe)}</strong>
          </p>
          <p>L’import remplacera toutes les données de cet appareil par celles de ce fichier.</p>
          <div class="actions">
            <button type="button" class="secondaire" disabled={enCours} onClick={() => setAConfirmer(null)}>
              Annuler
            </button>
            <button type="button" class="danger" disabled={enCours} onClick={() => void confirmer(aConfirmer)}>
              Remplacer mes données
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          class="secondaire"
          disabled={disabled || enCours}
          onClick={() => selecteur.current?.click()}
        >
          {libelle}
        </button>
      )}
      <input ref={selecteur} type="file" accept="application/json,.json" hidden onChange={lireFichierChoisi} />
      {erreur && (
        <p class="message erreur" role="alert">
          {erreur}
        </p>
      )}
    </>
  )
}

export function messageErreur(erreur: unknown): string {
  if (erreur instanceof ErreurSauvegarde) return erreur.message
  console.error(erreur)
  return 'Une erreur inattendue est survenue.'
}
