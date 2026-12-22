import {
  FACTEUR_ACTIVITE,
  KCAL_PAR_G,
  LIPIDES_MIN_G_PAR_KG,
  PROTEINES_G_PAR_KG,
  calculerObjectifNutritionnel,
  type ObjectifNutritionnel,
} from '../alimentation/objectif'
import { formaterNombre } from '../format'
import type { Profil } from '../profil/profil'

export function Aujourdhui({ profil }: { profil: Profil }) {
  // Dérivé du Profil à chaque rendu : il suit toute modification faite dans les Réglages.
  const objectif = calculerObjectifNutritionnel(profil)
  return (
    <>
      <CarteObjectif objectif={objectif} profil={profil} />
      <section class="carte">
        <h2>Bienvenue</h2>
        <p>
          C’est ici que s’afficheront chaque jour la Prochaine Séance, les Repas principaux et les Formules à
          préparer.
        </p>
        <p class="discret">
          L’app fonctionne sans connexion et garde tout sur cet appareil. Pensez à exporter vos données depuis les
          Réglages.
        </p>
      </section>
    </>
  )
}

const n = formaterNombre
const centiemes = (c: number) => n(c / 100, 2)

function CarteObjectif({ objectif, profil }: { objectif: ObjectifNutritionnel; profil: Profil }) {
  const { calories, proteinesG, lipidesMinG, glucidesG, detail } = objectif
  return (
    <section class="carte objectif">
      <h2>Objectif nutritionnel</h2>
      <p class="calories">
        <strong>{n(calories)}</strong> kcal par jour
      </p>
      <dl class="infos">
        <dt>Protéines</dt>
        <dd>{n(proteinesG)} g</dd>
        <dt>Lipides</dt>
        <dd>au moins {n(lipidesMinG)} g</dd>
        <dt>Glucides</dt>
        <dd>{n(glucidesG)} g</dd>
      </dl>

      <details class="explication">
        <summary>D’où viennent ces chiffres ?</summary>
        <ol>
          <li>
            <strong>Métabolisme de base : {n(detail.metabolismeDeBase)} kcal.</strong> Ce que le corps dépense au
            repos, calculé par la formule de Mifflin-St Jeor depuis la taille ({n(profil.tailleCm)} cm), le poids (
            {n(profil.poidsKg, 1)} kg), l’âge ({profil.age} ans) et le sexe.
          </li>
          <li>
            <strong>
              × {n(detail.facteurActivite, 2)} pour l’activité : {n(detail.depenseJournaliere)} kcal.
            </strong>{' '}
            On part de {centiemes(FACTEUR_ACTIVITE.baseCentiemes)} pour une vie plutôt sédentaire hors sport, puis
            on ajoute {centiemes(FACTEUR_ACTIVITE.parSeanceCentiemes)} par Séance ({profil.seancesParSemaine} par
            semaine)
            {detail.sportsAnnexesParSemaine > 0 && (
              <>
                {' '}
                et {centiemes(FACTEUR_ACTIVITE.parSportAnnexeCentiemes)} par Sport annexe (
                {n(detail.sportsAnnexesParSemaine, 2)} fois par semaine en moyenne)
              </>
            )}
            .
            {detail.facteurPlafonne && <> Le facteur est plafonné à {centiemes(FACTEUR_ACTIVITE.plafondCentiemes)}.</>}
          </li>
          <li>
            <strong>
              + {n(detail.surplusKcal)} kcal pour la prise de masse : {n(calories)} kcal
            </strong>{' '}
            (arrondi à la dizaine). De quoi prendre {n(detail.priseViseeG.min)} à {n(detail.priseViseeG.max)} g par
            semaine, sans trop de gras.
          </li>
          <li>
            <strong>Protéines : {n(PROTEINES_G_PAR_KG, 1)} g par kg</strong>, soit {n(proteinesG)} g (
            {n(proteinesG * KCAL_PAR_G.proteines)} kcal), pour construire du muscle.
          </li>
          <li>
            <strong>Lipides : au moins {n(LIPIDES_MIN_G_PAR_KG, 1)} g par kg</strong>, soit {n(lipidesMinG)} g (
            {n(lipidesMinG * KCAL_PAR_G.lipides)} kcal), pour l’équilibre hormonal.
          </li>
          <li>
            <strong>Glucides : le reste des calories</strong>, soit {n(glucidesG)} g, l’énergie des Séances.
          </li>
        </ol>
        <p class="discret">
          Ces chiffres sont un point de départ : chaque Bilan les révisera selon l’évolution du Poids tendance.
        </p>
      </details>
    </section>
  )
}
