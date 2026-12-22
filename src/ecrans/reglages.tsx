import { useEffect, useState } from 'preact/hooks'
import { ImportSauvegarde, messageErreur } from '../composants/import-sauvegarde'
import { reponsesDuProfil, type Profil } from '../profil/profil'
import { QUESTIONS, type IdQuestion } from '../profil/questions'
import { baseApp } from '../stockage/base-app'
import { enregistrerFichier } from '../stockage/fichier'
import { enregistrerProfil } from '../stockage/profil'
import { lireDernierExport, noterDernierExport } from '../stockage/reglages'
import { exporter, nomFichierSauvegarde, serialiser, type Sauvegarde } from '../stockage/sauvegarde'
import { formaterDate, formaterDateHeure } from '../format'
import { Questionnaire } from './questionnaire'

const EXPORT_ANCIEN_APRES_JOURS = 30

type Message = { type: 'succes' | 'erreur'; texte: string }
type FichierEnAttente = { fichier: File; exporteLe: string }

interface PropsReglages {
  profil: Profil
  onProfilEnregistre: (profil: Profil) => void
  /** Après un import : les données, Profil compris, ont été remplacées. */
  onDonneesRestaurees: () => void
}

/** Ce que l'on modifie : une seule réponse, ou tout le Questionnaire initial rejoué. */
type Edition = IdQuestion | 'tout'

export function Reglages({ profil, onProfilEnregistre, onDonneesRestaurees }: PropsReglages) {
  const [edition, setEdition] = useState<Edition | null>(null)
  const [profilModifie, setProfilModifie] = useState(false)

  if (edition) {
    const enregistrer = async (nouveau: Profil) => {
      await enregistrerProfil(await baseApp(), nouveau)
      onProfilEnregistre(nouveau)
      setProfilModifie(true)
      setEdition(null)
    }
    return (
      <Questionnaire
        key={edition}
        initial={reponsesDuProfil(profil)}
        ids={edition === 'tout' ? undefined : [edition]}
        libelleFin="Enregistrer"
        onTermine={enregistrer}
        onAnnuler={() => setEdition(null)}
      />
    )
  }

  return (
    <>
      <SectionProfil
        profil={profil}
        modifie={profilModifie}
        onModifier={(e) => {
          setProfilModifie(false)
          setEdition(e)
        }}
      />
      <SectionSauvegarde onRestaure={onDonneesRestaurees} />
      <SectionAPropos />
    </>
  )
}

function SectionProfil({
  profil,
  modifie,
  onModifier,
}: {
  profil: Profil
  modifie: boolean
  onModifier: (edition: Edition) => void
}) {
  return (
    <section class="carte">
      <h2>Profil</h2>
      <p class="discret">Touchez une réponse pour la modifier. Modifié le {formaterDate(profil.modifieLe)}.</p>
      <ul class="reponses">
        {QUESTIONS.map((q) => (
          <li key={q.id}>
            <button type="button" class="reponse" onClick={() => onModifier(q.id)}>
              <span class="libelle">{q.libelle}</span>
              <span class="valeur">{q.resume(profil)}</span>
            </button>
          </li>
        ))}
      </ul>
      <div class="actions pile">
        <button type="button" class="secondaire" onClick={() => onModifier('tout')}>
          Rejouer le Questionnaire initial
        </button>
      </div>
      {modifie && (
        <p class="message succes" role="status">
          Profil enregistré.
        </p>
      )}
    </section>
  )
}

function SectionSauvegarde({ onRestaure }: { onRestaure: () => void }) {
  const [dernierExport, setDernierExport] = useState<string | undefined | null>(null)
  const [enCours, setEnCours] = useState(false)
  const [message, setMessage] = useState<Message | null>(null)
  const [enAttente, setEnAttente] = useState<FichierEnAttente | null>(null)

  useEffect(() => {
    void baseApp()
      .then(lireDernierExport)
      .then(setDernierExport, (e: unknown) => setMessage({ type: 'erreur', texte: messageErreur(e) }))
  }, [])

  async function agir(action: () => Promise<void>) {
    setMessage(null)
    setEnCours(true)
    try {
      await action()
    } catch (e) {
      setMessage({ type: 'erreur', texte: messageErreur(e) })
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

  const importee = (sauvegarde: Sauvegarde) => {
    setDernierExport(sauvegarde.exporteLe)
    setMessage({ type: 'succes', texte: 'Données restaurées.' })
    onRestaure()
  }

  return (
    <section class="carte">
      <h2>Sauvegarde</h2>
      <p>
        Vos données restent sur cet appareil, sans compte ni serveur. Exportez-les régulièrement : si l’app est
        supprimée, seul le dernier export permet de les récupérer.
      </p>
      <EtatDernierExport dernierExport={dernierExport} />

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
        <ImportSauvegarde libelle="Importer une sauvegarde" disabled={enCours} onRestaure={importee} />
      </div>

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

