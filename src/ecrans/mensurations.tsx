import { useLayoutEffect, useRef, useState } from 'preact/hooks'
import { Bouton } from '../composants/bouton'
import { Champ } from '../composants/champ'
import { versDate, type JourIso } from '../dates'
import { formaterJourAnnee, formaterNombre } from '../format'
import {
  CLES_TOURS,
  libelleEcart,
  lireTour,
  releveARefaire,
  TOURS,
  toursDuReleve,
  type Mensurations,
  type Tour,
} from '../profil/mensurations'

/** Les relevés les plus récents sont affichés d'emblée, les autres se déplient. */
const RELEVES_VISIBLES = 6

const AIDES: Readonly<Record<Tour, string>> = {
  tourTailleCm: 'Au niveau du nombril, ventre relâché.',
  tourBrasCm: 'Au plus large du biceps, bras contracté, toujours le même.',
}

interface Actions {
  /** Rendent faux si rien n'a été enregistré : la saisie reste alors à l'écran. */
  onEnregistrer: (releve: Mensurations) => Promise<boolean>
  onSupprimer: (jour: JourIso) => Promise<boolean>
}

export function SectionMensurations({
  releves,
  aujourdhui,
  ...actions
}: {
  /** Dans l'ordre des jours. */
  releves: readonly Mensurations[]
  aujourdhui: JourIso
} & Actions) {
  /** Le jour du relevé en cours de saisie. */
  const [edition, setEdition] = useState<JourIso | undefined>(undefined)
  const duJour = releves.some((r) => r.jour === aujourdhui)
  const recents = releves.toReversed()
  const liste = (partie: readonly Mensurations[]) => (
    <ul class="releves">
      {partie.map((releve) => (
        <li key={releve.jour}>
          {edition === releve.jour ? (
            <SaisieMensurations releve={releve} {...actions} onFermer={() => setEdition(undefined)} />
          ) : (
            <Releve releves={releves} releve={releve} onModifier={() => setEdition(releve.jour)} />
          )}
        </li>
      ))}
    </ul>
  )

  return (
    <section aria-labelledby="titre-mensurations">
      <h2 id="titre-mensurations">Mensurations</h2>
      {releves.length === 0 ? (
        <p class="discret">
          Facultatif : un tour de taille et un tour de bras, environ une fois par mois, montrent où va le poids pris.
        </p>
      ) : (
        releveARefaire(releves, aujourdhui) && <p>Votre dernier relevé a plus d’un mois : c’est le moment d’en refaire un.</p>
      )}
      {!duJour &&
        (edition === aujourdhui ? (
          <SaisieMensurations releve={{ jour: aujourdhui }} {...actions} onFermer={() => setEdition(undefined)} />
        ) : (
          <Bouton variante="secondaire" class="nouveau-releve" onClick={() => setEdition(aujourdhui)}>
            Ajouter un relevé
          </Bouton>
        ))}
      {releves.length > 0 && liste(recents.slice(0, RELEVES_VISIBLES))}
      {releves.length > RELEVES_VISIBLES && (
        <details>
          <summary>Relevés plus anciens</summary>
          {liste(recents.slice(RELEVES_VISIBLES))}
        </details>
      )}
    </section>
  )
}

function Releve({
  releves,
  releve,
  onModifier,
}: {
  releves: readonly Mensurations[]
  releve: Mensurations
  onModifier: () => void
}) {
  const date = formaterJourAnnee(versDate(releve.jour))
  return (
    <div class="releve">
      <h3>{date}</h3>
      <dl>
        {toursDuReleve(releves, releve).map(({ tour, cm, ecartCm }) => (
          <div key={tour}>
            <dt>{TOURS[tour].nom}</dt>
            <dd>
              <strong>{formaterNombre(cm, 1)} cm</strong>
              {ecartCm !== undefined && <span class="discret"> {libelleEcart(ecartCm)}</span>}
            </dd>
          </div>
        ))}
      </dl>
      <Bouton variante="discret" aria-label={`Modifier le relevé du ${date}`} onClick={onModifier}>
        Modifier
      </Bouton>
    </div>
  )
}

/** La saisie d'un relevé, nouveau (sans aucun tour) ou à corriger ; un seul des deux tours suffit. */
function SaisieMensurations({
  releve,
  onEnregistrer,
  onSupprimer,
  onFermer,
}: { releve: Mensurations; onFermer: () => void } & Actions) {
  const nouveau = CLES_TOURS.every((tour) => releve[tour] === undefined)
  const [saisies, setSaisies] = useState(
    () => Object.fromEntries(CLES_TOURS.map((t) => [t, releve[t] === undefined ? '' : String(releve[t]).replace('.', ',')])) as Record<Tour, string>,
  )
  const [erreurs, setErreurs] = useState<{ [tour in Tour]?: string }>({})
  const [suppression, setSuppression] = useState(false)
  const formulaire = useRef<HTMLFormElement>(null)
  // Avant l'affichage, donc encore dans le geste : iOS n'ouvre le clavier qu'à cette condition.
  useLayoutEffect(() => {
    formulaire.current?.querySelector('input')?.focus()
  }, [])

  const enregistrer = async () => {
    const lus: { [tour in Tour]?: number } = {}
    const refus: { [tour in Tour]?: string } = {}
    for (const tour of CLES_TOURS) {
      if (saisies[tour].trim() === '') continue
      const cm = lireTour(tour, saisies[tour])
      if (cm === undefined) refus[tour] = `Indiquez un tour entre ${TOURS[tour].min} et ${TOURS[tour].max} cm.`
      else lus[tour] = cm
    }
    if (CLES_TOURS.every((tour) => saisies[tour].trim() === '')) refus[CLES_TOURS[0]!] = 'Indiquez au moins un des deux tours.'
    setErreurs(refus)
    if (Object.keys(refus).length > 0) return
    if (await onEnregistrer({ jour: releve.jour, ...lus })) onFermer()
  }

  const date = formaterJourAnnee(versDate(releve.jour))
  if (suppression) {
    return (
      <div class="confirmation">
        <p>Supprimer le relevé du {date} ?</p>
        <div class="actions">
          <Bouton
            variante="danger"
            onClick={async () => {
              if (await onSupprimer(releve.jour)) onFermer()
            }}
          >
            Supprimer
          </Bouton>
          <Bouton variante="secondaire" onClick={() => setSuppression(false)}>
            Garder
          </Bouton>
        </div>
      </div>
    )
  }
  return (
    <form
      ref={formulaire}
      class="saisie-mensurations"
      aria-label={nouveau ? 'Nouveau relevé' : `Relevé du ${date}`}
      onSubmit={(e) => {
        e.preventDefault()
        void enregistrer()
      }}
    >
      <h3>{nouveau ? 'Relevé d’aujourd’hui' : date}</h3>
      {CLES_TOURS.map((tour) => (
        <Champ
          key={tour}
          libelle={TOURS[tour].nom}
          aide={AIDES[tour]}
          unite="cm"
          inputMode="decimal"
          value={saisies[tour]}
          erreur={erreurs[tour]}
          onChange={(texte) => setSaisies((s) => ({ ...s, [tour]: texte }))}
        />
      ))}
      <div class="actions">
        <Bouton type="submit" variante="secondaire">
          Enregistrer
        </Bouton>
        <Bouton variante="discret" onClick={onFermer}>
          Annuler
        </Bouton>
        {!nouveau && (
          <Bouton variante="discret" onClick={() => setSuppression(true)}>
            Supprimer
          </Bouton>
        )}
      </div>
    </form>
  )
}
