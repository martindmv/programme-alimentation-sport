import { recetteDuBatch, surplusDuBatch, type BatchSuivi, type MenuSuivi, type Surplus } from '../alimentation/glissement'
import { memeRepas, type RepasPrincipal } from '../alimentation/menu'
import { ajouterJours, versDate, type JourIso } from '../dates'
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

const parmi = (liste: readonly RepasPrincipal[], repas: RepasPrincipal) => liste.some((r) => memeRepas(r, repas))

/** Ce que la déclaration d'un Repas hors plan, ou son annulation, a changé aux portions. */
export function libelleGlissement(
  avant: readonly MenuSuivi[],
  apres: readonly MenuSuivi[],
  horsPlan: boolean,
  congelateur: boolean,
  aujourdhui: JourIso,
): string {
  const batchs = (suivis: readonly MenuSuivi[]): BatchSuivi[] => suivis.flatMap((m) => m.batchs)
  const anciens = batchs(avant)
  const nouveaux = batchs(apres)
  const deLaReserve = (suivis: readonly MenuSuivi[]) => suivis.flatMap((m) => m.reserve.flatMap((r) => r.repas))
  const repas = (suivis: readonly MenuSuivi[]) =>
    JSON.stringify([...batchs(suivis).map((b) => b.repas), deLaReserve(suivis)])
  const bouge = repas(avant) !== repas(apres)
  if (!horsPlan) return `Repas hors plan annulé.${bouge ? ' Les portions reprennent leur place.' : ''}`

  const laissees = nouveaux.flatMap((batch, i) => {
    const surplus = surplusDuBatch(batch, congelateur)
    const deja = surplusDuBatch(anciens[i]!, congelateur)?.portions ?? 0
    return surplus && surplus.portions > deja
      ? [`«\u00a0${recetteDuBatch(batch).nom}\u00a0»\u00a0: ${libelleSurplus({ ...surplus, portions: surplus.portions - deja })}.`]
      : []
  })
  const liberees = deLaReserve(avant).length - deLaReserve(apres).length
  const enReserve = liberees > 0 ? [`${liberees} portion${liberees > 1 ? 's restent' : ' reste'} en Réserve.`] : []
  // Un repas de la Réserve d'aujourd'hui ou de demain : sa portion est peut-être déjà au frigo.
  const decongelee =
    liberees > 0 &&
    deLaReserve(avant).some((r) => r.date <= ajouterJours(aujourdhui, 1) && !parmi(deLaReserve(apres), r))
      ? ['Déjà décongelée, elle ne se recongèle pas : mangez-la vite et retirez-la de la Réserve, dans le Menu.']
      : []
  return ['Repas hors plan noté.', ...(bouge ? ['Les portions suivantes glissent au prochain repas libre.'] : []), ...laissees, ...enReserve, ...decongelee].join(' ')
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
