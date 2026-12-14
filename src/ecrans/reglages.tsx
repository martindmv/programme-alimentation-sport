import { useEffect, useRef, useState } from 'preact/hooks'
import { baseApp } from '../stockage/base-app'
import { enregistrerFichier } from '../stockage/fichier'
import { lireDernierExport, noterDernierExport } from '../stockage/reglages'
import {
  ErreurSauvegarde,
  exporter,
  lireSauvegarde,
  nomFichierSauvegarde,
  restaurer,
  serialiser,
  type Sauvegarde,
} from '../stockage/sauvegarde'
import { formaterDate, formaterDateHeure } from '../format'

const EXPORT_ANCIEN_APRES_JOURS = 30

type Message = { type: 'succes' | 'erreur'; texte: string }
type FichierEnAttente = { fichier: File; exporteLe: string }

export function Reglages() {
  return (
    <>
      <SectionSauvegarde />
      <SectionAPropos />
    </>
  )
}

function SectionSauvegarde() {
  const [dernierExport, setDernierExport] = useState<string | undefined | null>(null)
  const [enCours, setEnCours] = useState(false)
  const [message, setMessage] = useState<Message | null>(null)
  const [aConfirmer, setAConfirmer] = useState<Sauvegarde | null>(null)
  const [enAttente, setEnAttente] = useState<FichierEnAttente | null>(null)
  const selecteur = useRef<HTMLInputElement>(null)

  useEffect(() => {
    void baseApp()
      .then(lireDernierExport)
      .then(setDernierExport, (e: unknown) => setMessage(messageErreur(e)))
  }, [])

  async function agir(action: () => Promise<void>) {
    setMessage(null)
    setEnCours(true)
    try {
      await action()
    } catch (e) {
      setMessage(messageErreur(e))
    } finally {
      setEnCours(false)
    }
  }

  async function remettre({ fichier, exporteLe }: FichierEnAttente) {
    const resultat = await enregistrerFichier(fichier)
    if (resultat === 'geste-requis') {
      setEnAttente({ fichier, exporteLe })
      return
    }
    setEnAttente(null)
    if (resultat === 'enregistre') {
      await noterDernierExport(await baseApp(), exporteLe)
      setDernierExport(exporteLe)
      setMessage({ type: 'succes', texte: 'Sauvegarde exportée.' })
    }
  }

  const exporterDonnees = () =>
    agir(async () => {
      const sauvegarde = await exporter(await baseApp())
      const fichier = new File([serialiser(sauvegarde)], nomFichierSauvegarde(sauvegarde), {
        type: 'application/json',
      })
      await remettre({ fichier, exporteLe: sauvegarde.exporteLe })
    })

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

  const confirmerImport = (sauvegarde: Sauvegarde) =>
    agir(async () => {
      await restaurer(await baseApp(), sauvegarde)
      setAConfirmer(null)
      setDernierExport(sauvegarde.exporteLe)
      setMessage({ type: 'succes', texte: 'Données restaurées.' })
    })

  return (
    <section class="carte">
      <h2>Sauvegarde</h2>
      <p>
        Vos données restent sur cet appareil, sans compte ni serveur. Exportez-les régulièrement : si l’app est
        supprimée, seul le dernier export permet de les récupérer.
      </p>
      <EtatDernierExport dernierExport={dernierExport} />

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
            <button type="button" class="danger" disabled={enCours} onClick={() => void confirmerImport(aConfirmer)}>
              Remplacer mes données
            </button>
          </div>
        </div>
      ) : (
        <div class="actions pile">
          {enAttente ? (
            <button type="button" disabled={enCours} onClick={() => void agir(() => remettre(enAttente))}>
              Enregistrer le fichier
            </button>
          ) : (
            <button type="button" disabled={enCours} onClick={() => void exporterDonnees()}>
              Exporter mes données
            </button>
          )}
          <button type="button" class="secondaire" disabled={enCours} onClick={() => selecteur.current?.click()}>
            Importer une sauvegarde
          </button>
          <input
            ref={selecteur}
            type="file"
            accept="application/json,.json"
            hidden
            onChange={lireFichierChoisi}
          />
        </div>
      )}

      {message && (
        <p class={`message ${message.type}`} role={message.type === 'erreur' ? 'alert' : 'status'}>
          {message.texte}
        </p>
      )}
    </section>
  )
}

function EtatDernierExport({ dernierExport }: { dernierExport: string | undefined | null }) {
  if (dernierExport === null) return <p class="discret">…</p>
  if (dernierExport === undefined) return <p class="alerte">Aucun export pour l’instant.</p>
  const jours = Math.floor((Date.now() - Date.parse(dernierExport)) / 86_400_000)
  return (
    <p class={jours > EXPORT_ANCIEN_APRES_JOURS ? 'alerte' : 'discret'}>
      Dernier export : {formaterDate(dernierExport)}
      {jours > EXPORT_ANCIEN_APRES_JOURS && ` (il y a ${jours} jours)`}
    </p>
  )
}

function SectionAPropos() {
  const [persistant, setPersistant] = useState<boolean | undefined>(undefined)

  useEffect(() => {
    void navigator.storage?.persisted?.().then(setPersistant, () => undefined)
  }, [])

  return (
    <section class="carte">
      <h2>À propos</h2>
      <dl class="infos">
        <dt>Version</dt>
        <dd>{__VERSION_APP__}</dd>
        <dt>Publiée le</dt>
        <dd>{formaterDateHeure(__DATE_BUILD__)}</dd>
        {persistant !== undefined && (
          <>
            <dt>Stockage protégé</dt>
            <dd>{persistant ? 'Oui' : 'Non'}</dd>
          </>
        )}
      </dl>
    </section>
  )
}

function messageErreur(erreur: unknown): Message {
  if (erreur instanceof ErreurSauvegarde) return { type: 'erreur', texte: erreur.message }
  console.error(erreur)
  return { type: 'erreur', texte: 'Une erreur inattendue est survenue.' }
}
