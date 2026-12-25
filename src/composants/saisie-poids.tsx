import { useLayoutEffect, useRef, useState } from 'preact/hooks'
import { lirePoids } from '../profil/pesees'
import { BORNES } from '../profil/profil'
import { Bouton } from './bouton'
import { Champ } from './champ'

interface PropsSaisiePoids {
  libelle: string
  aide?: string
  /** Le poids à corriger, en kilos ; absent pour une nouvelle Pesée. */
  poidsKg?: number
  /** Le formulaire s'ouvre à la suite d'un geste : on peut taper tout de suite. */
  focus?: boolean
  onEnregistrer: (poidsKg: number) => Promise<unknown>
  onAnnuler?: () => void
}

/** La saisie d'une Pesée, nouvelle ou à corriger ; elle ne rend que des poids lisibles et plausibles. */
export function SaisiePoids({ libelle, aide, poidsKg, focus = false, onEnregistrer, onAnnuler }: PropsSaisiePoids) {
  const [saisie, setSaisie] = useState(poidsKg === undefined ? '' : String(poidsKg).replace('.', ','))
  const [erreur, setErreur] = useState<string | undefined>(undefined)
  const formulaire = useRef<HTMLFormElement>(null)
  // Avant l'affichage, donc encore dans le geste : iOS n'ouvre le clavier qu'à cette condition.
  useLayoutEffect(() => {
    if (focus) formulaire.current?.querySelector('input')?.focus()
  }, [focus])

  const enregistrer = () => {
    const poids = lirePoids(saisie)
    if (poids === undefined) {
      setErreur(`Indiquez un poids entre ${BORNES.poidsKg.min} et ${BORNES.poidsKg.max} kg.`)
      return
    }
    setErreur(undefined)
    void onEnregistrer(poids)
  }
  return (
    <form
      ref={formulaire}
      class="saisie-poids"
      onSubmit={(e) => {
        e.preventDefault()
        enregistrer()
      }}
    >
      <Champ
        libelle={libelle}
        aide={aide}
        unite="kg"
        inputMode="decimal"
        value={saisie}
        erreur={erreur}
        onChange={setSaisie}
      />
      <div class="boutons">
        <Bouton type="submit" variante="secondaire">
          Enregistrer
        </Bouton>
        {onAnnuler && (
          <Bouton variante="discret" onClick={onAnnuler}>
            Annuler
          </Bouton>
        )}
      </div>
    </form>
  )
}
