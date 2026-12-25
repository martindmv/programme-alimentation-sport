import { useCallback, useEffect, useRef, useState } from 'preact/hooks'
import { Bouton } from '../composants/bouton'
import { Chargement, Erreur } from '../composants/etats'
import { versJour, type JourIso } from '../dates'
import { EXERCICES } from '../entrainement/catalogue-exercices'
import { dechargeDuJour, objectifEnDecharge, seriesEnDecharge, type MotifDecharge } from '../entrainement/decharge'
import { commencerSeance, seanceEnCours, seancesFaites, type SeanceSuivie } from '../entrainement/deroule'
import { libelleCharge, libelleVolume } from '../entrainement/libelles'
import { objectifExercice } from '../entrainement/progression'
import { construireRotation, dureeEstimeeMin, prochaineSeance, type Seance as SeancePrevue } from '../entrainement/rotation'
import type { Profil } from '../profil/profil'
import { baseApp } from '../stockage/base-app'
import { enregistrerSeance, lireSeances, supprimerSeance } from '../stockage/seances'
import { ExplicationDecharge } from './explication-decharge'
import { HistoriqueCharges } from './historique-charges'
import { useRepriseUnAutreJour } from './reprise'
import { SeanceEnCours } from './seance-en-cours'

interface Donnees {
  aujourdhui: JourIso
  seances: readonly SeanceSuivie[]
}

export function Seance({ profil }: { profil: Profil }) {
  const [donnees, setDonnees] = useState<Donnees | undefined>(undefined)
  const [erreurLecture, setErreurLecture] = useState(false)
  const [erreurEcriture, setErreurEcriture] = useState(false)
  const [terminee, setTerminee] = useState(false)
  const ecriture = useRef(false)

  const charger = useCallback(async () => {
    setErreurLecture(false)
    try {
      const seances = await lireSeances(await baseApp())
      setDonnees({ aujourdhui: versJour(new Date()), seances })
    } catch (e) {
      console.error(e)
      setErreurLecture(true)
    }
  }, [])

  useEffect(() => {
    void charger()
  }, [charger])
  useRepriseUnAutreJour(donnees?.aujourdhui, charger)

  if (erreurLecture) {
    return (
      <Erreur
        titre="Vos Séances n’ont pas pu être lues"
        action={<Bouton onClick={() => void charger()}>Réessayer</Bouton>}
      >
        Réessayez. Si le problème continue, fermez complètement l’app puis rouvrez-la.
      </Erreur>
    )
  }
  if (!donnees) return <Chargement libelle="Préparation de la Séance" />

  /** Écrit sur l'appareil, puis affiche. Rend faux si rien n'a été enregistré : la saisie reste alors à l'écran. */
  const ecrire = async (debut: string, seance: SeanceSuivie | undefined): Promise<boolean> => {
    // Un second appui pendant l'écriture partirait d'un état périmé.
    if (ecriture.current) return false
    ecriture.current = true
    setErreurEcriture(false)
    try {
      const db = await baseApp()
      if (seance) await enregistrerSeance(db, seance)
      else await supprimerSeance(db, { debut })
      setDonnees((d) => {
        if (!d) return d
        const autres = d.seances.filter((s) => s.debut !== debut)
        return { ...d, seances: seance ? [...autres, seance] : autres }
      })
      setTerminee(seance?.fin !== undefined)
      return true
    } catch (e) {
      console.error(e)
      setErreurEcriture(true)
      return false
    } finally {
      ecriture.current = false
    }
  }

  const { aujourdhui, seances } = donnees
  const faites = seancesFaites(seances)
  const enCours = seanceEnCours(seances)

  return (
    <div class="seance">
      {enCours ? (
        <SeanceEnCours
          key={enCours.debut}
          suivie={enCours}
          faites={faites}
          aujourdhui={aujourdhui}
          lieu={profil.lieuEntrainement}
          onModifier={(suivie) => ecrire(enCours.debut, suivie)}
          onAbandonner={() => ecrire(enCours.debut, undefined)}
        />
      ) : (
        <>
          {terminee && (
            <p class="message succes" role="status">
              Séance enregistrée. Voici la prochaine.
            </p>
          )}
          <AvantSeance
            seance={prochaineSeance(construireRotation(profil), faites.at(-1)?.seance)}
            faites={faites}
            decharge={dechargeDuJour(faites, aujourdhui)}
            onCommencer={(prevue, decharge) => {
              const nouvelle = commencerSeance(prevue, decharge, new Date())
              return ecrire(nouvelle.debut, nouvelle)
            }}
          />
          <HistoriqueCharges faites={faites} />
        </>
      )}
      {erreurEcriture && (
        <p class="message erreur echec-ecriture" role="alert">
          Rien n’a été enregistré sur l’appareil. Réessayez ; si le problème continue, fermez complètement l’app puis
          rouvrez-la.
        </p>
      )}
    </div>
  )
}

function AvantSeance({
  seance,
  faites,
  decharge,
  onCommencer,
}: {
  seance: SeancePrevue
  faites: readonly SeanceSuivie[]
  decharge: MotifDecharge | undefined
  onCommencer: (seance: SeancePrevue, decharge: MotifDecharge | undefined) => Promise<boolean>
}) {
  const exercices = seance.exercices.map(({ exercice, series }) => {
    const objectif = objectifExercice(exercice, faites)
    return decharge
      ? { exercice, series: seriesEnDecharge(series), objectif: objectifEnDecharge(exercice, objectif) }
      : { exercice, series, objectif }
  })
  const duree = dureeEstimeeMin({ ...seance, exercices })
  return (
    <section class="avant-seance" aria-labelledby="titre-prochaine">
      <div>
        <h2 id="titre-prochaine">Prochaine Séance : {seance.nom}</h2>
        <p class="discret">Environ {duree} min, échauffement compris</p>
      </div>
      {decharge && <ExplicationDecharge motif={decharge} />}
      <ol class="exercices-prevus">
        {exercices.map(({ exercice, series, objectif }) => (
          <li key={exercice}>
            <span class="nom">{EXERCICES[exercice].nom}</span>
            <span class="charge">
              {objectif.calibrage ? 'Calibrage' : objectif.chargeKg !== undefined && libelleCharge(objectif.chargeKg)}
            </span>
            <span class="volume">{libelleVolume(exercice, series, objectif)}</span>
          </li>
        ))}
      </ol>
      <Bouton onClick={() => void onCommencer(seance, decharge)}>Commencer la Séance</Bouton>
    </section>
  )
}
