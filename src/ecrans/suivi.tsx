import { useCallback, useEffect, useRef, useState } from 'preact/hooks'
import { calculerObjectifNutritionnel } from '../alimentation/objectif'
import { Bouton } from '../composants/bouton'
import { Chargement, Erreur, EtatVide } from '../composants/etats'
import { SaisiePoids } from '../composants/saisie-poids'
import { ajouterJours, versDate, versJour, type JourIso } from '../dates'
import { seancesFaites, type SeanceSuivie } from '../entrainement/deroule'
import { formaterJour, formaterNombre } from '../format'
import { libelleBilan, libelleProchainBilan, prochainBilan, type SuiviPoids } from '../profil/bilan'
import type { Mensurations } from '../profil/mensurations'
import { PESEES_MIN, poidsTendance, type Pesee } from '../profil/pesees'
import type { Profil } from '../profil/profil'
import type { Base } from '../stockage/base'
import { baseApp } from '../stockage/base-app'
import { enregistrerMensurations, lireMensurations, supprimerMensurations } from '../stockage/mensurations'
import { enregistrerPesee, lireSuiviPoids } from '../stockage/pesees'
import { lireSeances } from '../stockage/seances'
import { SectionMensurations } from './mensurations'
import { Progression } from './progression'
import { useRepriseUnAutreJour } from './reprise'

/** On peut ajouter ou corriger les Pesées de ces derniers jours, aujourd'hui compris. */
const JOURS_MODIFIABLES = 14

interface Donnees {
  aujourdhui: JourIso
  poids: SuiviPoids
  /** Les Séances terminées, dans l'ordre. */
  faites: readonly SeanceSuivie[]
  /** Les relevés, dans l'ordre des jours. */
  mensurations: readonly Mensurations[]
}

