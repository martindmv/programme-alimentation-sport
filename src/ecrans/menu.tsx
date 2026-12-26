import { useCallback, useEffect, useState } from 'preact/hooks'
import type { ComponentChildren } from 'preact'
import { INGREDIENTS, type IdIngredient } from '../alimentation/catalogue-ingredients'
import { ingredientsInconnus, legumesPossibles } from '../alimentation/correspondance'
import {
  declarerHorsPlan,
  recetteDuBatch,
  repasDuMenu,
  suivreMenus,
  surplusDuBatch,
  type BatchSuivi,
  type LotReserve,
  type Suivi,
} from '../alimentation/glissement'
import { estDeSaison } from '../alimentation/ingredients'
import { conseilCuisson, cuissonUnJourDeSport, nomsDesSports } from '../alimentation/jour-de-sport'
import {
  PORTIONS_POUR_LA_RESERVE,
  batchAAgrandir,
  changerLegume,
  changerTailleBatch,
  contexteMenu,
  datesDeCourses,
  estAJour,
  estAgrandi,
  estPoisson,
  garderLot,
  memeRepas,
  menuEnCours,
  proposerMenu,
  remplacerBatch,
  repasCouverts,
  repasDeLaSemaine,
  reprendreLots,
  validerMenu,
  type BatchDuMenu,
  type ContexteMenu,
  type MenuSemaine,
  type PortionsDeReserve,
  type RepasPrincipal,
} from '../alimentation/menu'
import { reservePourMenu } from '../alimentation/reserve'
import { valeursParPortion } from '../alimentation/recettes'
import { Bouton } from '../composants/bouton'
import { ChoixSemaine } from '../composants/choix-semaine'
import { Chargement, Erreur, EtatVide } from '../composants/etats'
import { Pastille } from '../composants/pastille'
import { ajouterJours, jourDeLaSemaine, moisDuJour, versDate, versJour, type JourIso } from '../dates'
import type { SportDeclare } from '../entrainement/jours-suggeres'
import { formaterDate, formaterJour, formaterNombre } from '../format'
import type { Profil } from '../profil/profil'
import { baseApp } from '../stockage/base-app'
import { enregistrerMenu, lireMenus } from '../stockage/menus'
import { lireSportsDeclares } from '../stockage/sports'
import { declarerRepasHorsPlan, enregistrerLot, lireSuivi } from '../stockage/suivi'
import { FichePoisson } from './fiches-conseils'
import { RepasHorsPlan, libelleGlissement, libelleRepas, libelleSurplus } from './repas-hors-plan'
import { useRepriseUnAutreJour } from './reprise'
import { Reserve } from './reserve'

interface Donnees {
  aujourdhui: JourIso
  menus: readonly MenuSemaine[]
  suivi: Suivi
  /** Les Sports annexes déclarés : ils n'influent pas sur le Menu, mais on prévient s'ils gênent une cuisson. */
  sports: readonly SportDeclare[]
  /** Le jour des courses du Menu affiché. */
  date: JourIso
}

/** Le Menu affiché : validé, ou une proposition à jour. */
const menuAffiche = ({ menus, date }: Donnees) => menus.find((m) => m.dateCourses === date)

const contexteDe = (profil: Profil, { menus, suivi, date }: Donnees) =>
  contexteMenu({
    profil,
    dateCourses: date,
    repasHorsPlan: suivi.repasHorsPlan,
    menus,
    reserve: reservePourMenu(menus, suivi),
  })

function remplacerMenu(donnees: Donnees, menu: MenuSemaine): Donnees {
  return { ...donnees, menus: [...donnees.menus.filter((m) => m.dateCourses !== menu.dateCourses), menu] }
}

/** Propose un Menu pour la date affichée s'il n'y en a pas, ou si le Profil, les Repas hors plan ou la Réserve ont changé depuis. */
function actualiser(profil: Profil, donnees: Donnees): Donnees {
  const menu = menuAffiche(donnees)
  if (menu?.valideLe !== undefined) return donnees
  const contexte = contexteDe(profil, donnees)
  if (menu && estAJour(menu, contexte)) return donnees
  return remplacerMenu(donnees, proposerMenu(contexte, { precedente: menu }))
}

