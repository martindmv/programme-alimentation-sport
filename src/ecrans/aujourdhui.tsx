import { useCallback, useEffect, useRef, useState } from 'preact/hooks'
import type { ComponentChildren } from 'preact'
import { journeeDuJour, versRepasMange, type PortionsEnTrop } from '../alimentation/du-jour'
import {
  declarerHorsPlan,
  repasDuMenu,
  suivreMenus,
  type Cuisson,
  type LotReserve,
  type Suivi,
} from '../alimentation/glissement'
import {
  MOMENTS_REPAS,
  alimentsManges,
  kcalRepas,
  prochainRepas,
  type Journee,
  type RepasDuJour,
} from '../alimentation/journee'
import type { MenuSemaine, RepasPrincipal } from '../alimentation/menu'
import {
  FACTEUR_ACTIVITE,
  KCAL_PAR_G,
  LIPIDES_MIN_G_PAR_KG,
  PROTEINES_G_PAR_KG,
  calculerObjectifNutritionnel,
  type ObjectifNutritionnel,
} from '../alimentation/objectif'
import { congeler, vientDuBatch } from '../alimentation/reserve'
import { BarreCalories } from '../composants/barre-calories'
import { Bouton, BoutonMange, Coche } from '../composants/bouton'
import { Chargement, Erreur } from '../composants/etats'
import { Pastille } from '../composants/pastille'
import { versJour, type JourIso } from '../dates'
import type { SeanceSuivie } from '../entrainement/deroule'
import type { SportDeclare } from '../entrainement/jours-suggeres'
import { formaterNombre } from '../format'
import type { SuiviPoids } from '../profil/bilan'
import type { Pesee } from '../profil/pesees'
import type { Profil } from '../profil/profil'
import type { Base } from '../stockage/base'
import { baseApp } from '../stockage/base-app'
import { lireMenus } from '../stockage/menus'
import { enregistrerPesee, lireSuiviPoids } from '../stockage/pesees'
import { lireSeances } from '../stockage/seances'
import { lireSportsDeclares } from '../stockage/sports'
import {
  declarerRepasHorsPlan,
  enregistrerLot,
  lireSuivi,
  noterCuisson,
  noterRepasMange,
  supprimerLot,
} from '../stockage/suivi'
import { AFaire } from './a-faire'
import { FicheComplements, FicheHydratation, FicheLegumes, FicheSommeil } from './fiches-conseils'
import { RepasHorsPlan, libelleGlissement } from './repas-hors-plan'
import { useRepriseUnAutreJour } from './reprise'

interface Donnees {
  aujourdhui: JourIso
  menus: readonly MenuSemaine[]
  suivi: Suivi
  sports: readonly SportDeclare[]
  seances: readonly SeanceSuivie[]
  poids: SuiviPoids
}

const n = formaterNombre
const centiemes = (c: number) => n(c / 100, 2)

