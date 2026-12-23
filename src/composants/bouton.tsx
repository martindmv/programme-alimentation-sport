import type { ComponentProps } from 'preact'

type Variante = 'principal' | 'secondaire' | 'discret' | 'danger'

interface PropsBouton extends ComponentProps<'button'> {
  variante?: Variante
  /** Action en cours : le bouton est désactivé et une roue tourne à côté du libellé. */
  enCours?: boolean
}

/**
 * Bouton standard. Un <button> nu a déjà le style principal : ce composant
 * sert surtout à choisir une variante et à montrer une action en cours.
 */
export function Bouton({
  variante = 'principal',
  enCours = false,
  disabled,
  type = 'button',
  class: classe,
  ...reste
}: PropsBouton) {
  const classes = [variante === 'principal' ? undefined : variante, classe].filter(Boolean).join(' ')
  return (
    <button
      {...reste}
      type={type}
      class={classes || undefined}
      disabled={disabled || enCours}
      aria-busy={enCours || undefined}
    />
  )
}

interface PropsBoutonMange {
  mange: boolean
  /** Le repas concerné, pour les lecteurs d'écran : « Mangé : goûter ». */
  repas: string
  /** Version basse, pour un repas déjà mangé ou dans une liste. */
  compact?: boolean
  onChange: (mange: boolean) => void
}

/**
 * Le bouton épais « Mangé » : il s'enfonce sous le doigt et reste enfoncé
 * une fois le repas mangé ; un second appui l'annule. Réservé à cette action.
 */
export function BoutonMange({ mange, repas, compact = false, onChange }: PropsBoutonMange) {
  return (
    <button
      type="button"
      class={compact ? 'bouton-mange compact' : 'bouton-mange'}
      aria-pressed={mange}
      aria-label={`Mangé : ${repas}`}
      onClick={() => onChange(!mange)}
    >
      {mange && <Coche />}
      Mangé
    </button>
  )
}

export function Coche() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4">
      <path d="M3 8.5l3.2 3.2L13 4.8" stroke-linecap="round" stroke-linejoin="round" />
    </svg>
  )
}