/** Le Menu à montrer d'abord : celui de la semaine en cours, sinon celui du jour des courses, aujourd'hui ou à venir. */
function dateParDefaut(profil: Profil, aujourdhui: JourIso, menus: readonly MenuSemaine[]): JourIso {
  const enCours = menuEnCours(aujourdhui, menus)
  if (enCours) return enCours.dateCourses
  if (jourDeLaSemaine(aujourdhui) === profil.jourDesCourses) return aujourdhui
  return datesDeCourses(aujourdhui, profil.jourDesCourses, menus).at(-1)!
}

export function Menu({ profil }: { profil: Profil }) {
  const [donnees, setDonnees] = useState<Donnees | undefined>(undefined)
  const [erreurLecture, setErreurLecture] = useState(false)
  const [erreurEcriture, setErreurEcriture] = useState(false)

  const ecrire = useCallback(async (action: () => Promise<void>) => {
    setErreurEcriture(false)
    try {
      await action()
      return true
    } catch (e) {
      console.error(e)
      setErreurEcriture(true)
      return false
    }
  }, [])

  /** Affiche ces données, proposition refaite si besoin, et garde la proposition sur l'appareil. */
  const afficher = useCallback(
    (nouvelles: Donnees) => {
      const suite = actualiser(profil, nouvelles)
      setDonnees(suite)
      const menu = menuAffiche(suite)
      if (suite !== nouvelles && menu) void ecrire(async () => enregistrerMenu(await baseApp(), menu))
    },
    [profil, ecrire],
  )

  const charger = useCallback(async () => {
    setErreurLecture(false)
    try {
      const db = await baseApp()
      const [menus, suivi, sports] = await Promise.all([lireMenus(db), lireSuivi(db), lireSportsDeclares(db)])
      const aujourdhui = versJour(new Date())
      afficher({ aujourdhui, menus, suivi, sports, date: dateParDefaut(profil, aujourdhui, menus) })
    } catch (e) {
      console.error(e)
      setErreurLecture(true)
    }
  }, [profil, afficher])

  useEffect(() => {
    void charger()
  }, [charger])

  useRepriseUnAutreJour(donnees?.aujourdhui, charger)

  if (erreurLecture) {
    return (
      <Erreur
        titre="Le Menu de la semaine n’a pas pu être lu"
        action={<Bouton onClick={() => void charger()}>Réessayer</Bouton>}
      >
        Réessayez. Si le problème continue, fermez complètement l’app puis rouvrez-la.
      </Erreur>
    )
  }
  const menu = donnees && menuAffiche(donnees)
  if (!donnees || !menu) return <Chargement libelle="Préparation du Menu de la semaine" />

  const modifier = (nouveau: MenuSemaine) => {
    setDonnees(remplacerMenu(donnees, nouveau))
    void ecrire(async () => enregistrerMenu(await baseApp(), nouveau))
  }

  // La validation est définitive : elle ne s'affiche qu'une fois enregistrée.
  const valider = async () => {
    const valide = validerMenu(menu, profil)
    if (await ecrire(async () => enregistrerMenu(await baseApp(), valide))) {
      setDonnees(remplacerMenu(donnees, valide))
      scrollTo({ top: 0 })
    }
  }

  const { aujourdhui, menus, suivi, sports } = donnees

  /** Rend ce que la déclaration a changé aux portions ; undefined si elle n'a pas pu être enregistrée. */
  const declarer = async (repas: RepasPrincipal, horsPlan: boolean): Promise<string | undefined> => {
    const { suivi: suite, cuissons } = declarerHorsPlan(menus, suivi, repas, horsPlan, aujourdhui)
    if (!(await ecrire(async () => declarerRepasHorsPlan(await baseApp(), repas, horsPlan, cuissons)))) return undefined
    afficher({ ...donnees, suivi: suite })
    return libelleGlissement(suivreMenus(menus, suivi), suivreMenus(menus, suite), horsPlan, profil.congelateur, aujourdhui)
  }

  const garderLotReserve = async (lot: LotReserve): Promise<boolean> => {
    if (!(await ecrire(async () => enregistrerLot(await baseApp(), lot)))) return false
    afficher({ ...donnees, suivi: { ...suivi, reserve: [...suivi.reserve.filter((l) => l.id !== lot.id), lot] } })
    return true
  }

  const enCours = menuEnCours(aujourdhui, menus)?.dateCourses
  return (
    <div class="menu-semaine">
      <ChoixSemaine
        dates={[...(enCours ? [enCours] : []), ...datesDeCourses(aujourdhui, profil.jourDesCourses, menus)]}
        date={donnees.date}
        aujourdhui={aujourdhui}
        enCours={enCours}
        onChoisir={(date) => afficher({ ...donnees, date })}
      />
      {(profil.congelateur || suivi.reserve.length > 0) && (
        <Reserve menus={menus} suivi={suivi} aujourdhui={aujourdhui} onLot={garderLotReserve} />
      )}
      {menu.valideLe !== undefined ? (
        <MenuValide
          key={menu.dateCourses}
          menu={menu}
          valideLe={menu.valideLe}
          menus={menus}
          suivi={suivi}
          congelateur={profil.congelateur}
          sports={sports}
          aujourdhui={aujourdhui}
          onDeclarer={declarer}
        />
      ) : (
        <Proposition
          key={menu.dateCourses}
          menu={menu}
          profil={profil}
          contexte={contexteDe(profil, donnees)}
          repasHorsPlan={suivi.repasHorsPlan}
          sports={sports}
          aujourdhui={aujourdhui}
          onModifier={modifier}
          onDeclarer={declarer}
          onValider={valider}
        />
      )}
      {erreurEcriture && (
        <p class="message erreur" role="alert">
          L’enregistrement sur l’appareil a échoué. Refaites votre dernière action ; si le problème continue, fermez
          complètement l’app puis rouvrez-la.
        </p>
      )}
    </div>
  )
}

