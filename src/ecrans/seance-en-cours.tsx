import { useEffect, useState } from 'preact/hooks'
import { Bouton, Coche } from '../composants/bouton'
import { Champ } from '../composants/champ'
import { versDate, type JourIso } from '../dates'
import { EXERCICES, type IdExercice } from '../entrainement/catalogue-exercices'
import { objectifEnDecharge } from '../entrainement/decharge'
import {
  annulerDerniereSerie,
  estComplet,
  estToutFait,
  noterSerie,
  prolongerRepos,
  remplacerPendantSeance,
  sansRepos,
  seancePrevue,
  terminerSeance,
  type ExerciceSuivi,
  type SeanceSuivie,
  type SerieFaite,
} from '../entrainement/deroule'
import { MATERIELS, lienRechercheVideo } from '../entrainement/exercices'
import { libelleCharge, libelleDuree, libelleSeries, libelleVolume } from '../entrainement/libelles'
import {
  aChargeReglable,
  hausseChargeKg,
  historiqueExercice,
  objectifExercice,
  type ObjectifExercice,
} from '../entrainement/progression'
import { ECHAUFFEMENT_MIN, nomSeance, remplacantsPossibles } from '../entrainement/rotation'
import { formaterJour } from '../format'
import { lireNombre, type LieuEntrainement } from '../profil/profil'
import { ExplicationDecharge } from './explication-decharge'
import { FicheEchauffement, FicheRepos } from './fiches-conseils'

const CHARGE_MAX_KG = 500
const REPS_MAX = 100
const PROLONGATION_S = 30

interface PropsSeanceEnCours {
  suivie: SeanceSuivie
  /** Les Séances terminées, dans l'ordre : elles donnent les objectifs. */
  faites: readonly SeanceSuivie[]
  aujourdhui: JourIso
  lieu: LieuEntrainement
  /** Rend faux si la modification n'a pas pu être enregistrée. */
  onModifier: (suivie: SeanceSuivie) => Promise<boolean>
  onAbandonner: () => Promise<boolean>
}

export function SeanceEnCours({ suivie, faites, aujourdhui, lieu, onModifier, onAbandonner }: PropsSeanceEnCours) {
  // Sans choix, le premier exercice à finir est ouvert ; on peut en ouvrir un autre si le matériel est pris.
  const [choisi, setChoisi] = useState<IdExercice | undefined>(undefined)
  useEcranAllume()

  const ouvert = choisi ?? suivie.exercices.find((e) => !estComplet(e))?.exercice
  const objectif = (id: IdExercice): ObjectifExercice => {
    const normal = objectifExercice(id, faites)
    return suivie.decharge ? objectifEnDecharge(id, normal) : normal
  }
  const premier = suivie.exercices[0]
  const commencee = suivie.exercices.some((e) => e.series.length > 0)

  const noter = async (exercice: ExerciceSuivi, serie: SerieFaite) => {
    const suite = noterSerie(suivie, exercice.exercice, serie, new Date())
    const fini = exercice.series.length + 1 >= exercice.seriesPrevues
    const enregistree = await onModifier(suite)
    if (enregistree) setChoisi(fini ? undefined : exercice.exercice)
    return enregistree
  }

  return (
    <>
      <div>
        <h2>{nomSeance(suivie.seance)}</h2>
        {suivie.jour !== aujourdhui && <p class="discret">Commencée {formaterJour(versDate(suivie.jour))}</p>}
      </div>
      {suivie.decharge && <ExplicationDecharge motif={suivie.decharge} />}

      {premier && (
        <div>
          <details class="echauffement" open={!commencee}>
            <summary>Échauffement, {ECHAUFFEMENT_MIN} min</summary>
            <Echauffement lieu={lieu} exercice={premier.exercice} chargeKg={objectif(premier.exercice).chargeKg} />
          </details>
          <FicheEchauffement />
        </div>
      )}

      <ol class="exercices">
        {suivie.exercices.map((e) => (
          <li key={e.exercice}>
            <EnTeteExercice
              suivi={e}
              ouvert={e.exercice === ouvert}
              onOuvrir={() => setChoisi(e.exercice)}
            />
            {e.exercice === ouvert && (
              <Exercice
                suivi={e}
                objectif={objectif(e.exercice)}
                enDecharge={suivie.decharge !== undefined}
                precedente={historiqueExercice(faites, e.exercice).findLast((h) => !h.decharge)}
                remplacants={remplacantsPossibles(seancePrevue(suivie), e.exercice, lieu)}
                onNoter={(serie) => noter(e, serie)}
                onAnnuler={async () => {
                  if (await onModifier(annulerDerniereSerie(suivie, e.exercice))) setChoisi(e.exercice)
                }}
                onRemplacer={async (remplacant) => {
                  if (await onModifier(remplacerPendantSeance(suivie, e.exercice, remplacant, lieu))) setChoisi(remplacant)
                }}
              />
            )}
          </li>
        ))}
      </ol>

      <FinDeSeance
        suivie={suivie}
        commencee={commencee}
        onTerminer={() => onModifier(terminerSeance(suivie, new Date()))}
        onAbandonner={onAbandonner}
      />

      {suivie.finRepos && (
        <Repos
          fin={suivie.finRepos}
          onProlonger={() => void onModifier(prolongerRepos(suivie, PROLONGATION_S, new Date()))}
          onPasser={() => void onModifier(sansRepos(suivie))}
        />
      )}
    </>
  )
}

