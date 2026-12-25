import { useState } from 'preact/hooks'
import type { ComponentChildren } from 'preact'
import { INGREDIENTS } from '../alimentation/catalogue-ingredients'
import { aSortirDuCongelateur, batchsACuisiner, portionsEnTrop, type BatchACuisiner } from '../alimentation/du-jour'
import { surplusDuBatch, type Cuisson, type MenuSuivi } from '../alimentation/glissement'
import { conseilCuisson, nomsDesSports } from '../alimentation/jour-de-sport'
import { libelleBesoin } from '../alimentation/liste-de-courses'
import type { MenuSemaine } from '../alimentation/menu'
import { Bouton } from '../composants/bouton'
import { Pastille } from '../composants/pastille'
import { SaisiePoids } from '../composants/saisie-poids'
import { versDate, type JourIso } from '../dates'
import { seanceEnCours, seancesFaites, type SeanceSuivie } from '../entrainement/deroule'
import { suggererJours, type SportDeclare } from '../entrainement/jours-suggeres'
import { nomSeance } from '../entrainement/rotation'
import { formaterJourCourt, formaterNombre } from '../format'
import { libelleBilan, libelleProchainBilan, prochainBilan, type SuiviPoids } from '../profil/bilan'
import { PESEES_MIN, poidsTendance, type Pesee } from '../profil/pesees'
import type { Profil } from '../profil/profil'
import { libelleSurplus } from './repas-hors-plan'

/** Ce qu'il y a à faire aujourd'hui en dehors des repas : Pesée, Séance, cuisine et congélateur. */
export function AFaire({
  profil,
  aujourdhui,
  menus,
  suivis,
  sports,
  seances,
  poids,
  onPesee,
  onCuisine,
}: {
  profil: Profil
  aujourdhui: JourIso
  menus: readonly MenuSemaine[]
  suivis: readonly MenuSuivi[]
  sports: readonly SportDeclare[]
  seances: readonly SeanceSuivie[]
  poids: SuiviPoids
  onPesee: (pesee: Pesee) => Promise<boolean>
  onCuisine: (cuisson: Cuisson, cuisine: boolean) => void
}) {
  return (
    <section class="a-faire" aria-labelledby="titre-a-faire">
      <h2 id="titre-a-faire">À faire aujourd’hui</h2>
      <ul>
        <PeseeDuJour key={aujourdhui} poids={poids} aujourdhui={aujourdhui} onPesee={onPesee} />
        <SeanceDuJour profil={profil} aujourdhui={aujourdhui} sports={sports} seances={seances} />
        {batchsACuisiner(suivis, sports, aujourdhui).map((aCuisiner) => (
          <Cuisine
            key={`${aCuisiner.menu.dateCourses} ${aCuisiner.recette.id}`}
            aCuisiner={aCuisiner}
            sports={sports}
            aujourdhui={aujourdhui}
            congelateur={profil.congelateur}
            onCuisine={onCuisine}
          />
        ))}
        {aSortirDuCongelateur(menus, suivis, sports, aujourdhui, profil.congelateur).map(({ recette, ingredients }) => (
          <Tache key={`sortir ${recette.id}`} titre="À sortir du congélateur">
            <ul class="aliments">
              {ingredients.map(({ ingredient, g }) => (
                <li key={ingredient}>
                  <Pastille aliment={INGREDIENTS[ingredient].nom} />
                  {INGREDIENTS[ingredient].nom} {libelleBesoin(ingredient, g)}
                </li>
              ))}
            </ul>
            <p class="discret">À mettre au frigo pour cuisiner « {recette.nom} » demain.</p>
          </Tache>
        ))}
        {portionsEnTrop(suivis, aujourdhui, profil.congelateur).map(({ recette, ...surplus }) => (
          <Tache key={`surplus ${recette.id}`} titre={recette.nom}>
            <p>{libelleSurplus(surplus)}</p>
            <p class="discret">
              Pas de repas libre à temps pour {surplus.portions > 1 ? 'elles' : 'elle'}.
              {surplus.aCongeler && ` À faire au plus tard ${formaterJourCourt(versDate(surplus.jusquau))}.`}
            </p>
          </Tache>
        ))}
      </ul>
    </section>
  )
}

function Tache({ titre, action, children }: { titre: string; action?: ComponentChildren; children?: ComponentChildren }) {
  return (
    <li>
      <div class="ligne-titre">
        <h3>{titre}</h3>
        {action}
      </div>
      {children}
    </li>
  )
}