export function Aujourdhui({ profil, onProfil }: { profil: Profil; onProfil: (profil: Profil) => void }) {
  const [donnees, setDonnees] = useState<Donnees | undefined>(undefined)
  const [erreurLecture, setErreurLecture] = useState(false)
  const [erreurEcriture, setErreurEcriture] = useState(false)
  const [annonce, setAnnonce] = useState<string | undefined>(undefined)
  const ecriture = useRef(false)

  const charger = useCallback(async () => {
    setErreurLecture(false)
    setAnnonce(undefined)
    try {
      const db = await baseApp()
      const aujourdhui = versJour(new Date())
      const [menus, suivi, sports, seances, poids] = await Promise.all([
        lireMenus(db),
        lireSuivi(db),
        lireSportsDeclares(db),
        lireSeances(db),
        lireSuiviPoids(db),
      ])
      setDonnees({ aujourdhui, menus, suivi, sports, seances, poids })
    } catch (e) {
      console.error(e)
      setErreurLecture(true)
    }
  }, [])

  useEffect(() => {
    void charger()
  }, [charger])
  useRepriseUnAutreJour(donnees?.aujourdhui, charger)

  if (erreurLecture) {
    return (
      <Erreur
        titre="Votre journée n’a pas pu être lue"
        action={<Bouton onClick={() => void charger()}>Réessayer</Bouton>}
      >
        Réessayez. Si le problème continue, fermez complètement l’app puis rouvrez-la.
      </Erreur>
    )
  }
  if (!donnees) return <Chargement libelle="Préparation de la journée" />

  /** Écrit sur l'appareil, puis affiche `suite` et ce que rend l'écriture. Rend faux si rien n'a été enregistré. */
  const ecrire = async (
    action: (db: Base) => Promise<Partial<Donnees> | void>,
    suite: Partial<Donnees> = {},
  ): Promise<boolean> => {
    // Un second appui pendant l'écriture partirait d'un état périmé.
    if (ecriture.current) return false
    ecriture.current = true
    setErreurEcriture(false)
    setAnnonce(undefined)
    try {
      const resultat = await action(await baseApp())
      setDonnees((d) => d && { ...d, ...suite, ...resultat })
      return true
    } catch (e) {
      console.error(e)
      setErreurEcriture(true)
      return false
    } finally {
      ecriture.current = false
    }
  }

  const { aujourdhui, menus, suivi, sports, seances, poids } = donnees
  const suivis = suivreMenus(menus, suivi)
  const journee = journeeDuJour({ profil, menus, suivi, sports, jour: aujourdhui })

  const cocher = (repas: RepasDuJour, mange: boolean) => {
    const note = versRepasMange(repas, aujourdhui)
    const autres = suivi.manges.filter((m) => m.date !== aujourdhui || m.id !== repas.id)
    return ecrire((db) => noterRepasMange(db, note, mange), {
      suivi: { ...suivi, manges: mange ? [...autres, note] : autres },
    })
  }

  const declarer = async (repas: RepasPrincipal, horsPlan: boolean) => {
    const { suivi: suite, cuissons } = declarerHorsPlan(menus, suivi, repas, horsPlan, aujourdhui)
    if (await ecrire((db) => declarerRepasHorsPlan(db, repas, horsPlan, cuissons), { suivi: suite })) {
      setAnnonce(libelleGlissement(suivis, suivreMenus(menus, suite), horsPlan, profil.congelateur, aujourdhui))
    }
  }

  const cuisiner = (cuisson: Cuisson, cuisine: boolean) => {
    const autres = suivi.cuissons.filter((c) => c.dateCourses !== cuisson.dateCourses || c.recette !== cuisson.recette)
    return ecrire((db) => noterCuisson(db, cuisson, cuisine), {
      suivi: cuisine
        ? { ...suivi, cuissons: [...autres, cuisson] }
        : { ...suivi, cuissons: autres, reserve: suivi.reserve.filter((l) => !vientDuBatch(l, cuisson)) },
    })
  }

  const mettreEnReserve = (portions: PortionsEnTrop) => {
    const { lot, cuisson } = congeler(portions, suivi, aujourdhui)
    return ecrire((db) => enregistrerLot(db, lot, cuisson), {
      suivi: {
        ...suivi,
        cuissons: cuisson ? [...suivi.cuissons, cuisson] : suivi.cuissons,
        reserve: [...suivi.reserve.filter((l) => l.id !== lot.id), lot],
      },
    })
  }

  const annulerMiseEnReserve = ({ id }: LotReserve) =>
    ecrire((db) => supprimerLot(db, id), { suivi: { ...suivi, reserve: suivi.reserve.filter((l) => l.id !== id) } })

  // Un Bilan révise le Profil : la journée affichée suit aussitôt le nouvel Objectif nutritionnel.
  const peser = (pesee: Pesee) =>
    ecrire(async (db) => {
      const { profil: suite, ...nouveau } = await enregistrerPesee(db, pesee)
      onProfil(suite)
      return { poids: nouveau }
    })

  // Le jour des courses, le Menu qui se termine et celui qui commence ont chacun un repas du jour.
  const repasDeLaSemaine = suivis
    .filter((m) => m.dateCourses <= aujourdhui && aujourdhui <= m.jusquau)
    .flatMap((m) => repasDuMenu(m, menus))

  return (
    <>
      <AujourdhuiVue
        profil={profil}
        journee={journee}
        onMange={(repas, mange) => void cocher(repas, mange)}
        onHorsPlan={(moment, horsPlan) => void declarer({ date: aujourdhui, moment }, horsPlan)}
        avantRepas={
          <AFaire
            profil={profil}
            aujourdhui={aujourdhui}
            menus={menus}
            suivis={suivis}
            sports={sports}
            seances={seances}
            poids={poids}
            reserve={suivi.reserve}
            onPesee={peser}
            onCuisine={(cuisson, cuisine) => void cuisiner(cuisson, cuisine)}
            onCongeler={(portions) => void mettreEnReserve(portions)}
            onAnnulerCongelation={(lot) => void annulerMiseEnReserve(lot)}
          />
        }
        apresRepas={
          <>
            <RepasHorsPlan
              repas={repasDeLaSemaine}
              repasHorsPlan={suivi.repasHorsPlan}
              onDeclarer={(repas, horsPlan) => void declarer(repas, horsPlan)}
            />
            <section aria-labelledby="titre-quotidien">
              <h2 id="titre-quotidien">Chaque jour compte aussi</h2>
              <FicheSommeil />
              <FicheHydratation />
              <FicheLegumes />
            </section>
          </>
        }
      />
      {/* Toujours présent, pour que les lecteurs d'écran annoncent son contenu quand il arrive. */}
      <div class="annonce" role="status">
        {annonce && (
          <>
            <p>{annonce}</p>
            <Bouton variante="discret" aria-label="Fermer ce message" onClick={() => setAnnonce(undefined)}>
              OK
            </Bouton>
          </>
        )}
      </div>
      {erreurEcriture && (
        <p class="message erreur echec-ecriture" role="alert">
          Rien n’a été enregistré sur l’appareil. Réessayez ; si le problème continue, fermez complètement l’app puis
          rouvrez-la.
        </p>
      )}
    </>
  )
}