function Echauffement({ lieu, exercice, chargeKg }: { lieu: LieuEntrainement; exercice: IdExercice; chargeKg?: number }) {
  const part = (fraction: number) => libelleCharge(Math.round(chargeKg! * fraction))
  return (
    <ol>
      <li>
        {lieu === 'salle-complete'
          ? '5 minutes de vélo, de rameur ou de marche rapide.'
          : '5 minutes pour faire monter le cœur : montées de genoux, talons-fesses, cercles de bras.'}
      </li>
      <li>
        {chargeKg
          ? `Deux séries légères du premier exercice, «\u00a0${EXERCICES[exercice].nom}\u00a0» : 8 répétitions à ${part(0.5)} environ, puis 5 à ${part(0.75)}. Elles ne se notent pas.`
          : `Deux séries faciles du premier exercice, «\u00a0${EXERCICES[exercice].nom}\u00a0» : 8 répétitions sans forcer. Elles ne se notent pas.`}
      </li>
    </ol>
  )
}

function EnTeteExercice({ suivi, ouvert, onOuvrir }: { suivi: ExerciceSuivi; ouvert: boolean; onOuvrir: () => void }) {
  const { exercice, series, seriesPrevues } = suivi
  const complet = estComplet(suivi)
  return (
    <h3>
      <button type="button" class="entete-exercice" aria-expanded={ouvert} onClick={onOuvrir}>
        <span class="nom">{EXERCICES[exercice].nom}</span>
        <span class={complet ? 'avancee complet' : 'avancee'}>
          {complet && <Coche />}
          {series.length} sur {seriesPrevues}
          <span class="visuellement-cache"> séries faites</span>
        </span>
      </button>
    </h3>
  )
}

