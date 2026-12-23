import { useId } from 'preact/hooks'

interface PropsChamp {
  libelle: string
  value: string
  /** Reçoit le texte saisi, tel quel. */
  onChange?: (texte: string) => void
  /** Clavier proposé sur téléphone : chiffres seuls, chiffres et virgule… */
  inputMode?: 'text' | 'numeric' | 'decimal'
  placeholder?: string
  /** Une phrase sous le libellé pour aider à répondre. */
  aide?: string
  /** Ce qui ne va pas et comment le corriger ; marque le champ comme invalide. */
  erreur?: string | null
  /** Unité affichée après la saisie : « kg », « cm »… */
  unite?: string
}

/** Un champ de saisie avec son libellé, son aide et son erreur, reliés pour les lecteurs d'écran. */
export function Champ({ libelle, aide, erreur, unite, value, onChange, inputMode = 'text', placeholder }: PropsChamp) {
  const id = useId()
  const idAide = aide ? `${id}-aide` : undefined
  const idErreur = erreur ? `${id}-erreur` : undefined
  const decrit = [idAide, idErreur].filter(Boolean).join(' ') || undefined

  return (
    <div class="champ">
      <label for={id}>{libelle}</label>
      {aide && (
        <p class="aide" id={idAide}>
          {aide}
        </p>
      )}
      <div class="saisie">
        <input
          id={id}
          type="text"
          autoComplete="off"
          inputMode={inputMode}
          placeholder={placeholder}
          value={value}
          onInput={(e) => onChange?.(e.currentTarget.value)}
          aria-invalid={erreur ? true : undefined}
          aria-describedby={decrit}
        />
        {unite && <span class="unite">{unite}</span>}
      </div>
      {erreur && (
        <p class="erreur-champ" id={idErreur}>
          {erreur}
        </p>
      )}
    </div>
  )
}
