import type { ComponentChildren } from 'preact'
import { Pastille } from './pastille'

/** Rien à montrer encore : dire pourquoi, et quoi faire pour que ça arrive. */
export function EtatVide({
  titre,
  children,
  action,
}: {
  titre: string
  children: ComponentChildren
  action?: ComponentChildren
}) {
  return (
    <div class="etat-vide">
      <div class="etal" aria-hidden="true">
        <Pastille aliment="banane" />
        <Pastille aliment="poireau" />
        <Pastille aliment="saumon" />
        <Pastille aliment="lait" />
      </div>
      <h2>{titre}</h2>
      <p>{children}</p>
      {action && <div class="action">{action}</div>}
    </div>
  )
}

/**
 * Squelette de la frise pendant un chargement. Il n'apparaît qu'après 300 ms :
 * un chargement éclair ne fait rien clignoter.
 */
export function Chargement({ libelle = 'Chargement des données de l’appareil' }: { libelle?: string }) {
  return (
    <div class="chargement" role="status" aria-busy="true">
      <span class="visuellement-cache">{libelle}</span>
      {['moyen', 'court', 'moyen'].map((largeur, i) => (
        <div key={i} class="ligne-fantome" aria-hidden="true">
          <span class="rond" />
          <span class="traits">
            <span class="trait court" />
            <span class={`trait ${largeur}`} />
          </span>
        </div>
      ))}
    </div>
  )
}

/** Ce qui n'a pas marché, comment s'en sortir, et l'action pour réessayer. */
export function Erreur({
  titre,
  children,
  action,
}: {
  titre: string
  children: ComponentChildren
  action?: ComponentChildren
}) {
  return (
    <div class="erreur" role="alert">
      <span class="signe" aria-hidden="true">
        !
      </span>
      <h2>{titre}</h2>
      <p>{children}</p>
      {action && <div class="action">{action}</div>}
    </div>
  )
}