function Exercice({
  suivi,
  objectif,
  enDecharge,
  precedente,
  remplacants,
  onNoter,
  onAnnuler,
  onRemplacer,
}: {
  suivi: ExerciceSuivi
  objectif: ObjectifExercice
  enDecharge: boolean
  precedente?: ExerciceSuivi
  remplacants: readonly IdExercice[]
  onNoter: (serie: SerieFaite) => Promise<boolean>
  onAnnuler: () => Promise<void>
  onRemplacer: (remplacant: IdExercice) => Promise<void>
}) {
  const [remplacement, setRemplacement] = useState(false)
  const { exercice, series, seriesPrevues } = suivi

  return (
    <div class="exercice">
      <p class="objectif">
        <strong>{libelleVolume(exercice, seriesPrevues, objectif)}</strong>
        {objectif.chargeKg !== undefined && (
          <>
            {' '}
            à <strong>{libelleCharge(objectif.chargeKg)}</strong>
          </>
        )}
      </p>
      <Conseil exercice={exercice} objectif={objectif} enDecharge={enDecharge} />
      {precedente && <p class="discret">La dernière fois : {libelleSeries(precedente.series)}</p>}

      <details class="explication">
        <summary>Comment faire</summary>
        <ol>
          {EXERCICES[exercice].consignes.map((consigne) => (
            <li key={consigne}>{consigne}</li>
          ))}
        </ol>
        <a class="lien-video" href={lienRechercheVideo(exercice)} target="_blank" rel="noopener noreferrer">
          Chercher une vidéo
        </a>
      </details>
      <FicheRepos exercice={exercice} />

      {series.length > 0 && (
        <ol class="series-faites" aria-label="Séries faites">
          {series.map((serie, i) => (
            <li key={i}>
              <span>Série {i + 1}</span>
              <strong>{libelleSeries([serie])}</strong>
            </li>
          ))}
        </ol>
      )}

      {!estComplet(suivi) && (
        <SaisieSerie key={exercice} suivi={suivi} objectif={objectif} onNoter={onNoter} />
      )}

      {series.length > 0 ? (
        <Bouton variante="discret" class="action-exercice" onClick={() => void onAnnuler()}>
          Annuler la dernière série
        </Bouton>
      ) : (
        remplacants.length > 0 && (
          <Bouton
            variante="discret"
            class="action-exercice"
            aria-expanded={remplacement}
            onClick={() => setRemplacement(!remplacement)}
          >
            Remplacer cet exercice
          </Bouton>
        )
      )}
      {remplacement && series.length === 0 && (
        <div class="ajout">
          <p>Même mouvement, autre exécution ou autre matériel :</p>
          <ul class="variantes">
            {remplacants.map((id) => (
              <li key={id}>
                <button type="button" onClick={() => void onRemplacer(id)}>
                  <span class="nom">{EXERCICES[id].nom}</span>
                  <span class="precision">
                    {EXERCICES[id].materiel.map((m) => MATERIELS[m]).join(', ') || 'Sans matériel'}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

/** Pourquoi cet objectif, et comment s'y prendre. */
function Conseil({
  exercice,
  objectif,
  enDecharge,
}: {
  exercice: IdExercice
  objectif: ObjectifExercice
  enDecharge: boolean
}) {
  const charge = aChargeReglable(exercice)
  if (enDecharge) {
    // Un objectif allégé sans charge : l'exercice n'a jamais été calibré.
    if (!charge || objectif.chargeKg !== undefined) return null
    return <p>Premier essai : choisissez une charge légère. Le Calibrage se fera après la Décharge.</p>
  }
  if (objectif.calibrage) {
    return (
      <p>
        Calibrage :{' '}
        {charge
          ? 'montez la charge d’une série à l’autre pour finir la dernière avec 2 à 3 répétitions en réserve. Cette charge sera retenue.'
          : 'arrêtez chaque série quand il vous reste 2 à 3 répétitions en réserve, même au-delà du nombre indiqué. L’app partira de là.'}
      </p>
    )
  }
  if (objectif.plafondAtteint) {
    return (
      <p>
        Vous avez atteint le plafond de répétitions.{' '}
        {EXERCICES[exercice].materiel.includes('elastique')
          ? 'Prenez un élastique plus fort, ou remplacez l’exercice par une Variante plus dure.'
          : 'Remplacez l’exercice par une Variante plus dure, ou ralentissez la descente.'}
      </p>
    )
  }
  if (objectif.hausse === 'charge') {
    return <p>{libelleCharge(hausseChargeKg(exercice))} de plus : vous avez tenu le haut de la fourchette partout.</p>
  }
  if (objectif.hausse === 'repetitions') {
    return <p>Plus de répétitions à viser : vous avez tenu le haut de la fourchette partout.</p>
  }
  return null
}

/** La saisie d'une série. La charge est proposée ; les répétitions se comptent, elles ne sont jamais préremplies. */
function SaisieSerie({
  suivi: { exercice, series, seriesPrevues },
  objectif,
  onNoter,
}: {
  suivi: ExerciceSuivi
  objectif: ObjectifExercice
  onNoter: (serie: SerieFaite) => Promise<boolean>
}) {
  const avecCharge = aChargeReglable(exercice)
  const proposee = series.at(-1)?.chargeKg ?? objectif.chargeKg
  const [charge, setCharge] = useState(proposee === undefined ? '' : String(proposee).replace('.', ','))
  const [reps, setReps] = useState('')
  const [erreurs, setErreurs] = useState<{ charge?: string; reps?: string }>({})
  const { min, max } = objectif.reps

  const noter = async () => {
    const chargeKg = lireNombre(charge)
    const nbReps = lireNombre(reps)
    const chargeValable = !avecCharge || (chargeKg !== undefined && chargeKg <= CHARGE_MAX_KG)
    const repsValables = nbReps !== undefined && Number.isInteger(nbReps) && nbReps >= 1 && nbReps <= REPS_MAX
    setErreurs({
      charge: chargeValable ? undefined : `Entre 0 et ${CHARGE_MAX_KG} kg.`,
      reps: repsValables ? undefined : `Un nombre entre 1 et ${REPS_MAX}.`,
    })
    if (!chargeValable || !repsValables) return
    if (await onNoter(avecCharge ? { chargeKg: chargeKg!, reps: nbReps } : { reps: nbReps })) setReps('')
  }

  return (
    <form
      class="saisie-serie"
      noValidate
      onSubmit={(e) => {
        e.preventDefault()
        void noter()
      }}
    >
      <h4>
        Série {series.length + 1} sur {seriesPrevues}
      </h4>
      <div class="champs">
        {avecCharge && (
          <Champ
            libelle="Charge"
            unite="kg"
            inputMode="decimal"
            value={charge}
            onChange={setCharge}
            erreur={erreurs.charge}
          />
        )}
        <Champ
          libelle="Répétitions"
          inputMode="numeric"
          placeholder={min === max ? String(min) : `${min} à ${max}`}
          value={reps}
          onChange={setReps}
          erreur={erreurs.reps}
        />
      </div>
      <Bouton type="submit">Série faite</Bouton>
    </form>
  )
}

function FinDeSeance({
  suivie,
  commencee,
  onTerminer,
  onAbandonner,
}: {
  suivie: SeanceSuivie
  commencee: boolean
  onTerminer: () => Promise<boolean>
  onAbandonner: () => Promise<boolean>
}) {
  const [confirmation, setConfirmation] = useState<'terminer' | 'abandonner' | undefined>(undefined)
  const complete = estToutFait(suivie)
  const fermer = () => setConfirmation(undefined)

  if (confirmation === 'terminer' && !complete) {
    return (
      <div class="confirmation fin-seance">
        <p>
          Il reste des séries à faire. Elles ne seront pas rattrapées : la Rotation passera à la Séance suivante.
        </p>
        <div class="actions">
          <Bouton onClick={() => void onTerminer()}>Terminer</Bouton>
          <Bouton variante="secondaire" onClick={fermer}>
            Continuer
          </Bouton>
        </div>
      </div>
    )
  }
  if (confirmation === 'abandonner') {
    return (
      <div class="confirmation fin-seance">
        <p>
          {commencee ? 'Les séries notées seront effacées, et cette' : 'Cette'} Séance restera la prochaine à faire.
        </p>
        <div class="actions">
          <Bouton variante="danger" onClick={() => void onAbandonner()}>
            Abandonner
          </Bouton>
          <Bouton variante="secondaire" onClick={fermer}>
            Continuer
          </Bouton>
        </div>
      </div>
    )
  }
  return (
    <div class="fin-seance">
      {complete && <p>Toutes les séries sont faites.</p>}
      {commencee && (
        <Bouton
          variante={complete ? 'principal' : 'secondaire'}
          onClick={() => (complete ? void onTerminer() : setConfirmation('terminer'))}
        >
          Terminer la Séance
        </Bouton>
      )}
      <Bouton variante="discret" onClick={() => setConfirmation('abandonner')}>
        Abandonner la Séance
      </Bouton>
    </div>
  )
}

/** Le minuteur de repos, visible au-dessus de la navigation où que l'on soit dans la Séance. */
function Repos({ fin, onProlonger, onPasser }: { fin: string; onProlonger: () => void; onPasser: () => void }) {
  // Calculé depuis l'heure de fin : il reste juste même si le téléphone a suspendu l'app.
  const lireReste = () => Math.max(0, Math.ceil((Date.parse(fin) - Date.now()) / 1000))
  const [, actualiser] = useState(0)
  const reste = lireReste()
  const fini = reste === 0

  useEffect(() => {
    if (fini) return
    const minuteur = setInterval(() => actualiser((n) => n + 1), 250)
    return () => clearInterval(minuteur)
  }, [fini, fin])

  return (
    <div class="repos">
      <p>
        <span role="status">{fini ? 'Repos terminé' : 'Repos'}</span>
        {!fini && (
          <strong role="timer" aria-label="Temps de repos restant">
            {libelleDuree(reste)}
          </strong>
        )}
      </p>
      <Bouton variante="secondaire" onClick={onProlonger}>
        +{PROLONGATION_S} s
      </Bouton>
      <Bouton variante="secondaire" onClick={onPasser}>
        {fini ? 'Fermer' : 'Passer'}
      </Bouton>
    </div>
  )
}

/** Garde l'écran allumé pendant la Séance, pour lire le minuteur sans toucher au téléphone. */
function useEcranAllume(): void {
  useEffect(() => {
    let verrou: WakeLockSentinel | undefined
    let demonte = false
    const demander = async () => {
      if (document.visibilityState !== 'visible') return
      try {
        // Absent des anciens iPhone ; refusé en économie d'énergie : la Séance marche quand même.
        const obtenu = await navigator.wakeLock?.request('screen')
        if (demonte) void obtenu?.release()
        else verrou = obtenu
      } catch {
        // rien à faire : l'écran s'éteindra comme d'habitude
      }
    }
    void demander()
    // Le système le retire dès que l'app passe à l'arrière-plan.
    document.addEventListener('visibilitychange', demander)
    return () => {
      demonte = true
      document.removeEventListener('visibilitychange', demander)
      void verrou?.release()
    }
  }, [])
}
