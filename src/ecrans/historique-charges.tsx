import { versDate } from '../dates'
import { EXERCICES, type IdExercice } from '../entrainement/catalogue-exercices'
import type { SeanceSuivie } from '../entrainement/deroule'
import { libelleSeries } from '../entrainement/libelles'
import { historiqueExercice } from '../entrainement/progression'
import { formaterJour } from '../format'

/** Ce qui a été fait à chaque exercice, le plus récemment pratiqué en premier. `faites` : dans l'ordre. */
export function HistoriqueCharges({ faites }: { faites: readonly SeanceSuivie[] }) {
  const exercices = new Set<IdExercice>(faites.toReversed().flatMap((s) => s.exercices.map((e) => e.exercice)))
  return (
    <section class="historique" aria-labelledby="titre-historique">
      <h2 id="titre-historique">Historique des charges</h2>
      {exercices.size === 0 ? (
        <p class="discret">Vos charges et répétitions s’inscriront ici, exercice par exercice, après la première Séance.</p>
      ) : (
        <ul>
          {[...exercices].map((id) => {
            const executions = historiqueExercice(faites, id).reverse()
            return (
              <li key={id}>
                <details>
                  <summary>
                    <span class="nom">{EXERCICES[id].nom}</span>
                    <span class="precision">{libelleSeries(executions[0]!.series)}</span>
                  </summary>
                  <dl>
                    {executions.map((e, i) => (
                      <div key={i}>
                        <dt>
                          {formaterJour(versDate(e.jour))}
                          {e.decharge && ' (Décharge)'}
                        </dt>
                        <dd>{libelleSeries(e.series)}</dd>
                      </div>
                    ))}
                  </dl>
                </details>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
