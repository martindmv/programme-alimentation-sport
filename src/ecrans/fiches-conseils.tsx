/**
 * Le texte des Fiches conseils. Chacune s'ouvre à un seul endroit de l'app, là
 * où elle sert. Les faits ont été vérifiés en décembre 2026 ; les adresses
 * servent à les revérifier. Les compléments alimentaires n'entrent jamais dans le plan.
 */
import { PROTEINES_G_PAR_KG } from '../alimentation/objectif'
import { FicheConseil } from '../composants/fiche-conseil'
import type { IdExercice } from '../entrainement/catalogue-exercices'
import { reposApresSerieS } from '../entrainement/deroule'
import { libelleDuree } from '../entrainement/libelles'
import { formaterNombre } from '../format'

// https://pubmed.ncbi.nlm.nih.gov/29073398/ ; https://www.sante.fr/node/6929063 ; https://pubmed.ncbi.nlm.nih.gov/33400856/
export function FicheSommeil() {
  return (
    <FicheConseil titre="Sommeil : 7 à 9 h par nuit" source="National Sleep Foundation, 2015 ; Lamon et coll., 2021">
      <p>
        Le muscle se construit entre les Séances, et le manque de sommeil le freine : après une nuit blanche, 13 jeunes
        adultes fabriquaient 18 % de protéines musculaires en moins.
      </p>
      <p>
        Le besoin varie d’une personne à l’autre. Le bon signe : se réveiller en forme et ne pas somnoler dans la
        journée.
      </p>
    </FicheConseil>
  )
}

// https://www.anses.fr/fr/content/eau-en-bouteille-ou-eau-du-robinet-bonnes-pratiques-de-consommation
export function FicheHydratation() {
  return (
    <FicheConseil titre="Hydratation : 1,5 à 2 L d’eau par jour" source="ANSES">
      <p>C’est un minimum. Buvez davantage quand il fait chaud et les jours de Séance ou de Sport annexe.</p>
      <p>Pour y arriver sans y penser : un grand verre à chaque repas, et une gourde pendant la Séance.</p>
    </FicheConseil>
  )
}

// https://www.sante.fr/nutrition-fruits-et-legumes-au-moins-5-par-jours ; https://www.sante.fr/augmenter-les-legumes-secs
// https://www.santepubliquefrance.fr/presse/commencez-par-ameliorer-un-plat-que-vous-aimez-deja
export function FicheLegumes() {
  return (
    <FicheConseil titre="Légumes et fibres : 5 portions par jour" source="Santé publique France">
      <p>
        Au moins 5 portions de fruits et légumes, par exemple 3 de légumes et 2 de fruits. Une portion fait 80 à 100 g,
        la taille du poing. Un jus de fruits ne compte pas.
      </p>
      <p>
        Pour les fibres, visez au moins 25 g par jour : des légumes secs deux fois par semaine, du pain et des pâtes
        complets. Augmentez peu à peu et buvez assez, sinon gare aux ballonnements.
      </p>
    </FicheConseil>
  )
}

// Créatine : avis de l'ANSES du 20 octobre 2026 (saisine 2026-SA-0093), qui garde le plafond de 3 g par jour ;
// https://pubmed.ncbi.nlm.nih.gov/28615996/. Protéines : https://pubmed.ncbi.nlm.nih.gov/28698222/
// Cumul : https://www.anses.fr/fr/content/complements-alimentaires-destines-aux-sportifs-des-risques-pour-la-sante-pour-des-benefices
export function FicheComplements() {
  return (
    <FicheConseil
      titre={'Faut-il des compléments alimentaires\u00a0?'}
      source="ANSES, 2016 et 2026 ; Kreider et coll., 2017 ; Morton et coll., 2018"
    >
      <p>Non. L’app n’en compte jamais dans vos repas ni dans la Liste de courses.</p>
      <p>
        <strong>Créatine.</strong> Le seul complément dont l’effet sur l’entraînement en force est vraiment étayé. En
        France, la dose est plafonnée à 3 g par jour : en 2026, l’ANSES a refusé de la relever, faute de preuves
        suffisantes de sécurité au-delà.
      </p>
      <p>
        <strong>Whey.</strong> Pratique, pas indispensable : ce sont des protéines de lait. Au-delà d’environ 1,6 g de
        protéines par kg et par jour, en ajouter ne fait pas prendre plus de muscle, et votre objectif est déjà à{' '}
        {formaterNombre(PROTEINES_G_PAR_KG, 1)} g.
      </p>
      <p>
        <strong>Le reste.</strong> Des bénéfices mal démontrés, et des effets indésirables signalés. Évitez d’en cumuler
        plusieurs, et parlez-en à un médecin avant d’en prendre, surtout avec un traitement ou un problème de reins.
      </p>
    </FicheConseil>
  )
}