/** Le Menu validé tel qu'il se déroule : les Repas hors plan y font glisser les portions. */
function MenuValide({
  menu: fige,
  valideLe,
  menus,
  suivi,
  congelateur,
  sports,
  aujourdhui,
  onDeclarer,
}: {
  menu: MenuSemaine
  valideLe: string
  menus: readonly MenuSemaine[]
  suivi: Suivi
  congelateur: boolean
  sports: readonly SportDeclare[]
  aujourdhui: JourIso
  onDeclarer: (repas: RepasPrincipal, horsPlan: boolean) => Promise<string | undefined>
}) {
  const [annonce, setAnnonce] = useState<string | undefined>(undefined)
  const [enCours, setEnCours] = useState(false)
  const menu = suivreMenus(menus, suivi).find((m) => m.dateCourses === fige.dateCourses)!
  const declarer = async (repas: RepasPrincipal, horsPlan: boolean) => {
    setEnCours(true)
    try {
      setAnnonce(await onDeclarer(repas, horsPlan))
    } finally {
      setEnCours(false)
    }
  }
  return (
    <section aria-labelledby="titre-menu">
      <TitreMenu menu={menu} />
      <p class="message succes" role="status">
        Menu validé le {formaterDate(valideLe)}.
      </p>
      <a class="bouton" href="#/courses">
        Voir la Liste de courses
      </a>
      <div class="hors-plan-semaine">
        <RepasHorsPlan
          repas={repasDuMenu(fige, menus)}
          repasHorsPlan={suivi.repasHorsPlan}
          disabled={enCours}
          onDeclarer={(repas, horsPlan) => void declarer(repas, horsPlan)}
        />
        <p class="message succes" role="status">
          {annonce}
        </p>
      </div>
      <ol class="batchs">
        {menu.batchs.map((batch, i) => (
          <Batch key={i} batch={batch} menu={menu} congelateur={congelateur} sports={sports} aujourdhui={aujourdhui} />
        ))}
        {menu.reserve.map((portions) => (
          <DeLaReserve key={portions.lot} portions={portions} />
        ))}
      </ol>
      <RepasNonCouverts menu={menu} />
    </section>
  )
}

