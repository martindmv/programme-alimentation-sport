import { recetteDuBatch, surplusDuBatch, type BatchSuivi, type MenuSuivi, type Surplus } from '../alimentation/glissement'
import { memeRepas, type RepasPrincipal } from '../alimentation/menu'
import { versDate, type JourIso } from '../dates'
import { formaterJour, formaterJourCourt } from '../format'
import { majuscule } from '../profil/profil'

/** « samedi 26 au soir », « lundi 28 à midi » */
export function libelleRepas({ date, moment }: RepasPrincipal): string {
  return `${formaterJourCourt(versDate(date))} ${moment === 'dejeuner' ? 'à midi' : 'au soir'}`
}

/** « 1 portion à congeler », « 2 portions en trop, à manger au plus tard mardi 29 » */
export function libelleSurplus({ portions, aCongeler, jusquau }: Surplus): string {
  const nombre = `${portions} portion${portions > 1 ? 's' : ''}`
  return aCongeler
    ? `${nombre} à congeler`
    : `${nombre} en trop, à manger au plus tard ${formaterJourCourt(versDate(jusquau))}`
}

/** Ce que la déclaration d'un Repas hors plan, ou son annulation, a changé aux portions. */
export function libelleGlissement(
  avant: readonly MenuSuivi[],
  apres: readonly MenuSuivi[],
  horsPlan: boolean,
  congelateur: boolean,
): string {
  const batchs = (suivis: readonly MenuSuivi[]): BatchSuivi[] => suivis.flatMap((m) => m.batchs)
  const anciens = batchs(avant)
  const nouveaux = batchs(apres)
  const repas = (liste: readonly BatchSuivi[]) => JSON.stringify(liste.map((b) => b.repas))
  const bouge = repas(anciens) !== repas(nouveaux)
  if (!horsPlan) return `Repas hors plan annulé.${bouge ? ' Les portions reprennent leur place.' : ''}`

  const laissees = nouveaux.flatMap((batch, i) => {
    const surplus = surplusDuBatch(batch, congelateur)
    const deja = anciens[i]!.portions - anciens[i]!.repas.length
    return surplus && surplus.portions > deja
      ? [`«\u00a0${recetteDuBatch(batch).nom}\u00a0»\u00a0: ${libelleSurplus({ ...surplus, portions: surplus.portions - deja })}.`]
      : []
  })
  return ['Repas hors plan noté.', ...(bouge ? ['Les portions suivantes glissent au prochain repas libre.'] : []), ...laissees].join(' ')
}

/** Cocher les Repas principaux pris ailleurs, à venir ou passés : ils n'ont pas de portion de Batch. */
export function RepasHorsPlan({
  repas,
  repasHorsPlan,
  disabled = false,
  onDeclarer,
}: {
  /** Les repas que l'on peut déclarer, dans l'ordre. */
  repas: readonly RepasPrincipal[]
  repasHorsPlan: readonly RepasPrincipal[]
  disabled?: boolean
  onDeclarer: (repas: RepasPrincipal, horsPlan: boolean) => void
}) {
  const estHorsPlan = (r: RepasPrincipal) => repasHorsPlan.some((h) => memeRepas(h, r))
  const nombre = repas.filter(estHorsPlan).length
  const jours: JourIso[] = [...new Set(repas.map((r) => r.date))]
  if (jours.length === 0) return null
  return (
    <details class="explication hors-plan">
      <summary>Repas hors plan de la semaine : {nombre === 0 ? 'aucun' : nombre}</summary>
      <p class="discret">Resto, invitation… Touchez les repas pris ailleurs que sur un Batch, même après coup.</p>
      <ul aria-label={`Repas du ${formaterJour(versDate(jours[0]!))} au ${formaterJour(versDate(jours.at(-1)!))}`}>
        {jours.map((date) => (
          <li key={date}>
            <span>{majuscule(formaterJourCourt(versDate(date)))}</span>
            {(['dejeuner', 'diner'] as const).map((moment) => {
              const r = repas.find((x) => memeRepas(x, { date, moment }))
              if (!r) return <span key={moment} />
              return (
                <button
                  key={moment}
                  type="button"
                  class="bascule"
                  disabled={disabled}
                  aria-pressed={estHorsPlan(r)}
                  aria-label={`Hors plan : ${libelleRepas(r)}`}
                  onClick={() => onDeclarer(r, !estHorsPlan(r))}
                >
                  {moment === 'dejeuner' ? 'Midi' : 'Soir'}
                </button>
              )
            })}
          </li>
        ))}
      </ul>
    </details>
  )
}