// https://www.sante.fr/node/8531401 (texte de l'ANSES) ; https://www.anses.fr/fr/content/manger-du-poisson-pourquoi-comment
// Dose tolérable abaissée le 12 février 2026 : https://www.assemblee-nationale.fr/dyn/17/questions/QANR5L17QE13345.pdf
export function FichePoisson() {
  return (
    <FicheConseil titre="Poisson : lequel, et combien ?" source="ANSES, 2026">
      <p>
        <strong>Le repère :</strong> deux portions de 100 g par semaine. Une de poisson gras, pour les oméga-3 (saumon,
        sardine, maquereau, hareng ; la truite est moins grasse), et une d’un autre poisson (colin, cabillaud…).
      </p>
      <p>
        <strong>Un Batch le dépasse :</strong> au moins 3 portions, souvent de plus de 100 g, d’une seule espèce. L’app
        n’en met qu’un par Menu. D’une semaine à l’autre, alternez poisson gras et poisson maigre.
      </p>
      <p>
        <strong>Le thon, rarement :</strong> ce prédateur accumule le mercure, toxique pour le système nerveux. En 2026,
        l’ANSES a divisé par plus de deux la dose tolérable. Pour l’espacer, ajoutez le thon aux Limites de fréquence
        dans les <a href="#/reglages">Réglages</a>.
      </p>
      <p>
        Pendant une grossesse ou un allaitement, les limites sont plus strictes : demandez conseil à un professionnel de
        santé.
      </p>
    </FicheConseil>
  )
}

// https://pubmed.ncbi.nlm.nih.gov/19996770/ (32 études) ; https://pubmed.ncbi.nlm.nih.gov/18785063/
export function FicheEchauffement() {
  return (
    <FicheConseil titre="Pourquoi s’échauffer ?" source="Fradkin et coll., 2010 ; Small et coll., 2008">
      <p>
        Pour mieux travailler ensuite : dans les études, l’échauffement améliore environ 8 mesures de performance sur
        10. Les séries légères servent aussi à répéter le geste avant de charger.
      </p>
      <p>
        Les étirements tenus ne remplacent pas l’échauffement : en faire avant l’effort ne réduit pas le nombre total de
        blessures.
      </p>
    </FicheConseil>
  )
}

// https://pubmed.ncbi.nlm.nih.gov/39205815/
export function FicheRepos({ exercice }: { exercice: IdExercice }) {
  return (
    <FicheConseil titre={`Repos : ${libelleDuree(reposApresSerieS(exercice))} entre les séries`} source="Singer et coll., 2024">
      <p>
        Se reposer plus d’une minute semble aider un peu à prendre du muscle, sans doute parce qu’on tient mieux les
        séries suivantes. Au-delà de 90 secondes, les études ne voient plus de différence nette.
      </p>
      <p>
        L’app compte plus long pour les exercices qui sollicitent plusieurs articulations, plus fatigants. Encore
        essoufflé ? Prolongez le minuteur plutôt que de bâcler la série.
      </p>
    </FicheConseil>
  )
}

// https://pmc.ncbi.nlm.nih.gov/articles/PMC10511399/ ; https://pmc.ncbi.nlm.nih.gov/articles/PMC10809978/
export function FicheDecharge() {
  return (
    <FicheConseil titre="À quoi sert une Décharge ?" source="Bell et coll., 2023 ; Coleman et coll., 2024">
      <p>
        À laisser retomber la fatigue accumulée. C’est une habitude d’entraîneurs plus qu’un effet démontré : dans un
        essai sur 39 personnes, une semaine d’arrêt complet n’a pas fait prendre plus de muscle, et la force a un peu
        moins progressé.
      </p>
      <p>
        Ici, on allège sans s’arrêter. Faites vos Séances sans chercher à battre vos charges : elles ne comptent pas dans
        votre progression.
      </p>
    </FicheConseil>
  )
}
