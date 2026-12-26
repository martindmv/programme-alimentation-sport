import { useState } from 'preact/hooks'
import { RECETTES } from '../alimentation/base-recettes'
import { INGREDIENTS, type IdIngredient } from '../alimentation/catalogue-ingredients'
import type { LotReserve, Suivi } from '../alimentation/glissement'
import { memeRepas, type MenuSemaine } from '../alimentation/menu'
import { inventaire, lotAjoute, type LotAuCongelateur } from '../alimentation/reserve'
import { Bouton } from '../composants/bouton'
import { Pastille } from '../composants/pastille'
import { versDate, type JourIso } from '../dates'
import { formaterDate, formaterJour } from '../format'
import { libelleRepas } from './repas-hors-plan'

const portions = (n: number) => `${n} portion${n > 1 ? 's' : ''}`

const RECETTES_CONGELABLES = RECETTES.filter((r) => r.congelable).sort((a, b) => a.nom.localeCompare(b.nom, 'fr'))

/** Le plus grand nombre de portions que l'on ajoute à la main en une fois. */
const PORTIONS_AJOUTEES_MAX = 6

/** L'inventaire de la Réserve, à corriger quand il ne dit plus ce qu'il y a au congélateur. */
export function Reserve({
  menus,
  suivi,
  aujourdhui,
  onLot,
}: {
  menus: readonly MenuSemaine[]
  suivi: Suivi
  aujourdhui: JourIso
  /** Garde ce lot, nouveau ou corrigé ; rend faux si rien n'a été enregistré. */
  onLot: (lot: LotReserve) => Promise<boolean>
}) {
  /** La dernière correction, et le lot d'avant pour l'annuler. */
  const [corrige, setCorrige] = useState<{ texte: string; avant?: LotReserve } | undefined>(undefined)
  const [enCours, setEnCours] = useState(false)
  const lots = inventaire(menus, suivi, aujourdhui)
  const total = lots.reduce((somme, l) => somme + l.portions, 0)

  const enregistrer = async (lot: LotReserve, texte: string, avant?: LotReserve) => {
    setEnCours(true)
    try {
      const enregistre = await onLot(lot)
      if (enregistre) setCorrige({ texte, avant })
      return enregistre
    } finally {
      setEnCours(false)
    }
  }

  const corriger = ({ lot, recette, prevues }: LotAuCongelateur, ecart: 1 | -1) => {
    const apres = { ...lot, correction: lot.correction + ecart }
    const reserve = suivi.reserve.map((l) => (l.id === lot.id ? apres : l))
    const encorePrevues = inventaire(menus, { ...suivi, reserve }, aujourdhui).find((l) => l.lot.id === lot.id)?.prevues ?? []
    const perdus = prevues.filter((r) => !encorePrevues.some((e) => memeRepas(e, r)))
    const texte = [
      `« ${recette.nom} » : 1 portion ${ecart > 0 ? 'ajoutée' : 'retirée'}.`,
      ...perdus.map((r) => `Plus de portion pour ${libelleRepas(r)}.`),
    ].join(' ')
    void enregistrer(apres, texte, lot)
  }

  return (
    <details class="explication reserve">
      <summary>Réserve : {total === 0 ? 'aucune portion' : portions(total)}</summary>
      {lots.length === 0 ? (
        <p class="discret">
          Les portions que vous congelez arrivent ici, puis couvrent des repas des Menus suivants. Sur l’écran
          Aujourd’hui, touchez « C’est congelé » quand un Batch laisse des portions en trop.
        </p>
      ) : (
        <ul class="lots">
          {lots.map((l) => (
            <Lot key={l.lot.id} lot={l} disabled={enCours} onCorriger={(ecart) => corriger(l, ecart)} />
          ))}
        </ul>
      )}
      {/* Toujours présent, pour que les lecteurs d'écran annoncent son contenu quand il arrive. */}
      <div class="correction" role="status">
        {corrige && (
          <>
            <p>{corrige.texte}</p>
            {corrige.avant && (
              <Bouton
                variante="discret"
                disabled={enCours}
                aria-label="Annuler cette correction de la Réserve"
                onClick={() => void enregistrer(corrige.avant!, 'Correction annulée.')}
              >
                Annuler
              </Bouton>
            )}
          </>
        )}
      </div>
      <Ajout
        aujourdhui={aujourdhui}
        disabled={enCours}
        onAjouter={(lot) => enregistrer(lot, `${portions(lot.portions)} en plus dans la Réserve.`)}
      />
    </details>
  )
}

