import { useCallback, useEffect, useMemo, useState } from 'preact/hooks'
import type { ComponentChildren } from 'preact'
import { INGREDIENTS, type IdIngredient } from '../alimentation/catalogue-ingredients'
import { RAYONS } from '../alimentation/ingredients'
import {
  conservationJours,
  libelleBesoin,
  libelleUnites,
  listeDeCourses,
  type ArticleDeCourses,
} from '../alimentation/liste-de-courses'
import { menuEnCours, menusPourLesCourses, type MenuSemaine } from '../alimentation/menu'
import { Bouton } from '../composants/bouton'
import { ChoixSemaine } from '../composants/choix-semaine'
import { Chargement, Erreur, EtatVide } from '../composants/etats'
import { Pastille } from '../composants/pastille'
import { versDate, versJour, type JourIso } from '../dates'
import { formaterJour } from '../format'
import type { Profil } from '../profil/profil'
import { baseApp } from '../stockage/base-app'
import { cocherArticle, lireArticlesCoches, type ArticleCoche } from '../stockage/courses'
import { lireMenus } from '../stockage/menus'
import { useRepriseUnAutreJour } from './reprise'

interface Donnees {
  aujourdhui: JourIso
  /** Les Menus validés dont on peut faire les courses, du plus ancien au plus récent. */
  menus: readonly MenuSemaine[]
  coches: readonly ArticleCoche[]
}

const memeArticle = (a: ArticleCoche, b: ArticleCoche) =>
  a.dateCourses === b.dateCourses && a.ingredient === b.ingredient

function avecCoche(donnees: Donnees, article: ArticleCoche, coche: boolean): Donnees {
  const autres = donnees.coches.filter((c) => !memeArticle(c, article))
  return { ...donnees, coches: coche ? [...autres, article] : autres }
}

