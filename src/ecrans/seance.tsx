import { useCallback, useEffect, useRef, useState } from 'preact/hooks'
import type { Suivi } from '../alimentation/glissement'
import type { MenuSemaine } from '../alimentation/menu'
import { Bouton } from '../composants/bouton'
import { Chargement, Erreur } from '../composants/etats'
import { versJour, type JourIso } from '../dates'
import { EXERCICES } from '../entrainement/catalogue-exercices'
import { dechargeDuJour, objectifEnDecharge, seriesEnDecharge, type MotifDecharge } from '../entrainement/decharge'
import { commencerSeance, seanceEnCours, seancesFaites, type SeanceSuivie } from '../entrainement/deroule'
import { comparerSports, sportsGenants, suggererJours, type SeanceSuggeree, type SportDeclare } from '../entrainement/jours-suggeres'
import { libelleCharge, libelleJour, libelleSports, libelleVolume } from '../entrainement/libelles'
import { objectifExercice } from '../entrainement/progression'
import { dureeEstimeeMin, type Seance as SeancePrevue } from '../entrainement/rotation'
import { majuscule, type Profil } from '../profil/profil'
import type { Base } from '../stockage/base'
import { baseApp } from '../stockage/base-app'
import { lireMenus } from '../stockage/menus'
import { enregistrerSeance, lireSeances, supprimerSeance } from '../stockage/seances'
import { declarerSport, lireSportsDeclares } from '../stockage/sports'
import { lireSuivi } from '../stockage/suivi'
import { ExplicationDecharge } from './explication-decharge'
import { HistoriqueCharges } from './historique-charges'
import { useRepriseUnAutreJour } from './reprise'
import { SeanceEnCours } from './seance-en-cours'
import { SportsAnnexes } from './sports-annexes'

interface Donnees {
  aujourdhui: JourIso
  seances: readonly SeanceSuivie[]
  /** Les Sports annexes déclarés, dans l'ordre des jours. */
  sports: readonly SportDeclare[]
  menus: readonly MenuSemaine[]
  suivi: Suivi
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
      const db = await baseApp()
      const [seances, sports, menus, suivi] = await Promise.all([
        lireSeances(db),
        lireSportsDeclares(db),
        lireMenus(db),
        lireSuivi(db),
      ])
      setDonnees({ aujourdhui: versJour(new Date()), seances, sports, menus, suivi })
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
  const ecrire = async (action: (db: Base) => Promise<void>, suite: (d: Donnees) => Donnees): Promise<boolean> => {
    // Un second appui pendant l'écriture partirait d'un état périmé.
    if (ecriture.current) return false
    ecriture.current = true
    setErreurEcriture(false)
    try {
      await action(await baseApp())
      setDonnees((d) => d && suite(d))
      return true
    } catch (e) {
      console.error(e)
      setErreurEcriture(true)
      return false
    } finally {
      ecriture.current = false
    }
  }

  const ecrireSeance = async (debut: string, seance: SeanceSuivie | undefined): Promise<boolean> => {
    const ecrite = await ecrire(
      (db) => (seance ? enregistrerSeance(db, seance) : supprimerSeance(db, { debut })),
      (d) => {
        const autres = d.seances.filter((s) => s.debut !== debut)
        return { ...d, seances: seance ? [...autres, seance] : autres }
      },
    )
    if (ecrite) setTerminee(seance?.fin !== undefined)
    return ecrite
  }

  const ecrireSport = (sport: SportDeclare, declare: boolean): Promise<boolean> =>
    ecrire(
      (db) => declarerSport(db, sport, declare),
      (d) => {
        const autres = d.sports.filter((s) => s.jour !== sport.jour || s.sport !== sport.sport)
        return { ...d, sports: declare ? [...autres, sport].sort(comparerSports) : autres }
      },
    )

  const { aujourdhui, seances, sports, menus, suivi } = donnees
  const faites = seancesFaites(seances)
  const enCours = seanceEnCours(seances)
  const suggestions = suggererJours({ profil, faites, sports, aujourdhui })
  const prochaine = suggestions[0]!