/** La Pesée du matin, le Poids tendance qu'elle donne, et le Bilan le jour où il se fait. */
function PeseeDuJour({
  poids: { pesees, bilans },
  aujourdhui,
  onPesee,
}: {
  poids: SuiviPoids
  aujourdhui: JourIso
  onPesee: (pesee: Pesee) => Promise<boolean>
}) {
  const [modification, setModification] = useState(false)
  const pesee = pesees.find((p) => p.jour === aujourdhui)
  const tendance = poidsTendance(pesees, aujourdhui)
  const dernier = bilans.at(-1)
  const prochain = prochainBilan(pesees, dernier, aujourdhui)

  return (
    <li>
      {pesee && !modification ? (
        <div class="ligne-titre">
          <h3>Pesée</h3>
          <span class="valeur">
            {formaterNombre(pesee.poidsKg, 1)} kg
            <Bouton variante="discret" aria-label="Modifier la Pesée" onClick={() => setModification(true)}>
              Modifier
            </Bouton>
          </span>
        </div>
      ) : (
        <SaisiePoids
          libelle="Pesée du matin"
          aide="À jeun, après être passé aux toilettes."
          poidsKg={pesee?.poidsKg}
          focus={modification}
          onEnregistrer={async (poidsKg) => {
            if (await onPesee({ jour: aujourdhui, poidsKg })) setModification(false)
          }}
          onAnnuler={modification ? () => setModification(false) : undefined}
        />
      )}
      {pesees.length > 0 && (
        <p class="tendance">
          {tendance ? (
            <>
              Poids tendance : <strong>{formaterNombre(tendance.poidsKg, 1)} kg</strong>
            </>
          ) : (
            `Poids tendance dès ${PESEES_MIN} Pesées sur 7 jours`
          )}
          <a href="#/suivi">Voir le Suivi</a>
        </p>
      )}
      {/* Toujours présent, pour que les lecteurs d'écran annoncent le Bilan quand il se fait. */}
      <div role="status">
        {dernier?.jour === aujourdhui ? (
          <p>
            <strong>Bilan.</strong> {libelleBilan(dernier)}
          </p>
        ) : (
          (prochain.etat === 'attendu' || prochain.etat === 'reporte') && (
            <p class="discret">{libelleProchainBilan(prochain)}</p>
          )
        )}
      </div>
    </li>
  )
}

/** La Séance en cours, sinon la Prochaine Séance si elle est suggérée aujourd'hui. */
function SeanceDuJour({
  profil,
  aujourdhui,
  sports,
  seances,
}: {
  profil: Profil
  aujourdhui: JourIso
  sports: readonly SportDeclare[]
  seances: readonly SeanceSuivie[]
}) {
  const enCours = seanceEnCours(seances)
  if (enCours) {
    return (
      <Tache titre="Séance en cours" action={<a href="#/seance">Reprendre</a>}>
        <p>{nomSeance(enCours.seance)}</p>
      </Tache>
    )
  }
  const prochaine = suggererJours({ profil, faites: seancesFaites(seances), sports, aujourdhui })[0]!
  if (prochaine.jour !== aujourdhui) return null
  return (
    <Tache titre="Prochaine Séance" action={<a href="#/seance">Voir la Séance</a>}>
      <p>{prochaine.seance.nom}, suggérée aujourd’hui</p>
    </Tache>
  )
}

function Cuisine({
  aCuisiner: { menu, batch, recette, fait, sport },
  sports,
  aujourdhui,
  congelateur,
  onCuisine,
}: {
  aCuisiner: BatchACuisiner
  sports: readonly SportDeclare[]
  aujourdhui: JourIso
  congelateur: boolean
  onCuisine: (cuisson: Cuisson, cuisine: boolean) => void
}) {
  const noter = (cuisine: boolean) =>
    onCuisine({ dateCourses: menu.dateCourses, recette: recette.id, jour: aujourdhui }, cuisine)
  if (fait) {
    return (
      <Tache
        titre="Batch cuisiné"
        action={
          <Bouton variante="discret" aria-label={`Annuler la cuisson : ${recette.nom}`} onClick={() => noter(false)}>
            Annuler
          </Bouton>
        }
      >
        <p>{recette.nom}</p>
      </Tache>
    )
  }
  const surplus = surplusDuBatch(batch, congelateur)
  const ceJour = batch.dateLimiteCuisson === aujourdhui
  return (
    <Tache titre={`Batch à cuisiner ${ceJour ? 'aujourd’hui' : 'au plus tard demain'}`}>
      <p>
        {recette.nom}, {batch.portions} portions{surplus && ` dont ${libelleSurplus(surplus)}`}
      </p>
      <p class="discret">
        {recette.tempsActifMin} min de Temps actif
        {recette.tempsPassifMin > 0 && `, puis ${recette.tempsPassifMin} min de cuisson sans surveillance`}.
      </p>
      {sport && (
        <p class="alerte">
          Jour de {nomsDesSports(sports.filter((s) => s.jour === batch.dateLimiteCuisson))}{ceJour ? '' : ' demain'}.{' '}
          {sport.laVeille ? 'Cuisinez plutôt aujourd’hui.' : conseilCuisson(false)}
        </p>
      )}
      <Bouton variante="secondaire" aria-label={`C’est cuisiné : ${recette.nom}`} onClick={() => noter(true)}>
        C’est cuisiné
      </Bouton>
    </Tache>
  )
}