function Proposition({
  menu,
  profil,
  contexte,
  repasHorsPlan,
  sports,
  aujourdhui,
  onModifier,
  onDeclarer,
  onValider,
}: {
  menu: MenuSemaine
  profil: Profil
  contexte: ContexteMenu
  repasHorsPlan: readonly RepasPrincipal[]
  sports: readonly SportDeclare[]
  aujourdhui: JourIso
  onModifier: (menu: MenuSemaine) => void
  onDeclarer: (repas: RepasPrincipal, horsPlan: boolean) => Promise<unknown>
  onValider: () => Promise<void>
}) {
  /** Ce qu'a donné le dernier « Proposer autre chose ». */
  const [reponse, setReponse] = useState<{ index: number; trouve: boolean } | null>(null)
  const [enCours, setEnCours] = useState(false)
  const inconnus = ingredientsInconnus(profil)
  const aAgrandir = batchAAgrandir(menu, contexte)

  const remplacer = (index: number) => {
    const nouveau = remplacerBatch(menu, index, contexte)
    setReponse({ index, trouve: nouveau !== undefined })
    if (nouveau) onModifier(nouveau)
  }

  const modifier = (nouveau: MenuSemaine) => {
    setReponse(null)
    onModifier(nouveau)
  }

  const agir = async (action: () => Promise<unknown>) => {
    setReponse(null)
    setEnCours(true)
    try {
      await action()
    } finally {
      setEnCours(false)
    }
  }

  return (
    <>
      <RepasHorsPlan
        // Un repas couvert par un autre Menu validé n'est ni à couvrir ni à déclarer ici.
        repas={repasDeLaSemaine(menu.dateCourses, menu.jusquau).filter((r) =>
          [...contexte.repas, ...repasHorsPlan].some((x) => memeRepas(x, r)),
        )}
        repasHorsPlan={repasHorsPlan}
        disabled={enCours}
        onDeclarer={(repas, horsPlan) => void agir(() => onDeclarer(repas, horsPlan))}
      />
      <section aria-labelledby="titre-menu">
        <TitreMenu menu={menu} />
        {repasCouverts(menu).length > 0 && (
          <ol class="batchs">
            {menu.batchs.map((batch, i) => (
              <Batch
                key={i}
                batch={batch}
                menu={menu}
                congelateur={profil.congelateur}
                sports={sports}
                aujourdhui={aujourdhui}
              >
                <ChoixLegumes
                  batch={batch}
                  profil={profil}
                  onChoisir={(emplacement, legume) => onModifier(changerLegume(menu, i, emplacement, legume))}
                />
                {i === aAgrandir && (
                  <div class="plus-gros">
                    <p>Cette Recette se congèle bien.</p>
                    <Bouton
                      variante="secondaire"
                      disabled={enCours}
                      onClick={() => modifier(changerTailleBatch(menu, i, true))}
                    >
                      En cuisiner {PORTIONS_POUR_LA_RESERVE} de plus pour la Réserve
                    </Bouton>
                  </div>
                )}
                {estAgrandi(batch) && (
                  <Bouton
                    variante="discret"
                    class="autre-batch"
                    disabled={enCours}
                    onClick={() => modifier(changerTailleBatch(menu, i, false))}
                  >
                    Ne pas en cuisiner plus pour la Réserve
                  </Bouton>
                )}
                <Bouton variante="secondaire" class="autre-batch" disabled={enCours} onClick={() => remplacer(i)}>
                  Proposer autre chose
                </Bouton>
                {reponse?.index === i && (
                  <p class={reponse.trouve ? 'visuellement-cache' : 'message'} role="status">
                    {reponse.trouve
                      ? `Nouvelle proposition : ${recetteDuBatch(batch).nom}.`
                      : 'Aucune autre Recette ne convient à ces repas avec les préférences de votre Profil.'}
                  </p>
                )}
              </Batch>
            ))}
            {menu.reserve?.map((portions) => (
              <DeLaReserve key={portions.lot} portions={portions}>
                <Bouton
                  variante="secondaire"
                  class="autre-batch"
                  disabled={enCours}
                  onClick={() => modifier(garderLot(menu, portions.lot, contexte))}
                >
                  Garder pour un autre Menu
                </Bouton>
              </DeLaReserve>
            ))}
          </ol>
        )}
        {menu.lotsGardes && (
          <p class="lots-gardes">
            Des portions de la Réserve attendent un autre Menu.
            <Bouton variante="discret" disabled={enCours} onClick={() => modifier(reprendreLots(menu, contexte))}>
              Les proposer
            </Bouton>
          </p>
        )}
        <RepasNonCouverts menu={menu} />
        {inconnus.length > 0 && (
          <p class="alerte">
            Aucun ingrédient des Recettes ne correspond à {inconnus.map((i) => `« ${i} »`).join(', ')} : ces
            préférences du Profil n’écartent rien. <a href="#/reglages">Modifier le Profil</a>
          </p>
        )}
        {repasCouverts(menu).length > 0 && (
          <div class="validation">
            <p class="discret">Une fois validé, le Menu est figé et donne la Liste de courses.</p>
            <Bouton enCours={enCours} onClick={() => void agir(onValider)}>
              Valider le Menu
            </Bouton>
          </div>
        )}
      </section>
    </>
  )
}

