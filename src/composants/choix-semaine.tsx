import { versDate, type JourIso } from '../dates'
import { formaterJour } from '../format'
import { majuscule } from '../profil/profil'

/** Passer d'une semaine à l'autre, par son jour des courses ; rien à choisir s'il n'y en a qu'une. */
export function ChoixSemaine({
  dates,
  date,
  aujourdhui,
  enCours,
  onChoisir,
}: {
  dates: readonly JourIso[]
  /** La semaine affichée. */
  date: JourIso
  aujourdhui: JourIso
  /** Le jour des courses de la semaine où l'on est, si son Menu est validé. */
  enCours?: JourIso
  onChoisir: (date: JourIso) => void
}) {
  if (dates.length < 2) return null
  return (
    <fieldset class="choix choix-semaine">
      <legend>Jour des courses</legend>
      {dates.map((d) => (
        <label key={d}>
          <input type="radio" name="semaine" checked={d === date} onChange={() => onChoisir(d)} />
          <span>
            {d === aujourdhui ? 'Aujourd’hui' : majuscule(formaterJour(versDate(d)))}
            {d === enCours && ' (semaine en cours)'}
          </span>
        </label>
      ))}
    </fieldset>
  )
}
