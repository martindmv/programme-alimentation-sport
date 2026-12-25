import { useCallback, useEffect, useState } from 'preact/hooks'
import type { ComponentChildren } from 'preact'
import { RECETTES } from '../alimentation/base-recettes'
import { INGREDIENTS, type IdIngredient } from '../alimentation/catalogue-ingredients'
import { ingredientsInconnus, legumesPossibles } from '../alimentation/correspondance'
import { estDeSaison } from '../alimentation/ingredients'
import { conseilCuisson, cuissonUnJourDeSport, nomsDesSports } from '../alimentation/jour-de-sport'
import {
  changerLegume,
  contexteMenu,
  datesDeCourses,
  estAJour,
  memeRepas,
  menuEnCours,
  proposerMenu,
  remplacerBatch,
  repasDeLaSemaine,
  type BatchDuMenu,
  type ContexteMenu,
  type MenuSemaine,
  type RepasPrincipal,
} from '../alimentation/menu'
import { valeursParPortion } from '../alimentation/recettes'
import { Bouton } from '../composants/bouton'
import { ChoixSemaine } from '../composants/choix-semaine'
import { Chargement, Erreur, EtatVide } from '../composants/etats'
import { Pastille } from '../composants/pastille'
import { jourDeLaSemaine, moisDuJour, versDate, versJour, type JourIso } from '../dates'
import type { SportDeclare } from '../entrainement/jours-suggeres'
import { formaterDate, formaterJour, formaterJourCourt, formaterNombre } from '../format'
import { majuscule, type Profil } from '../profil/profil'
import { baseApp } from '../stockage/base-app'
import { declarerRepasHorsPlan, enregistrerMenu, lireMenus, lireRepasHorsPlan } from '../stockage/menus'
import { lireSportsDeclares } from '../stockage/sports'
import { useRepriseUnAutreJour } from './reprise'

interface Donnees {
  aujourdhui: JourIso
  menus: readonly MenuSemaine[]
  repasHorsPlan: readonly RepasPrincipal[]
  /** Les Sports annexes déclarés : ils n'influent pas sur le Menu, mais on prévient s'ils gênent une cuisson. */
  sports: readonly SportDeclare[]
  /** Le jour des courses du Menu affiché. */
  date: JourIso
}

/** Le Menu affiché : validé, ou une proposition à jour. */
const menuAffiche = ({ menus, date }: Donnees) => menus.find((m) => m.dateCourses === date)

const contexteDe = (profil: Profil, { menus, repasHorsPlan, date }: Donnees) =>
  contexteMenu({ profil, dateCourses: date, repasHorsPlan, menus })

function remplacerMenu(donnees: Donnees, menu: MenuSemaine): Donnees {
  return { ...donnees, menus: [...donnees.menus.filter((m) => m.dateCourses !== menu.dateCourses), menu] }
}