function TitreMenu({ menu }: { menu: MenuSemaine }) {
  return (
    <h2 id="titre-menu">
      Du {formaterJour(versDate(menu.dateCourses))} au {formaterJour(versDate(menu.jusquau))}
    </h2>
  )
}

/** « du samedi 26 au soir au lundi 28 à midi », ou le seul repas couvert. */
function libellePeriode(repas: readonly RepasPrincipal[]): string {
  return repas.length > 1 ? `du ${libelleRepas(repas[0]!)} au ${libelleRepas(repas.at(-1)!)}` : libelleRepas(repas[0]!)
}

/** Sous ce poids par portion, un ingrédient (huile, épices, ail…) n'est pas cité dans le résumé du Batch. */
const INGREDIENT_CITE_MIN_G = 50

function Batch({
  batch,
  menu,
  congelateur,
  sports,
  aujourdhui,
  children,
}: {
  batch: BatchSuivi
  menu: MenuSemaine
  congelateur: boolean
  sports: readonly SportDeclare[]
  aujourdhui: JourIso
  children?: ComponentChildren
}) {
  const recette = recetteDuBatch(batch)
  const { kcal, proteinesG } = valeursParPortion(recette, batch.legumes)
  const surplus = surplusDuBatch(batch, congelateur)
  const cuisson = formaterJour(versDate(batch.dateLimiteCuisson))
  const jourDeSport = cuissonUnJourDeSport(batch, menu, sports, aujourdhui)
  return (
    <li class="batch">
      <h3>{recette.nom}</h3>
      <p>
        <strong>{batch.portions} portions</strong>
        {/* Sans repas si tous ceux qu'il devait couvrir sont des Repas hors plan. */}
        {batch.repas.length > 0 && `, ${libellePeriode(batch.repas)}`}
      </p>
      {surplus && <p>{libelleSurplus(surplus)}</p>}
      {batch.congelees && (
        <p>
          {batch.congelees} portion{batch.congelees > 1 && 's'} en Réserve
        </p>
      )}
      <p>
        {batch.cuisineLe !== undefined
          ? `Cuisiné ${cuisson}`
          : batch.dateLimiteCuisson === menu.dateCourses
            ? `À cuisiner le jour des courses, ${cuisson}`
            : `À cuisiner au plus tard ${cuisson}`}
      </p>
      {jourDeSport && (
        <p class="alerte">
          Jour de {nomsDesSports(sports.filter((s) => s.jour === batch.dateLimiteCuisson))}.{' '}
          {conseilCuisson(jourDeSport.laVeille)}
        </p>
      )}
      <AlimentsPrincipaux portion={batch} />
      <p class="discret">
        {recette.tempsActifMin} min de Temps actif
        {recette.tempsPassifMin > 0 && `, puis ${recette.tempsPassifMin} min de cuisson sans surveillance`}. Par
        portion : {formaterNombre(kcal)} kcal, {formaterNombre(proteinesG)} g de protéines.
      </p>
      {estPoisson(recette) && <FichePoisson />}
      {children}
    </li>
  )
}

