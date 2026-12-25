import { useState } from 'preact/hooks'
import { SUPPLEMENT_SPORT_ANNEXE_KCAL } from '../alimentation/formules-du-jour'
import { collationDeSport, conseilCuisson, cuissonsDuJour } from '../alimentation/jour-de-sport'
import { suivreMenus, type Suivi } from '../alimentation/glissement'
import { alimentsDeFormule } from '../alimentation/journee'
import type { MenuSemaine } from '../alimentation/menu'
import { Bouton } from '../composants/bouton'
import { Pastille } from '../composants/pastille'
import { ajouterJours, type JourIso } from '../dates'
import type { SeanceSuggeree, SportDeclare } from '../entrainement/jours-suggeres'
import { libelleJour } from '../entrainement/libelles'
import { formaterNombre } from '../format'
import { majuscule, type Profil } from '../profil/profil'

/** Un Sport annexe se déclare pour aujourd'hui ou l'un des jours suivants : quatre semaines en tout. */
const JOURS_DECLARABLES = 28

/** Déclarer un Sport annexe, et voir ce que chaque jour de sport à venir change aux repas. */
export function SportsAnnexes({
  profil,
  sports,
  menus,
  suivi,
  prochaine,
  aujourdhui,
  onDeclarer,
}: {
  profil: Profil
  /** Tous les Sports annexes déclarés, dans l'ordre des jours. */
  sports: readonly SportDeclare[]
  menus: readonly MenuSemaine[]
  suivi: Suivi
  prochaine: SeanceSuggeree
  aujourdhui: JourIso
  onDeclarer: (sport: SportDeclare, declare: boolean) => Promise<boolean>
}) {
  const [annonce, setAnnonce] = useState<string | undefined>(undefined)
  const jours = [...new Set(sports.map((s) => s.jour))].filter((j) => j >= aujourdhui)

  const declarer = async (sport: SportDeclare, declare: boolean) => {
    setAnnonce(undefined)
    if (!(await onDeclarer(sport, declare))) return
    setAnnonce(`${majuscule(sport.sport)} ${declare ? 'déclaré' : 'annulé'}, ${libelleJour(sport.jour, aujourdhui)}.`)
  }

  return (
    <section class="sports-annexes" aria-labelledby="titre-sports">
      <h2 id="titre-sports">Sports annexes</h2>
      {jours.length === 0 ? (
        <p class="discret">
          Aucun de prévu. Déclarez-en un quand vous voulez, même le jour même : les jours suggérés s’adaptent.
        </p>
      ) : (
        <ul class="jours-de-sport">
          {jours.map((jour) => (
            <JourDeSport
              key={jour}
              jour={jour}
              profil={profil}
              sports={sports}
              menus={menus}
              suivi={suivi}
              aujourdhui={aujourdhui}
              onAnnuler={(sport) => void declarer(sport, false)}
            />
          ))}
        </ul>
      )}
      <Declaration
        profil={profil}
        sports={sports}
        aujourdhui={aujourdhui}
        onDeclarer={(sport) => void declarer(sport, true)}
      />
      {/* Toujours présent, pour que les lecteurs d'écran annoncent son contenu quand il arrive. */}
      <p class="message succes" role="status">
        {annonce && `${annonce} Prochaine Séance : ${prochaine.seance.nom}, ${libelleJour(prochaine.jour, aujourdhui)}.`}
      </p>
    </section>
  )
}

function JourDeSport({
  jour,
  profil,
  sports,
  menus,
  suivi,
  aujourdhui,
  onAnnuler,
}: {
  jour: JourIso
  profil: Profil
  sports: readonly SportDeclare[]
  menus: readonly MenuSemaine[]
  suivi: Suivi
  aujourdhui: JourIso
  onAnnuler: (sport: SportDeclare) => void
}) {
  const collation = collationDeSport({ profil, menus, suivi, sports, jour })
  return (
    <li>
      {sports
        .filter((s) => s.jour === jour)
        .map((s) => (
          <div key={s.sport} class="sport">
            <h3>
              {majuscule(s.sport)}, {libelleJour(jour, aujourdhui)}
            </h3>
            <Bouton
              variante="discret"
              aria-label={`Annuler : ${s.sport}, ${libelleJour(jour, aujourdhui)}`}
              onClick={() => onAnnuler(s)}
            >
              Annuler
            </Bouton>
          </div>
        ))}
      {collation ? (
        <>
          <p>
            Collation en plus : {collation.formule.nom}, {formaterNombre(collation.valeurs.kcal)} kcal
          </p>
          <ul class="aliments">
            {alimentsDeFormule(collation).map((a) => (
              <li key={a.nom}>
                <Pastille aliment={a.nom} />
                {a.nom} {a.quantite}
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p>Une collation en plus ce jour-là, environ {SUPPLEMENT_SPORT_ANNEXE_KCAL} kcal</p>
      )}
      {cuissonsDuJour(suivreMenus(menus, suivi), jour, sports, aujourdhui).map(({ recette, laVeille }) => (
        <p key={recette.id} class="alerte">
          Dernier jour pour cuisiner « {recette.nom} » ({recette.tempsActifMin} min de Temps actif).{' '}
          {conseilCuisson(laVeille)}
        </p>
      ))}
    </li>
  )
}

function Declaration({
  profil,
  sports,
  aujourdhui,
  onDeclarer,
}: {
  profil: Profil
  sports: readonly SportDeclare[]
  aujourdhui: JourIso
  onDeclarer: (sport: SportDeclare) => void
}) {
  const noms = profil.sportsAnnexes.map((s) => s.nom)
  const [sport, setSport] = useState(noms[0])
  const [jour, setJour] = useState(aujourdhui)
  if (sport === undefined) {
    return (
      <p>
        Votre Profil n’a aucun Sport annexe. <a href="#/reglages">Ajouter un sport au Profil</a>
      </p>
    )
  }
  const dejaDeclare = sports.some((s) => s.sport === sport && s.jour === jour)
  return (
    <div class="ajout declaration">
      <label>
        <span>Sport</span>
        <select value={sport} onChange={(e) => setSport(e.currentTarget.value)}>
          {noms.map((nom) => (
            <option key={nom} value={nom}>
              {majuscule(nom)}
            </option>
          ))}
        </select>
      </label>
      <label>
        <span>Jour</span>
        <select value={jour} onChange={(e) => setJour(e.currentTarget.value)}>
          {Array.from({ length: JOURS_DECLARABLES }, (_, i) => ajouterJours(aujourdhui, i)).map((j) => (
            <option key={j} value={j}>
              {majuscule(libelleJour(j, aujourdhui))}
            </option>
          ))}
        </select>
      </label>
      <Bouton disabled={dejaDeclare} onClick={() => onDeclarer({ sport, jour })}>
        {dejaDeclare ? 'Déjà déclaré ce jour-là' : 'Déclarer'}
      </Bouton>
    </div>
  )
}