export function Suivi({ profil, onProfil }: { profil: Profil; onProfil: (profil: Profil) => void }) {
  const [donnees, setDonnees] = useState<Donnees | undefined>(undefined)
  const [erreurLecture, setErreurLecture] = useState(false)
  const [erreurEcriture, setErreurEcriture] = useState(false)
  const ecriture = useRef(false)

  const charger = useCallback(async () => {
    setErreurLecture(false)
    try {
      const db = await baseApp()
      const [poids, seances, mensurations] = await Promise.all([
        lireSuiviPoids(db),
        lireSeances(db),
        lireMensurations(db),
      ])
      setDonnees({ aujourdhui: versJour(new Date()), poids, faites: seancesFaites(seances), mensurations })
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
        titre="Votre suivi n’a pas pu être lu"
        action={<Bouton onClick={() => void charger()}>Réessayer</Bouton>}
      >
        Réessayez. Si le problème continue, fermez complètement l’app puis rouvrez-la.
      </Erreur>
    )
  }
  if (!donnees) return <Chargement libelle="Lecture du suivi" />

  /** Écrit sur l'appareil, puis affiche. Rend faux si rien n'a été enregistré : la saisie reste alors à l'écran. */
  const ecrire = async (action: (db: Base) => Promise<(d: Donnees) => Donnees>): Promise<boolean> => {
    if (ecriture.current) return false
    ecriture.current = true
    setErreurEcriture(false)
    try {
      const suite = await action(await baseApp())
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

  const enregistrerUnePesee = (pesee: Pesee) =>
    ecrire(async (db) => {
      const { profil: suite, ...poids } = await enregistrerPesee(db, pesee)
      onProfil(suite)
      return (d) => ({ ...d, poids })
    })

  const autresReleves = (d: Donnees, jour: JourIso) => d.mensurations.filter((r) => r.jour !== jour)
  const enregistrerReleve = (releve: Mensurations) =>
    ecrire(async (db) => {
      await enregistrerMensurations(db, releve)
      return (d) => ({
        ...d,
        mensurations: [...autresReleves(d, releve.jour), releve].sort((a, b) => (a.jour < b.jour ? -1 : 1)),
      })
    })
  const supprimerReleve = (jour: JourIso) =>
    ecrire(async (db) => {
      await supprimerMensurations(db, jour)
      return (d) => ({ ...d, mensurations: autresReleves(d, jour) })
    })

  const { aujourdhui, poids, faites, mensurations } = donnees
  return (
    <div class="suivi">
      {poids.pesees.length === 0 ? (
        <EtatVide titre="Pas encore de Pesée">
          Pesez-vous le matin, au moins {PESEES_MIN} fois par semaine. Votre Poids tendance et vos Bilans arriveront ici.
        </EtatVide>
      ) : (
        <Tendance pesees={poids.pesees} aujourdhui={aujourdhui} />
      )}
      <Progression pesees={poids.pesees} faites={faites} aujourdhui={aujourdhui} />
      {poids.pesees.length > 0 && <DernierBilan poids={poids} profil={profil} aujourdhui={aujourdhui} />}
      <SectionMensurations
        key={`mensurations-${aujourdhui}`}
        releves={mensurations}
        aujourdhui={aujourdhui}
        onEnregistrer={enregistrerReleve}
        onSupprimer={supprimerReleve}
      />
      <Pesees key={aujourdhui} pesees={poids.pesees} aujourdhui={aujourdhui} onEnregistrer={enregistrerUnePesee} />
      {erreurEcriture && (
        <p class="message erreur echec-ecriture" role="alert">
          Rien n’a été enregistré sur l’appareil. Réessayez ; si le problème continue, fermez complètement l’app puis
          rouvrez-la.
        </p>
      )}
    </div>
  )
}

function Tendance({ pesees, aujourdhui }: { pesees: readonly Pesee[]; aujourdhui: JourIso }) {
  const tendance = poidsTendance(pesees, aujourdhui)
  return (
    <section aria-labelledby="titre-tendance">
      <h2 id="titre-tendance">Poids tendance</h2>
      {tendance ? (
        <>
          <p class="grand-chiffre">
            <strong>{formaterNombre(tendance.poidsKg, 1)}</strong> kg
          </p>
          <p class="discret">
            La moyenne de vos {tendance.pesees} Pesées des 7 derniers jours. Le poids varie d’un matin à l’autre : c’est
            elle qui juge la progression, pas une Pesée isolée.
          </p>
        </>
      ) : (
        <p class="discret">Il s’affiche dès que les 7 derniers jours comptent {PESEES_MIN} Pesées.</p>
      )}
    </section>
  )
}

function DernierBilan({ poids, profil, aujourdhui }: { poids: SuiviPoids; profil: Profil; aujourdhui: JourIso }) {
  const dernier = poids.bilans.at(-1)
  return (
    <section class="bilan" aria-labelledby="titre-dernier-bilan">
      <h2 id="titre-dernier-bilan">{dernier ? 'Dernier Bilan' : 'Bilan'}</h2>
      {/* Toujours présent, pour que les lecteurs d'écran annoncent un Bilan fait ou refait après une saisie. */}
      <div role="status">
        {dernier && (
          <>
            <p class="discret date">{formaterJour(versDate(dernier.jour))}</p>
            <p>{libelleBilan(dernier)}</p>
          </>
        )}
      </div>
      <p>
        Objectif nutritionnel : <strong>{formaterNombre(calculerObjectifNutritionnel(profil).calories)} kcal</strong> par
        jour.
      </p>
      <p class="discret">{libelleProchainBilan(prochainBilan(poids.pesees, dernier, aujourdhui))}</p>
    </section>
  )
}

function Pesees({
  pesees,
  aujourdhui,
  onEnregistrer,
}: {
  pesees: readonly Pesee[]
  aujourdhui: JourIso
  onEnregistrer: (pesee: Pesee) => Promise<boolean>
}) {
  const [edition, setEdition] = useState<JourIso | undefined>(undefined)
  const jours = Array.from({ length: JOURS_MODIFIABLES }, (_, i) => ajouterJours(aujourdhui, -i))
  return (
    <section aria-labelledby="titre-pesees">
      <h2 id="titre-pesees">Pesées des {JOURS_MODIFIABLES} derniers jours</h2>
      <ul class="pesees">
        {jours.map((jour) => {
          const pesee = pesees.find((p) => p.jour === jour)
          const nom = jour === aujourdhui ? 'aujourd’hui' : formaterJour(versDate(jour))
          return (
            <li key={jour}>
              {edition === jour ? (
                <SaisiePoids
                  libelle={jour === aujourdhui ? 'Pesée d’aujourd’hui' : `Pesée du ${nom}`}
                  poidsKg={pesee?.poidsKg}
                  focus
                  onEnregistrer={async (poidsKg) => {
                    if (await onEnregistrer({ jour, poidsKg })) setEdition(undefined)
                  }}
                  onAnnuler={() => setEdition(undefined)}
                />
              ) : (
                <>
                  <span class="jour">{nom}</span>
                  {pesee && <span class="poids">{formaterNombre(pesee.poidsKg, 1)} kg</span>}
                  <Bouton
                    variante="discret"
                    aria-label={`${pesee ? 'Modifier' : 'Ajouter'} la Pesée : ${nom}`}
                    onClick={() => setEdition(jour)}
                  >
                    {pesee ? 'Modifier' : 'Ajouter'}
                  </Bouton>
                </>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
