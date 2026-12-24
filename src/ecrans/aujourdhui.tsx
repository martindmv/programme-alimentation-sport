import {
  FACTEUR_ACTIVITE,
  KCAL_PAR_G,
  LIPIDES_MIN_G_PAR_KG,
  PROTEINES_G_PAR_KG,
  calculerObjectifNutritionnel,
  type ObjectifNutritionnel,
} from '../alimentation/objectif'
import {
  MOMENTS_REPAS,
  alimentsManges,
  kcalRepas,
  prochainRepas,
  type Journee,
  type RepasDuJour,
} from '../alimentation/journee'
import { BarreCalories } from '../composants/barre-calories'
import { Bouton, BoutonMange, Coche } from '../composants/bouton'
import { EtatVide } from '../composants/etats'
import { Pastille } from '../composants/pastille'
import { formaterNombre } from '../format'
import type { Profil } from '../profil/profil'

interface PropsAujourdhui {
  profil: Profil
  /** Les repas du jour ; absents tant que rien ne les relie au Menu de la semaine. */
  journee?: Journee
  onMange?: (idRepas: string, mange: boolean) => void
}

const n = formaterNombre
const centiemes = (c: number) => n(c / 100, 2)

export function Aujourdhui({ profil, journee, onMange = () => {} }: PropsAujourdhui) {
  // Dérivé du Profil à chaque rendu : il suit toute modification faite dans les Réglages.
  const objectif = calculerObjectifNutritionnel(profil)
  return (
    <div class="aujourdhui">
      <div class="colonne-principale">
        {journee ? (
          <>
            <BilanJour journee={journee} objectifKcal={journee.cibleKcal ?? objectif.calories} />
            <Frise journee={journee} onMange={onMange} />
          </>
        ) : (
          <EtatVide titre="Vos repas du jour arriveront ici" action={<a href="#/menu">Voir le Menu de la semaine</a>}>
            Cet écran ne les affiche pas encore. En attendant, le Menu de la semaine dit quels Batchs cuisiner, quand, et
            quels déjeuners et dîners ils couvrent.
          </EtatVide>
        )}
      </div>
      <ObjectifJour objectif={objectif} profil={profil} afficherCalories={!journee} />
    </div>
  )
}

function BilanJour({ journee, objectifKcal }: { journee: Journee; objectifKcal: number }) {
  const manges = alimentsManges(journee)
  const total = manges.reduce((somme, a) => somme + a.kcal, 0)
  const reste = objectifKcal - total
  return (
    <section class="bilan-jour" aria-labelledby="titre-bilan">
      <h2 id="titre-bilan" class="visuellement-cache">
        Calories mangées
      </h2>
      <p class="total">
        <strong>{n(total)}</strong> sur {n(objectifKcal)} kcal
      </p>
      <BarreCalories aliments={manges} objectifKcal={objectifKcal} />
      <p class="reste">
        {reste > 0 ? `Encore ${n(reste)} kcal à manger aujourd’hui.` : 'Objectif du jour atteint.'}
      </p>
    </section>
  )
}

function Frise({ journee, onMange }: { journee: Journee; onMange: (idRepas: string, mange: boolean) => void }) {
  const prochain = prochainRepas(journee)
  return (
    <section aria-labelledby="titre-repas">
      <h2 id="titre-repas" class="visuellement-cache">
        Repas du jour
      </h2>
      <ol class="frise">
        {journee.repas.map((repas) => (
          <Repas
            key={repas.id}
            repas={repas}
            prochain={repas === prochain}
            onMange={(mange) => onMange(repas.id, mange)}
          />
        ))}
      </ol>
    </section>
  )
}

function Repas({
  repas,
  prochain,
  onMange,
}: {
  repas: RepasDuJour
  prochain: boolean
  onMange: (mange: boolean) => void
}) {
  const moment = MOMENTS_REPAS[repas.moment]
  const etat = repas.mange ? 'mange' : prochain ? 'prochain' : 'a-venir'
  return (
    <li class={`repas ${etat}`} aria-current={prochain ? 'step' : undefined}>
      <span class="noeud" aria-hidden="true">
        {repas.mange && <Coche />}
      </span>
      <div class="corps">
        <div class="ligne-titre">
          <h3>{moment}</h3>
          <span class="kcal">{n(kcalRepas(repas))} kcal</span>
        </div>
        <p class="plat">
          {repas.plat}
          {repas.precision && <span class="precision">, {repas.precision}</span>}
        </p>
        <ul class="aliments">
          {repas.aliments.map((aliment, i) => (
            <li key={i}>
              <Pastille aliment={aliment.nom} />
              {aliment.nom} {aliment.quantite}
            </li>
          ))}
        </ul>
        {repas.mange || prochain ? (
          <BoutonMange mange={repas.mange} repas={moment.toLowerCase()} compact={repas.mange} onChange={onMange} />
        ) : (
          <Bouton
            variante="discret"
            class="discret-mange"
            aria-pressed={false}
            aria-label={`Mangé : ${moment.toLowerCase()}`}
            onClick={() => onMange(true)}
          >
            Mangé
          </Bouton>
        )}
      </div>
    </li>
  )
}

function ObjectifJour({
  objectif,
  profil,
  afficherCalories,
}: {
  objectif: ObjectifNutritionnel
  profil: Profil
  afficherCalories: boolean
}) {
  const { calories, proteinesG, lipidesMinG, glucidesG, detail } = objectif
  return (
    <section class="objectif-jour" aria-labelledby="titre-objectif">
      <h2 id="titre-objectif">Objectif nutritionnel</h2>
      {afficherCalories && (
        <p class="calories-cible">
          <strong>{n(calories)}</strong> kcal par jour
        </p>
      )}
      <dl class="macros">
        {!afficherCalories && (
          <>
            <dt>Calories</dt>
            <dd>{n(calories)} kcal</dd>
          </>
        )}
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
            <strong>Glucides : le reste des calories</strong>, soit {n(glucidesG)} g, l’énergie des Séances. Le
            total peut s’écarter de 1 ou 2 kcal de l’objectif : les glucides sont arrondis au gramme.
          </li>
        </ol>
        <p class="discret">
          Ces chiffres sont un point de départ : chaque Bilan les révisera selon l’évolution du Poids tendance.
        </p>
      </details>
    </section>
  )
}