/** Propose un Menu pour la date affichée s'il n'y en a pas, ou si le Profil ou les Repas hors plan ont changé depuis. */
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
      const [menus, repasHorsPlan, sports] = await Promise.all([
        lireMenus(db),
        lireRepasHorsPlan(db),
        lireSportsDeclares(db),
      ])
      const aujourdhui = versJour(new Date())
      afficher({ aujourdhui, menus, repasHorsPlan, sports, date: dateParDefaut(profil, aujourdhui, menus) })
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
    const valide: MenuSemaine = { ...menu, valideLe: new Date().toISOString() }
    if (await ecrire(async () => enregistrerMenu(await baseApp(), valide))) {
      setDonnees(remplacerMenu(donnees, valide))
      scrollTo({ top: 0 })
    }
  }

  const declarer = async (repas: RepasPrincipal, horsPlan: boolean) => {
    if (!(await ecrire(async () => declarerRepasHorsPlan(await baseApp(), repas, horsPlan)))) return
    const autres = donnees.repasHorsPlan.filter((r) => !memeRepas(r, repas))
    afficher({ ...donnees, repasHorsPlan: horsPlan ? [...autres, repas] : autres })
  }

  const { aujourdhui, menus, sports } = donnees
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
      {menu.valideLe !== undefined ? (
        <MenuValide menu={menu} valideLe={menu.valideLe} sports={sports} aujourdhui={aujourdhui} />
      ) : (
        <Proposition
          key={menu.dateCourses}
          menu={menu}
          profil={profil}
          contexte={contexteDe(profil, donnees)}
          repasHorsPlan={donnees.repasHorsPlan}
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

function MenuValide({
  menu,
  valideLe,
  sports,
  aujourdhui,
}: {
  menu: MenuSemaine
  valideLe: string
  sports: readonly SportDeclare[]
  aujourdhui: JourIso
}) {
  return (
    <section aria-labelledby="titre-menu">
      <TitreMenu menu={menu} />
      <p class="message succes" role="status">
        Menu validé le {formaterDate(valideLe)}.
      </p>
      <a class="bouton" href="#/courses">
        Voir la Liste de courses
      </a>
      <ol class="batchs">
        {menu.batchs.map((batch, i) => (
          <Batch key={i} batch={batch} menu={menu} sports={sports} aujourdhui={aujourdhui} />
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
  onDeclarer: (repas: RepasPrincipal, horsPlan: boolean) => Promise<void>
  onValider: () => Promise<void>
}) {
  /** Ce qu'a donné le dernier « Proposer autre chose ». */
  const [reponse, setReponse] = useState<{ index: number; trouve: boolean } | null>(null)
  const [enCours, setEnCours] = useState(false)
  const inconnus = ingredientsInconnus(profil)

  const remplacer = (index: number) => {
    const nouveau = remplacerBatch(menu, index, contexte)
    setReponse({ index, trouve: nouveau !== undefined })
    if (nouveau) onModifier(nouveau)
  }

  const agir = async (action: () => Promise<void>) => {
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
        menu={menu}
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
        {menu.batchs.length > 0 && (
          <ol class="batchs">
            {menu.batchs.map((batch, i) => (
              <Batch key={i} batch={batch} menu={menu} sports={sports} aujourdhui={aujourdhui}>
                <ChoixLegumes
                  batch={batch}
                  profil={profil}
                  onChoisir={(emplacement, legume) => onModifier(changerLegume(menu, i, emplacement, legume))}
                />
                <Bouton variante="secondaire" class="autre-batch" disabled={enCours} onClick={() => remplacer(i)}>
                  Proposer autre chose
                </Bouton>
                {reponse?.index === i && (
                  <p class={reponse.trouve ? 'visuellement-cache' : 'message'} role="status">
                    {reponse.trouve
                      ? `Nouvelle proposition : ${recetteDe(batch).nom}.`
                      : 'Aucune autre Recette ne convient à ces repas avec les préférences de votre Profil.'}
                  </p>
                )}
              </Batch>
            ))}
          </ol>
        )}
        <RepasNonCouverts menu={menu} />
        {inconnus.length > 0 && (
          <p class="alerte">
            Aucun ingrédient des Recettes ne correspond à {inconnus.map((i) => `« ${i} »`).join(', ')} : ces
            préférences du Profil n’écartent rien. <a href="#/reglages">Modifier le Profil</a>
          </p>
        )}
        {menu.batchs.length > 0 && (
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

const recetteDe = (batch: BatchDuMenu) => RECETTES.find((r) => r.id === batch.recette)!

/** « samedi 26 au soir », « lundi 28 à midi » */
function libelleRepas({ date, moment }: RepasPrincipal): string {
  return `${formaterJourCourt(versDate(date))} ${moment === 'dejeuner' ? 'à midi' : 'au soir'}`
}

/** Sous ce poids par portion, un ingrédient (huile, épices, ail…) n'est pas cité dans le résumé du Batch. */
const INGREDIENT_CITE_MIN_G = 50

function Batch({
  batch,
  menu,
  sports,
  aujourdhui,
  children,
}: {
  batch: BatchDuMenu
  menu: MenuSemaine
  sports: readonly SportDeclare[]
  aujourdhui: JourIso
  children?: ComponentChildren
}) {
  const recette = recetteDe(batch)
  const { kcal, proteinesG } = valeursParPortion(recette, batch.legumes)
  const [premier, dernier] = [batch.repas[0]!, batch.repas.at(-1)!]
  const enTrop = batch.portions - batch.repas.length
  const aliments: IdIngredient[] = [
    ...recette.ingredients.filter((q) => q.g >= INGREDIENT_CITE_MIN_G).map((q) => q.ingredient),
    ...batch.legumes,
  ]
  const cuisson = formaterJour(versDate(batch.dateLimiteCuisson))
  const jourDeSport = cuissonUnJourDeSport(batch, menu, sports, aujourdhui)
  return (
    <li class="batch">
      <h3>{recette.nom}</h3>
      <p>
        <strong>{batch.portions} portions</strong>,{' '}
        {batch.repas.length > 1 ? `du ${libelleRepas(premier)} au ${libelleRepas(dernier)}` : libelleRepas(premier)}
        {enTrop > 0 && ` ; ${enTrop} à congeler`}
      </p>
      <p>
        {batch.dateLimiteCuisson === menu.dateCourses
          ? `À cuisiner le jour des courses, ${cuisson}`
          : `À cuisiner au plus tard ${cuisson}`}
      </p>
      {jourDeSport && (
        <p class="alerte">
          Jour de {nomsDesSports(sports.filter((s) => s.jour === batch.dateLimiteCuisson))}.{' '}
          {conseilCuisson(jourDeSport.laVeille)}
        </p>
      )}
      <ul class="aliments">
        {aliments.map((id) => (
          <li key={id}>
            <Pastille aliment={INGREDIENTS[id].nom} />
            {INGREDIENTS[id].nom}
          </li>
        ))}
      </ul>
      <p class="discret">
        {recette.tempsActifMin} min de Temps actif
        {recette.tempsPassifMin > 0 && `, puis ${recette.tempsPassifMin} min de cuisson sans surveillance`}. Par
        portion : {formaterNombre(kcal)} kcal, {formaterNombre(proteinesG)} g de protéines.
      </p>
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
      {legumesPossibles(recetteDe(batch), profil.exclusions).map(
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

function RepasNonCouverts({ menu: { batchs, repasNonCouverts } }: { menu: MenuSemaine }) {
  if (repasNonCouverts.length === 0) {
    return batchs.length > 0 ? null : (
      <EtatVide titre="Rien à cuisiner cette semaine">
        Tous les déjeuners et dîners sont des Repas hors plan. Décochez-en pour qu’un Batch les couvre.
      </EtatVide>
    )
  }
  const liste = repasNonCouverts.map(libelleRepas).join(', ')
  return batchs.length > 0 ? (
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

/** Cocher les Repas principaux pris ailleurs : ils n'auront pas de portion de Batch. */
function RepasHorsPlan({
  menu,
  repas,
  repasHorsPlan,
  disabled,
  onDeclarer,
}: {
  menu: MenuSemaine
  repas: readonly RepasPrincipal[]
  repasHorsPlan: readonly RepasPrincipal[]
  disabled: boolean
  onDeclarer: (repas: RepasPrincipal, horsPlan: boolean) => void
}) {
  const estHorsPlan = (r: RepasPrincipal) => repasHorsPlan.some((h) => memeRepas(h, r))
  const nombre = repas.filter(estHorsPlan).length
  const jours = [...new Set(repas.map((r) => r.date))]
  return (
    <details class="explication hors-plan">
      <summary>Repas hors plan prévus : {nombre === 0 ? 'aucun' : nombre}</summary>
      <p class="discret">Resto, invitation… Touchez les repas que vous ne prendrez pas sur un Batch.</p>
      <ul aria-label={`Repas du ${formaterJour(versDate(menu.dateCourses))} au ${formaterJour(versDate(menu.jusquau))}`}>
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
