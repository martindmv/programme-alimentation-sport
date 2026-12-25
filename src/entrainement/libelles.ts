import { joursEntre, versDate, type JourIso } from '../dates'
import { formaterJour, formaterJourCourt, formaterNombre } from '../format'
import { EXERCICES, type IdExercice } from './catalogue-exercices'
import type { SerieFaite } from './deroule'
import type { SportDeclare } from './jours-suggeres'
import type { ObjectifExercice } from './progression'

/** « 42,5 kg » */
export function libelleCharge(chargeKg: number): string {
  return `${formaterNombre(chargeKg, 2)} kg`
}

/** « 40 kg × 10, 10, 9 », « 20 kg × 10 puis 30 kg × 8 », « 12, 11, 10 répétitions » */
export function libelleSeries(series: readonly SerieFaite[]): string {
  const groupes: { chargeKg?: number; reps: number[] }[] = []
  for (const { chargeKg, reps } of series) {
    const dernier = groupes.at(-1)
    if (dernier && dernier.chargeKg === chargeKg) dernier.reps.push(reps)
    else groupes.push({ chargeKg, reps: [reps] })
  }
  return groupes
    .map(({ chargeKg, reps }) =>
      chargeKg === undefined
        ? `${reps.join(', ')} ${reps.length === 1 && reps[0] === 1 ? 'répétition' : 'répétitions'}`
        : `${libelleCharge(chargeKg)} × ${reps.join(', ')}`,
    )
    .join(' puis ')
}

/** « 3 séries de 6 à 10 répétitions par côté » */
export function libelleVolume(id: IdExercice, series: number, { reps }: ObjectifExercice): string {
  const fourchette = reps.min === reps.max ? `${reps.min}` : `${reps.min} à ${reps.max}`
  return `${series} série${series > 1 ? 's' : ''} de ${fourchette} répétitions${EXERCICES[id].parCote ? ' par côté' : ''}`
}

/** « 2:05 » */
export function libelleDuree(secondes: number): string {
  return `${Math.floor(secondes / 60)}:${String(secondes % 60).padStart(2, '0')}`
}

/** « aujourd’hui », « demain », puis « samedi 26 décembre » */
export function libelleJour(jour: JourIso, aujourdhui: JourIso, formater = formaterJour): string {
  const dans = joursEntre(aujourdhui, jour)
  return dans === 0 ? 'aujourd’hui' : dans === 1 ? 'demain' : formater(versDate(jour))
}

/** « foot aujourd’hui et tennis mercredi 30 » */
export function libelleSports(sports: readonly SportDeclare[], aujourdhui: JourIso): string {
  return new Intl.ListFormat('fr-FR').format(sports.map((s) => `${s.sport} ${libelleJour(s.jour, aujourdhui, formaterJourCourt)}`))
}