export function Courses({ profil }: { profil: Profil }) {
  const [donnees, setDonnees] = useState<Donnees | undefined>(undefined)
  const [dateChoisie, setDateChoisie] = useState<JourIso | undefined>(undefined)
  const [erreurLecture, setErreurLecture] = useState(false)
  const [erreurEcriture, setErreurEcriture] = useState(false)

  const charger = useCallback(async () => {
    setErreurLecture(false)
    try {
      const db = await baseApp()
      const [menus, coches] = await Promise.all([lireMenus(db), lireArticlesCoches(db)])
      const aujourdhui = versJour(new Date())
      setDonnees({ aujourdhui, menus: menusPourLesCourses(aujourdhui, menus), coches })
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
        titre="La Liste de courses n’a pas pu être lue"
        action={<Bouton onClick={() => void charger()}>Réessayer</Bouton>}
      >
        Réessayez. Si le problème continue, fermez complètement l’app puis rouvrez-la.
      </Erreur>
    )
  }
  if (!donnees) return <Chargement libelle="Préparation de la Liste de courses" />

  const { aujourdhui, menus, coches } = donnees
  // Sans choix, les courses les plus proches de se faire : celles du dernier Menu validé.
  const menu = menus.find((m) => m.dateCourses === dateChoisie) ?? menus.at(-1)
  if (!menu) {
    return (
      <EtatVide titre="Pas encore de Liste de courses" action={<a href="#/menu">Voir le Menu de la semaine</a>}>
        Elle se fait à partir du Menu de la semaine. Validez-le, et tout ce qu’il faut acheter arrivera ici.
      </EtatVide>
    )
  }

  // L'article se coche tout de suite, sans attendre l'écriture ; si elle échoue, il revient comme avant.
  const cocher = async (ingredient: IdIngredient, coche: boolean) => {
    const article: ArticleCoche = { dateCourses: menu.dateCourses, ingredient }
    const afficher = (valeur: boolean) => setDonnees((d) => d && avecCoche(d, article, valeur))
    setErreurEcriture(false)
    afficher(coche)
    try {
      await cocherArticle(await baseApp(), article, coche)
    } catch (e) {
      console.error(e)
      afficher(!coche)
      setErreurEcriture(true)
    }
  }

  return (
    <div class="courses">
      <ChoixSemaine
        dates={menus.map((m) => m.dateCourses)}
        date={menu.dateCourses}
        aujourdhui={aujourdhui}
        enCours={menuEnCours(aujourdhui, menus)?.dateCourses}
        onChoisir={setDateChoisie}
      />
      <Liste
        menu={menu}
        profil={profil}
        coches={new Set(coches.filter((c) => c.dateCourses === menu.dateCourses).map((c) => c.ingredient))}
        onCocher={(ingredient, coche) => void cocher(ingredient, coche)}
      />
      {erreurEcriture && (
        <p class="message erreur echec-coche" role="alert">
          L’article n’a pas pu être enregistré sur l’appareil. Touchez-le à nouveau ; si le problème continue, fermez
          complètement l’app puis rouvrez-la.
        </p>
      )}
    </div>
  )
}

function Liste({
  menu,
  profil,
  coches,
  onCocher,
}: {
  menu: MenuSemaine
  profil: Profil
  coches: ReadonlySet<IdIngredient>
  onCocher: (ingredient: IdIngredient, coche: boolean) => void
}) {
  const { placard, rayons } = useMemo(() => listeDeCourses(menu, profil), [menu, profil])
  const tous = [...placard, ...rayons.flatMap((r) => r.articles)]
  const nbCoches = tous.filter((a) => coches.has(a.ingredient)).length

  const article = (a: ArticleDeCourses, children: ComponentChildren) => (
    <Article key={a.ingredient} ingredient={a.ingredient} coche={coches.has(a.ingredient)} onCocher={onCocher}>
      {children}
    </Article>
  )

  return (
    <>
      <div class="avancement">
        <h2>Pour les courses du {formaterJour(versDate(menu.dateCourses))}</h2>
        <p role="status">
          {nbCoches === tous.length
            ? 'Tout est coché : les courses sont faites.'
            : `${nbCoches} ${nbCoches > 1 ? 'articles cochés' : 'article coché'} sur ${tous.length}`}
        </p>
      </div>

      {placard.length > 0 && (
        <section aria-labelledby="titre-placard">
          <h2 id="titre-placard">Vérifiez que vous en avez</h2>
          <p class="discret">Avant de partir, cochez ce que vous avez déjà en quantité suffisante. Achetez le reste.</p>
          <ul class="articles">
            {placard.map((a) =>
              article(
                a,
                <span class="precision">
                  Il en faut {libelleBesoin(a.ingredient, a.g)}, sinon{' '}
                  {libelleUnites(a.unites, INGREDIENTS[a.ingredient].achat)}
                </span>,
              ),
            )}
          </ul>
        </section>
      )}

      {rayons.map(({ rayon, articles }) => (
        <section key={rayon} aria-labelledby={`titre-${rayon}`}>
          <h2 id={`titre-${rayon}`}>{RAYONS[rayon]}</h2>
          <ul class="articles">
            {articles.map((a) =>
              article(
                a,
                <>
                  <span>
                    {libelleUnites(a.unites, INGREDIENTS[a.ingredient].achat)}{' '}
                    <span class="precision besoin">(besoin : {libelleBesoin(a.ingredient, a.g)})</span>
                  </span>
                  {a.aCongelerG > 0 && <ACongeler article={a} congelateur={profil.congelateur} />}
                </>,
              ),
            )}
          </ul>
        </section>
      ))}
    </>
  )
}

function Article({
  ingredient,
  coche,
  onCocher,
  children,
}: {
  ingredient: IdIngredient
  coche: boolean
  onCocher: (ingredient: IdIngredient, coche: boolean) => void
  children: ComponentChildren
}) {
  const { nom } = INGREDIENTS[ingredient]
  return (
    <li>
      <label class="article">
        <input type="checkbox" checked={coche} onChange={(e) => onCocher(ingredient, e.currentTarget.checked)} />
        <span class="details">
          <span class="nom">
            <Pastille aliment={nom} />
            {nom}
          </span>
          {children}
        </span>
      </label>
    </li>
  )
}

/** La viande ou le poisson cru cuisiné trop tard pour attendre au frigo. */
function ACongeler({
  article: { ingredient, g, aCongelerG },
  congelateur,
}: {
  article: ArticleDeCourses
  congelateur: boolean
}) {
  const part = aCongelerG < g ? `${libelleBesoin(ingredient, aCongelerG)} sur ${libelleBesoin(ingredient, g)}` : undefined
  if (congelateur) return <strong class="alerte">À congeler en rentrant{part && ` : ${part}`}</strong>
  const jours = conservationJours(INGREDIENTS[ingredient])
  return (
    <strong class="alerte">
      À acheter plus près de la cuisson{part && ` : ${part}`}. Se garde {jours} jour{jours > 1 && 's'} au frigo.
    </strong>
  )
}