function AlimentsPrincipaux({ portion }: { portion: Pick<BatchDuMenu, 'recette' | 'legumes'> }) {
  const aliments: IdIngredient[] = [
    ...recetteDuBatch(portion).ingredients.filter((q) => q.g >= INGREDIENT_CITE_MIN_G).map((q) => q.ingredient),
    ...portion.legumes,
  ]
  return (
    <ul class="aliments">
      {aliments.map((id) => (
        <li key={id}>
          <Pastille aliment={INGREDIENTS[id].nom} />
          {INGREDIENTS[id].nom}
        </li>
      ))}
    </ul>
  )
}

/** Des repas couverts par la Réserve : rien à acheter ni à cuisiner, seulement à décongeler. */
function DeLaReserve({ portions, children }: { portions: PortionsDeReserve; children?: ComponentChildren }) {
  const recette = recetteDuBatch(portions)
  const { kcal, proteinesG } = valeursParPortion(recette, portions.legumes)
  const nombre = portions.repas.length
  return (
    <li class="batch">
      <h3>{recette.nom}</h3>
      <p>
        <strong>
          {nombre} portion{nombre > 1 && 's'} de la Réserve
        </strong>
        , {libellePeriode(portions.repas)}
      </p>
      <p>
        Déjà cuisiné : à sortir du congélateur{' '}
        {nombre > 1 ? 'la veille de chaque repas' : formaterJour(versDate(ajouterJours(portions.repas[0]!.date, -1)))}
      </p>
      <AlimentsPrincipaux portion={portions} />
      <p class="discret">
        Par portion : {formaterNombre(kcal)} kcal, {formaterNombre(proteinesG)} g de protéines.
      </p>
      {estPoisson(recette) && <FichePoisson />}
      {children}
    </li>
  )
}

function ChoixLegumes({
  batch,
  profil,
  onChoisir,
}: {
  batch: BatchDuMenu
  profil: Profil
  onChoisir: (emplacement: number, legume: IdIngredient) => void
}) {
  const mois = moisDuJour(batch.dateLimiteCuisson)
  return (
    <>
      {legumesPossibles(recetteDuBatch(batch), profil.exclusions).map(
        (options, i) =>
          options.length > 1 && (
            <label key={i} class="choix-legume">
              <span>Légume</span>
              <select value={batch.legumes[i]} onChange={(e) => onChoisir(i, e.currentTarget.value as IdIngredient)}>
                {options.map((id) => (
                  <option key={id} value={id}>
                    {INGREDIENTS[id].nom}
                    {!estDeSaison(INGREDIENTS[id], mois) && ' (hors saison)'}
                  </option>
                ))}
              </select>
            </label>
          ),
      )}
    </>
  )
}

function RepasNonCouverts({ menu }: { menu: MenuSemaine }) {
  const { repasNonCouverts } = menu
  const couvreDesRepas = repasCouverts(menu).length > 0
  if (repasNonCouverts.length === 0) {
    return couvreDesRepas ? null : (
      <EtatVide titre="Rien à cuisiner cette semaine">
        Tous les déjeuners et dîners sont des Repas hors plan. Décochez-en pour qu’un Batch les couvre.
      </EtatVide>
    )
  }
  const liste = repasNonCouverts.map(libelleRepas).join(', ')
  return couvreDesRepas ? (
    <p class="alerte">
      Sans Batch : {liste}. Aucune Recette ne peut couvrir ces repas en respectant votre Profil et les 3 jours au frigo.
    </p>
  ) : (
    <EtatVide titre="Aucun Batch possible" action={<a href="#/reglages">Modifier le Profil</a>}>
      Aucune Recette ne peut couvrir ces repas en respectant vos Exclusions, vos Limites de fréquence, votre Temps actif
      max et les 2 semaines entre deux Batchs d’une même Recette. Assouplissez une de ces préférences.
    </EtatVide>
  )
}