function Lot({
  lot: { lot, recette, legumes, portions: nombre, prevues, tropVieux, proposeDes },
  disabled,
  onCorriger,
}: {
  lot: LotAuCongelateur
  disabled: boolean
  onCorriger: (ecart: 1 | -1) => void
}) {
  const pluriel = nombre > 1
  return (
    <li>
      <h3>{recette.nom}</h3>
      <div class="compte">
        <span>
          <strong>{portions(nombre)}</strong>, congelée{pluriel && 's'} le {formaterDate(lot.congeleLe)}
        </span>
        <button
          type="button"
          class="bascule"
          disabled={disabled}
          aria-label={`Retirer 1 portion : ${recette.nom}`}
          onClick={() => onCorriger(-1)}
        >
          −
        </button>
        <button
          type="button"
          class="bascule"
          disabled={disabled}
          aria-label={`Ajouter 1 portion : ${recette.nom}`}
          onClick={() => onCorriger(1)}
        >
          +
        </button>
      </div>
      {legumes.length > 0 && (
        <ul class="aliments">
          {legumes.map((id) => (
            <li key={id}>
              <Pastille aliment={INGREDIENTS[id].nom} />
              {INGREDIENTS[id].nom}
            </li>
          ))}
        </ul>
      )}
      {prevues.length > 0 && <p>Au Menu : {prevues.map(libelleRepas).join(', ')}</p>}
      {prevues.length < nombre &&
        (tropVieux ? (
          <p class="alerte">Plus de 3 mois au congélateur : à manger vite, les Menus n’y puisent plus.</p>
        ) : (
          proposeDes && (
            <p class="discret">
              Proposée{pluriel && 's'} au Menu à partir du {formaterJour(versDate(proposeDes))}, 2 semaines après la cuisson.
            </p>
          )
        ))}
    </li>
  )
}

/** Ajouter des portions congelées sans que l'app le sache. */
function Ajout({
  aujourdhui,
  disabled,
  onAjouter,
}: {
  aujourdhui: JourIso
  disabled: boolean
  onAjouter: (lot: LotReserve) => Promise<boolean>
}) {
  const [ouvert, setOuvert] = useState(false)
  const [recette, setRecette] = useState(RECETTES_CONGELABLES[0]!)
  const [legumes, setLegumes] = useState<IdIngredient[]>(recette.legumesVariables.map((e) => e.options[0]!))
  const [nombre, setNombre] = useState(1)
  const [congeleLe, setCongeleLe] = useState(aujourdhui)

  if (!ouvert) {
    return (
      <Bouton variante="discret" onClick={() => setOuvert(true)}>
        Ajouter des portions
      </Bouton>
    )
  }
  const choisir = (id: string) => {
    const choisie = RECETTES_CONGELABLES.find((r) => r.id === id)!
    setRecette(choisie)
    setLegumes(choisie.legumesVariables.map((e) => e.options[0]!))
  }
  const dateValable = congeleLe !== '' && congeleLe <= aujourdhui
  return (
    <form
      class="ajout"
      onSubmit={(e) => {
        e.preventDefault()
        if (!dateValable) return
        void onAjouter(lotAjoute({ recette: recette.id, legumes, congeleLe, portions: nombre })).then(
          (enregistre) => enregistre && setOuvert(false),
        )
      }}
    >
      <label>
        <span>Recette</span>
        <select value={recette.id} onChange={(e) => choisir(e.currentTarget.value)}>
          {RECETTES_CONGELABLES.map((r) => (
            <option key={r.id} value={r.id}>
              {r.nom}
            </option>
          ))}
        </select>
      </label>
      {recette.legumesVariables.map(({ options }, i) => (
        <label key={`${recette.id} ${i}`}>
          <span>Légume</span>
          <select
            value={legumes[i]}
            onChange={(e) => {
              const legume = e.currentTarget.value as IdIngredient
              setLegumes(legumes.map((l, j) => (j === i ? legume : l)))
            }}
          >
            {options.map((id) => (
              <option key={id} value={id}>
                {INGREDIENTS[id].nom}
              </option>
            ))}
          </select>
        </label>
      ))}
      <label>
        <span>Portions</span>
        <select value={nombre} onChange={(e) => setNombre(Number(e.currentTarget.value))}>
          {Array.from({ length: PORTIONS_AJOUTEES_MAX }, (_, i) => (
            <option key={i} value={i + 1}>
              {i + 1}
            </option>
          ))}
        </select>
      </label>
      <label>
        <span>Congelé le</span>
        <input
          type="date"
          required
          max={aujourdhui}
          value={congeleLe}
          onInput={(e) => setCongeleLe(e.currentTarget.value)}
        />
      </label>
      <div class="actions">
        <Bouton type="submit" variante="secondaire" disabled={disabled}>
          Ajouter
        </Bouton>
        <Bouton variante="discret" onClick={() => setOuvert(false)}>
          Annuler
        </Bouton>
      </div>
    </form>
  )
}