type MomentHorsPlan = RepasPrincipal['moment']

interface PropsVue {
  profil: Profil
  journee: Journee
  onMange: (repas: RepasDuJour, mange: boolean) => void
  onHorsPlan?: (moment: MomentHorsPlan, horsPlan: boolean) => void
  avantRepas?: ComponentChildren
  apresRepas?: ComponentChildren
}

/** L'écran d'une journée donnée, sans rien lire ni écrire ; #/exemple s'en sert aussi. */
export function AujourdhuiVue({ profil, journee, onMange, onHorsPlan, avantRepas, apresRepas }: PropsVue) {
  // Dérivé du Profil à chaque rendu : il suit toute modification faite dans les Réglages.
  const objectif = calculerObjectifNutritionnel(profil)
  return (
    <div class="aujourdhui">
      <div class="colonne-principale">
        <BilanJour journee={journee} objectifKcal={journee.cibleKcal ?? objectif.calories} />
        {avantRepas}
        <Frise journee={journee} onMange={onMange} onHorsPlan={onHorsPlan} />
        {apresRepas}
      </div>
      <ObjectifJour objectif={objectif} profil={profil} />
    </div>
  )
}

function BilanJour({ journee, objectifKcal }: { journee: Journee; objectifKcal: number }) {
  const manges = alimentsManges(journee)
  const total = manges.reduce((somme, a) => somme + a.kcal, 0)
  const reste = objectifKcal - total
  // On ne sait pas ce qu'apportent ces repas : ils ne sont ni dans le total, ni dans les calories visées.
  const nonComptes = journee.repas.filter((r) => r.sansPortion !== undefined).map((r) => `le ${MOMENTS_REPAS[r.moment].toLowerCase()}`)
  const sansCompter = nonComptes.length > 0 ? `, sans compter ${nonComptes.join(' et ')}` : ''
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
        {reste > 0 && prochainRepas(journee)
          ? `Encore ${n(reste)} kcal à manger aujourd’hui${sansCompter}.`
          : `Objectif du jour atteint${sansCompter}.`}
      </p>
    </section>
  )
}

function Frise({ journee, onMange, onHorsPlan }: Pick<PropsVue, 'journee' | 'onMange' | 'onHorsPlan'>) {
  const prochain = prochainRepas(journee)
  return (
    <section aria-labelledby="titre-repas">
      <h2 id="titre-repas" class="visuellement-cache">
        Repas du jour
      </h2>
      <ol class="frise">
        {journee.repas.map((repas) => {
          const { moment } = repas
          const principal = moment === 'dejeuner' || moment === 'diner'
          return (
            <Repas
              key={repas.id}
              repas={repas}
              prochain={repas === prochain}
              onMange={(mange) => onMange(repas, mange)}
              onHorsPlan={principal && onHorsPlan ? (horsPlan) => onHorsPlan(moment, horsPlan) : undefined}
            />
          )
        })}
      </ol>
    </section>
  )
}