  return (
    <div class="seance">
      {enCours ? (
        <SeanceEnCours
          key={enCours.debut}
          suivie={enCours}
          faites={faites}
          aujourdhui={aujourdhui}
          lieu={profil.lieuEntrainement}
          onModifier={(suivie) => ecrireSeance(enCours.debut, suivie)}
          onAbandonner={() => ecrireSeance(enCours.debut, undefined)}
        />
      ) : (
        <>
          {terminee && (
            <p class="message succes" role="status">
              Séance enregistrée. Voici la prochaine.
            </p>
          )}
          <AvantSeance
            suggestion={prochaine}
            sports={sports}
            aujourdhui={aujourdhui}
            faites={faites}
            decharge={dechargeDuJour(faites, aujourdhui)}
            onCommencer={(prevue, decharge) => {
              const nouvelle = commencerSeance(prevue, decharge, new Date())
              return ecrireSeance(nouvelle.debut, nouvelle)
            }}
          />
          <JoursSuggeres suggestions={suggestions} aujourdhui={aujourdhui} />
          <SportsAnnexes
            profil={profil}
            sports={sports}
            menus={menus}
            suivi={suivi}
            prochaine={prochaine}
            aujourdhui={aujourdhui}
            onDeclarer={ecrireSport}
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

/** La Rotation à venir, avec le jour suggéré de chaque Séance. */
function JoursSuggeres({
  suggestions,
  aujourdhui,
}: {
  suggestions: readonly SeanceSuggeree[]
  aujourdhui: JourIso
}) {
  return (
    <section aria-labelledby="titre-jours">
      <h2 id="titre-jours">Jours suggérés</h2>
      <ol class="jours-suggeres">
        {suggestions.map(({ seance, jour, repousseePar }) => (
          <li key={seance.id}>
            <span class="nom">{seance.nom}</span>
            <span class="jour">{majuscule(libelleJour(jour, aujourdhui))}</span>
            {repousseePar.length > 0 && (
              <span class="precision">Repoussée : {libelleSports(repousseePar, aujourdhui)}</span>
            )}
          </li>
        ))}
      </ol>
    </section>
  )
}

function AvantSeance({
  suggestion: { seance, jour, repousseePar },
  sports,
  aujourdhui,
  faites,
  decharge,
  onCommencer,
}: {
  suggestion: SeanceSuggeree
  sports: readonly SportDeclare[]
  aujourdhui: JourIso
  faites: readonly SeanceSuivie[]
  decharge: MotifDecharge | undefined
  onCommencer: (seance: SeancePrevue, decharge: MotifDecharge | undefined) => Promise<boolean>
}) {
  const [confirmation, setConfirmation] = useState(false)
  const genants = sportsGenants(seance, aujourdhui, sports)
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
        <p>
          Suggérée <strong>{libelleJour(jour, aujourdhui)}</strong>
        </p>
        <p class="discret">Environ {duree} min, échauffement compris</p>
        {repousseePar.length > 0 && (
          <p class="discret">
            Repoussée : {libelleSports(repousseePar, aujourdhui)}. Pas de Séance qui sollicite les jambes la veille ni le
            jour d’un Sport annexe.
          </p>
        )}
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
      {confirmation && genants.length > 0 ? (
        <div class="confirmation">
          <p>
            {majuscule(libelleSports(genants, aujourdhui))} : cette Séance sollicite les jambes, mieux vaut la faire{' '}
            {libelleJour(jour, aujourdhui)}.
          </p>
          <div class="actions">
            <Bouton onClick={() => void onCommencer(seance, decharge)}>Commencer quand même</Bouton>
            <Bouton variante="secondaire" onClick={() => setConfirmation(false)}>
              Attendre
            </Bouton>
          </div>
        </div>
      ) : (
        <Bouton onClick={() => (genants.length > 0 ? setConfirmation(true) : void onCommencer(seance, decharge))}>
          Commencer la Séance
        </Bouton>
      )}
    </section>
  )
}
