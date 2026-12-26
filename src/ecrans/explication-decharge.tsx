import { EXERCICES } from '../entrainement/catalogue-exercices'
import { DECHARGE, type MotifDecharge } from '../entrainement/decharge'
import { FicheDecharge } from './fiches-conseils'

/** Pourquoi la Séance est allégée, et comment. */
export function ExplicationDecharge({ motif }: { motif: MotifDecharge }) {
  const { apresSemaines, apresStagnations, dureeJours, partCharge } = DECHARGE
  return (
    <div>
      <h3>Semaine de Décharge</h3>
      <p>
        {motif.type === 'periode'
          ? `Vous vous entraînez depuis ${apresSemaines} semaines.`
          : `«\u00a0${EXERCICES[motif.exercice].nom}\u00a0» ne progresse plus depuis ${apresStagnations} Séances.`}{' '}
        Pendant {dureeJours} jours, une série de moins par exercice et des charges baissées de{' '}
        {Math.round((1 - partCharge) * 100)} % : de quoi récupérer pour repartir.
      </p>
      <FicheDecharge />
    </div>
  )
}