function Repas({
  repas,
  prochain,
  onMange,
  onHorsPlan,
}: {
  repas: RepasDuJour
  prochain: boolean
  onMange: (mange: boolean) => void
  /** Absent pour une Formule : seul un Repas principal peut être hors plan. */
  onHorsPlan?: (horsPlan: boolean) => void
}) {
  const moment = MOMENTS_REPAS[repas.moment]
  const { sansPortion } = repas
  const etat = repas.mange ? 'mange' : prochain ? 'prochain' : sansPortion ? 'sans-portion' : 'a-venir'
  return (
    <li class={`repas ${etat}`} aria-current={prochain ? 'step' : undefined}>
      <span class="noeud" aria-hidden="true">
        {repas.mange && <Coche />}
      </span>
      <div class="corps">
        <div class="ligne-titre">
          <h3>{moment}</h3>
          {!sansPortion && <span class="kcal">{n(kcalRepas(repas))} kcal</span>}
        </div>
        <p class="plat">
          {repas.plat}
          {repas.precision && <span class="precision">, {repas.precision}</span>}
        </p>
        {sansPortion === 'sans-menu' && <a href="#/menu">Préparer le Menu de la semaine</a>}
        {repas.aliments.length > 0 && (
          <ul class="aliments">
            {repas.aliments.map((aliment, i) => (
              <li key={i}>
                <Pastille aliment={aliment.nom} />
                {aliment.nom} {aliment.quantite}
              </li>
            ))}
          </ul>
        )}
        <div class="actions-repas">
          {!sansPortion &&
            (repas.mange || prochain ? (
              <BoutonMange mange={repas.mange} repas={moment.toLowerCase()} compact={repas.mange} onChange={onMange} />
            ) : (
              <Bouton
                variante="discret"
                aria-pressed={false}
                aria-label={`Mangé : ${moment.toLowerCase()}`}
                onClick={() => onMange(true)}
              >
                Mangé
              </Bouton>
            ))}
          {onHorsPlan && !repas.mange && (
            <Bouton
              variante="discret"
              aria-label={`${sansPortion === 'hors-plan' ? 'Annuler le Repas hors plan' : 'Repas hors plan'} : ${moment.toLowerCase()}`}
              onClick={() => onHorsPlan(sansPortion !== 'hors-plan')}
            >
              {sansPortion === 'hors-plan' ? 'Annuler' : 'Repas hors plan'}
            </Bouton>
          )}
        </div>
      </div>
    </li>
  )
}

function ObjectifJour({
  objectif,
  profil,
}: {
  objectif: ObjectifNutritionnel
  profil: Profil
}) {
  const { calories, proteinesG, lipidesMinG, glucidesG, detail } = objectif
  return (
    <section class="objectif-jour" aria-labelledby="titre-objectif">
      <h2 id="titre-objectif">Objectif nutritionnel</h2>
      <dl class="macros">
        <dt>Calories</dt>
        <dd>{n(calories)} kcal</dd>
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
              + {n(detail.surplusKcal)} kcal pour la prise de masse{detail.ajustementKcal === 0 && ` : ${n(calories)} kcal`}
            </strong>
            {detail.ajustementKcal === 0 && ' (arrondi à la dizaine)'}. De quoi prendre {n(detail.priseViseeG.min)} à{' '}
            {n(detail.priseViseeG.max)} g par semaine, sans trop de gras.
          </li>
          {detail.ajustementKcal !== 0 && (
            <li>
              <strong>
                {detail.ajustementKcal > 0 ? '+' : '−'} {n(Math.abs(detail.ajustementKcal))} kcal depuis vos Bilans :{' '}
                {n(calories)} kcal
              </strong>{' '}
              (arrondi à la dizaine). La formule reste une estimation : l’évolution de votre Poids tendance la corrige.
            </li>
          )}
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
          Toutes les 2 semaines, un Bilan révise ces chiffres selon l’évolution du Poids tendance.
        </p>
      </details>
      <FicheComplements />
    </section>
  )
}
