import type { ComponentChildren, FunctionComponent } from 'preact'
import { useEffect, useRef, useState } from 'preact/hooks'
import { formulesDuMoment, type MomentFormule } from '../alimentation/formules'
import {
  BORNES,
  FREQUENCES_SPORT,
  JOURS,
  LIEUX_ENTRAINEMENT,
  NIVEAUX,
  SEANCES_PAR_SEMAINE,
  SEXES,
  TEMPS_ACTIF_PROPOSES,
  libelleLimite,
  lireNombre,
  majuscule,
  normaliserNom,
  type Exclusion,
  type LimiteDeFrequence,
  type Profil,
  type Reponses,
  type SportAnnexe,
  type TypeExclusion,
} from '../profil/profil'
import { QUESTIONS, finaliserProfil, question, type IdQuestion } from '../profil/questions'

interface PropsQuestionnaire {
  initial: Reponses
  /** Les questions à poser, dans l'ordre ; toutes par défaut. */
  ids?: readonly IdQuestion[]
  /** Écran d'accueil avant la première question (premier lancement). */
  accueil?: boolean
  libelleFin: string
  onTermine: (profil: Profil) => Promise<void>
  onAnnuler?: () => void
  /** Contenu ajouté sous l'écran d'accueil. */
  children?: ComponentChildren
}

/** Le Questionnaire initial : une question par écran. */
export function Questionnaire({
  initial,
  ids = QUESTIONS.map((q) => q.id),
  accueil = false,
  libelleFin,
  onTermine,
  onAnnuler,
  children,
}: PropsQuestionnaire) {
  const [reponses, setReponses] = useState(initial)
  const [index, setIndex] = useState(accueil ? -1 : 0)
  const [erreurVisible, setErreurVisible] = useState(false)
  const [enCours, setEnCours] = useState(false)
  const [echec, setEchec] = useState(false)
  const titre = useRef<HTMLHeadingElement>(null)

  // À chaque écran : le champ à saisir s'il y en a un, sinon le titre de la question (lecteurs d'écran).
  useEffect(() => {
    scrollTo(0, 0)
    const champ = titre.current?.parentElement?.querySelector<HTMLInputElement>('.champ-nombre input')
    ;(champ ?? titre.current)?.focus({ preventScroll: true })
  }, [index])

  if (index === -1) {
    return (
      <section class="carte">
        <h2 ref={titre} tabIndex={-1}>
          Bienvenue
        </h2>
        <p>
          Quelques questions pour construire votre Profil : il sert à calculer votre Objectif nutritionnel, vos
          Séances et vos Menus de la semaine. Comptez trois minutes.
        </p>
        <p class="discret">Tout reste sur cet appareil. Vous pourrez modifier vos réponses ensuite, dans les Réglages.</p>
        <div class="actions">
          <button type="button" onClick={() => setIndex(0)}>
            Commencer
          </button>
        </div>
        {children}
      </section>
    )
  }

  const q = question(ids[index]!)
  const erreur = q.erreur(reponses)
  const derniere = index === ids.length - 1
  const Champ = CHAMPS[q.id]

  const modifier = (maj: Partial<Reponses>) => setReponses((r) => ({ ...r, ...maj }))

  async function suivant(evenement: Event) {
    evenement.preventDefault()
    if (erreur) {
      setErreurVisible(true)
      return
    }
    setErreurVisible(false)
    if (!derniere) {
      setIndex(index + 1)
      return
    }
    setEchec(false)
    setEnCours(true)
    try {
      await onTermine(finaliserProfil(reponses))
    } catch (e) {
      console.error(e)
      setEchec(true)
      setEnCours(false)
    }
  }

  function precedent() {
    setErreurVisible(false)
    setIndex(index - 1)
  }

  return (
    <form class="carte question" onSubmit={(e) => void suivant(e)} noValidate>
      {ids.length > 1 && (
        <div class="progression">
          <span class="discret">
            Question {index + 1} sur {ids.length}
          </span>
          <progress max={ids.length} value={index + 1} />
        </div>
      )}
      <h2 id="question-titre" ref={titre} tabIndex={-1}>
        {q.titre}
      </h2>
      {q.aide && <p class="discret">{q.aide}</p>}

      <Champ key={q.id} reponses={reponses} modifier={modifier} />

      {erreurVisible && erreur && (
        <p class="message erreur" role="alert">
          {erreur}
        </p>
      )}
      {echec && (
        <p class="message erreur" role="alert">
          Le Profil n’a pas pu être enregistré. Réessayez.
        </p>
      )}

      <div class="actions">
        {index > 0 ? (
          <button type="button" class="secondaire" disabled={enCours} onClick={precedent}>
            Précédent
          </button>
        ) : (
          onAnnuler && (
            <button type="button" class="secondaire" disabled={enCours} onClick={onAnnuler}>
              Annuler
            </button>
          )
        )}
        <button type="submit" disabled={enCours}>
          {derniere ? libelleFin : 'Suivant'}
        </button>
      </div>
    </form>
  )
}

interface PropsChamp {
  reponses: Reponses
  modifier: (maj: Partial<Reponses>) => void
}

const CHAMPS: Record<IdQuestion, FunctionComponent<PropsChamp>> = {
  taille: ({ reponses, modifier }) => (
    <ChampNombre valeur={reponses.tailleCm} unite="cm" onChange={(tailleCm) => modifier({ tailleCm })} />
  ),
  poids: ({ reponses, modifier }) => (
    <ChampNombre valeur={reponses.poidsKg} unite="kg" decimal onChange={(poidsKg) => modifier({ poidsKg })} />
  ),
  age: ({ reponses, modifier }) => (
    <ChampNombre valeur={reponses.age} unite="ans" onChange={(age) => modifier({ age })} />
  ),
  sexe: ({ reponses, modifier }) => (
    <Choix options={entrees(SEXES)} valeur={reponses.sexe} onChange={(sexe) => modifier({ sexe })} />
  ),
  lieu: ({ reponses, modifier }) => (
    <Choix
      options={entrees(LIEUX_ENTRAINEMENT)}
      valeur={reponses.lieuEntrainement}
      onChange={(lieuEntrainement) => modifier({ lieuEntrainement })}
    />
  ),
  seances: ({ reponses, modifier }) => (
    <Choix
      options={SEANCES_PAR_SEMAINE.map((n) => [n, `${n} Séances`] as const)}
      valeur={reponses.seancesParSemaine}
      onChange={(seancesParSemaine) => modifier({ seancesParSemaine })}
    />
  ),
  niveau: ({ reponses, modifier }) => (
    <Choix options={entrees(NIVEAUX)} valeur={reponses.niveau} onChange={(niveau) => modifier({ niveau })} />
  ),
  sports: ChampSports,
  exclusions: ChampExclusions,
  limites: ChampLimites,
  tempsActif: ({ reponses, modifier }) => (
    <Choix
      options={TEMPS_ACTIF_PROPOSES.map((n) => [n, `${n} minutes`] as const)}
      valeur={reponses.tempsActifMaxMin}
      onChange={(tempsActifMaxMin) => modifier({ tempsActifMaxMin })}
    />
  ),
  jourCourses: ({ reponses, modifier }) => (
    <Choix
      options={entrees(JOURS)}
      valeur={reponses.jourDesCourses}
      onChange={(jourDesCourses) => modifier({ jourDesCourses })}
    />
  ),
  congelateur: ({ reponses, modifier }) => (
    <Choix
      options={[
        [true, 'Oui'],
        [false, 'Non'],
      ]}
      valeur={reponses.congelateur}
      onChange={(congelateur) => modifier({ congelateur })}
    />
  ),
  petitDej: (props) => <ChampFormules moment="petit-dej" {...props} />,
  collations: (props) => <ChampFormules moment="collation" {...props} />,
}

function entrees<K extends string>(options: Record<K, string>): (readonly [K, string])[] {
  return (Object.keys(options) as K[]).map((cle) => [cle, options[cle]] as const)
}

function ChampNombre({
  valeur,
  unite,
  decimal = false,
  onChange,
}: {
  valeur: number | undefined
  unite: string
  decimal?: boolean
  onChange: (valeur: number | undefined) => void
}) {
  // Le texte saisi est gardé tel quel (« 72, » en cours de frappe) ; seule sa lecture va dans les réponses.
  const [texte, setTexte] = useState(valeur === undefined ? '' : String(valeur).replace('.', ','))
  return (
    <div class="champ-nombre">
      <input
        type="text"
        inputMode={decimal ? 'decimal' : 'numeric'}
        autoComplete="off"
        aria-labelledby="question-titre"
        value={texte}
        onInput={(e) => {
          const saisi = e.currentTarget.value
          setTexte(saisi)
          onChange(lireNombre(saisi))
        }}
      />
      <span>{unite}</span>
    </div>
  )
}

function Choix<T extends string | number | boolean>({
  options,
  valeur,
  onChange,
}: {
  options: readonly (readonly [T, string])[]
  valeur: T | undefined
  onChange: (valeur: T) => void
}) {
  return (
    <div class="choix" role="radiogroup" aria-labelledby="question-titre">
      {options.map(([option, libelle]) => (
        <label key={String(option)}>
          <input type="radio" name="choix" checked={valeur === option} onChange={() => onChange(option)} />
          <span>{libelle}</span>
        </label>
      ))}
    </div>
  )
}

/** Valide l'ajout par la touche Entrée, sans envoyer le formulaire de la question. */
function surEntree(action: () => void) {
  return (e: KeyboardEvent) => {
    if (e.key !== 'Enter') return
    e.preventDefault()
    action()
  }
}

const SPORTS_SUGGERES: readonly SportAnnexe[] = [
  { nom: 'foot', parSemaine: 0.75 },
  { nom: 'tennis', parSemaine: 1 },
]

function ChampSports({ reponses, modifier }: PropsChamp) {
  const sports = reponses.sportsAnnexes ?? []
  const [nom, setNom] = useState('')
  const [parSemaine, setParSemaine] = useState(1)
  const [refus, setRefus] = useState<string | null>(null)

  const changer = (sportsAnnexes: SportAnnexe[]) => modifier({ sportsAnnexes })

  function ajouter(sport: SportAnnexe) {
    const propre = normaliserNom(sport.nom)
    if (!propre) return setRefus('Indiquez le nom du sport.')
    if (sports.some((s) => s.nom === propre)) return setRefus('Ce Sport annexe est déjà dans la liste.')
    changer([...sports, { nom: propre, parSemaine: sport.parSemaine }])
    setNom('')
    setRefus(null)
  }

  const suggestions = SPORTS_SUGGERES.filter((s) => !sports.some((x) => x.nom === s.nom))

  return (
    <>
      {sports.length === 0 ? (
        <p class="vide">Aucun Sport annexe.</p>
      ) : (
        <ul class="liste">
          {sports.map((s, i) => (
            <li key={s.nom}>
              <span class="nom">{majuscule(s.nom)}</span>
              <select
                aria-label={`Fréquence : ${s.nom}`}
                value={String(s.parSemaine)}
                onChange={(e) =>
                  changer(sports.map((x, j) => (j === i ? { ...x, parSemaine: Number(e.currentTarget.value) } : x)))
                }
              >
                {FREQUENCES_SPORT.map((f) => (
                  <option key={f.parSemaine} value={String(f.parSemaine)}>
                    {majuscule(f.libelle)}
                  </option>
                ))}
              </select>
              <BoutonRetirer nom={s.nom} onClick={() => changer(sports.filter((_, j) => j !== i))} />
            </li>
          ))}
        </ul>
      )}
      <Suggestions
        libelles={suggestions.map((s) => majuscule(s.nom))}
        onChoisir={(i) => ajouter(suggestions[i]!)}
      />
      <div class="ajout">
        <input
          type="text"
          placeholder="Autre sport"
          aria-label="Nom du sport"
          value={nom}
          onInput={(e) => setNom(e.currentTarget.value)}
          onKeyDown={surEntree(() => ajouter({ nom, parSemaine }))}
        />
        <select aria-label="Fréquence" value={String(parSemaine)} onChange={(e) => setParSemaine(Number(e.currentTarget.value))}>
          {FREQUENCES_SPORT.map((f) => (
            <option key={f.parSemaine} value={String(f.parSemaine)}>
              {majuscule(f.libelle)}
            </option>
          ))}
        </select>
        <button type="button" class="secondaire" onClick={() => ajouter({ nom, parSemaine })}>
          Ajouter
        </button>
      </div>
      {refus && <p class="message erreur">{refus}</p>}
    </>
  )
}

const ETIQUETTES_SUGGEREES = ['pimenté', 'wrap'] as const
const TYPES_EXCLUSION: Record<TypeExclusion, string> = { ingredient: 'Ingrédient', etiquette: 'Étiquette' }

function ChampExclusions({ reponses, modifier }: PropsChamp) {
  const exclusions = reponses.exclusions ?? []
  const [valeur, setValeur] = useState('')
  const [type, setType] = useState<TypeExclusion>('ingredient')
  const [refus, setRefus] = useState<string | null>(null)

  const changer = (liste: Exclusion[]) => modifier({ exclusions: liste })
  const memeExclusion = (a: Exclusion) => (b: Exclusion) => a.type === b.type && a.valeur === b.valeur

  function ajouter(exclusion: Exclusion) {
    const propre = { type: exclusion.type, valeur: normaliserNom(exclusion.valeur) }
    if (!propre.valeur) return setRefus('Indiquez un ingrédient ou une étiquette.')
    if (exclusions.some(memeExclusion(propre))) return setRefus('Cette Exclusion est déjà dans la liste.')
    changer([...exclusions, propre])
    setValeur('')
    setRefus(null)
  }

  const suggestions = ETIQUETTES_SUGGEREES.filter(
    (e) => !exclusions.some(memeExclusion({ type: 'etiquette', valeur: e })),
  )

  return (
    <>
      {exclusions.length === 0 ? (
        <p class="vide">Aucune Exclusion.</p>
      ) : (
        <ul class="liste">
          {exclusions.map((e, i) => (
            <li key={`${e.type}:${e.valeur}`}>
              <span class="nom">{majuscule(e.valeur)}</span>
              <span class="discret">{TYPES_EXCLUSION[e.type]}</span>
              <BoutonRetirer nom={e.valeur} onClick={() => changer(exclusions.filter((_, j) => j !== i))} />
            </li>
          ))}
        </ul>
      )}
      <Suggestions
        libelles={suggestions.map((e) => `${majuscule(e)} (étiquette)`)}
        onChoisir={(i) => ajouter({ type: 'etiquette', valeur: suggestions[i]! })}
      />
      <div class="ajout">
        <input
          type="text"
          placeholder={type === 'ingredient' ? 'Ex. coriandre' : 'Ex. pimenté'}
          aria-label="Ingrédient ou étiquette à exclure"
          value={valeur}
          onInput={(e) => setValeur(e.currentTarget.value)}
          onKeyDown={surEntree(() => ajouter({ type, valeur }))}
        />
        <select aria-label="Type d’Exclusion" value={type} onChange={(e) => setType(e.currentTarget.value as TypeExclusion)}>
          {entrees(TYPES_EXCLUSION).map(([cle, libelle]) => (
            <option key={cle} value={cle}>
              {libelle}
            </option>
          ))}
        </select>
        <button type="button" class="secondaire" onClick={() => ajouter({ type, valeur })}>
          Exclure
        </button>
      </div>
      {refus && <p class="message erreur">{refus}</p>}
    </>
  )
}

const LIMITES_SUGGEREES: readonly LimiteDeFrequence[] = [
  { ingredient: 'bœuf', batchs: 1, semaines: 2 },
  { ingredient: 'thon', batchs: 1, semaines: 2 },
]

function entiers({ min, max }: { min: number; max: number }): number[] {
  return Array.from({ length: max - min + 1 }, (_, i) => min + i)
}

function ChampLimites({ reponses, modifier }: PropsChamp) {
  const limites = reponses.limitesDeFrequence ?? []
  const [ingredient, setIngredient] = useState('')
  const [batchs, setBatchs] = useState(1)
  const [semaines, setSemaines] = useState(2)
  const [refus, setRefus] = useState<string | null>(null)

  const changer = (liste: LimiteDeFrequence[]) => modifier({ limitesDeFrequence: liste })

  function ajouter(limite: LimiteDeFrequence) {
    const propre = { ...limite, ingredient: normaliserNom(limite.ingredient) }
    if (!propre.ingredient) return setRefus('Indiquez un ingrédient.')
    if (limites.some((l) => l.ingredient === propre.ingredient)) {
      return setRefus('Cet ingrédient a déjà une Limite de fréquence.')
    }
    changer([...limites, propre])
    setIngredient('')
    setRefus(null)
  }

  const suggestions = LIMITES_SUGGEREES.filter((s) => !limites.some((l) => l.ingredient === s.ingredient))

  return (
    <>
      {limites.length === 0 ? (
        <p class="vide">Aucune Limite de fréquence.</p>
      ) : (
        <ul class="liste">
          {limites.map((l, i) => (
            <li key={l.ingredient}>
              <span class="nom">{majuscule(l.ingredient)}</span>
              <span class="discret">{libelleLimite(l)}</span>
              <BoutonRetirer nom={l.ingredient} onClick={() => changer(limites.filter((_, j) => j !== i))} />
            </li>
          ))}
        </ul>
      )}
      <Suggestions
        libelles={suggestions.map((s) => `${majuscule(s.ingredient)} : ${libelleLimite(s)}`)}
        onChoisir={(i) => ajouter(suggestions[i]!)}
      />
      <div class="ajout">
        <input
          type="text"
          placeholder="Ingrédient"
          aria-label="Ingrédient à limiter"
          value={ingredient}
          onInput={(e) => setIngredient(e.currentTarget.value)}
          onKeyDown={surEntree(() => ajouter({ ingredient, batchs, semaines }))}
        />
        <div class="ajout-ligne">
          <span>Au plus</span>
          <select aria-label="Nombre de Batchs" value={String(batchs)} onChange={(e) => setBatchs(Number(e.currentTarget.value))}>
            {entiers(BORNES.batchs).map((n) => (
              <option key={n} value={String(n)}>
                {n} Batch{n > 1 ? 's' : ''}
              </option>
            ))}
          </select>
          <select aria-label="Période" value={String(semaines)} onChange={(e) => setSemaines(Number(e.currentTarget.value))}>
            {entiers(BORNES.semaines).map((n) => (
              <option key={n} value={String(n)}>
                {n === 1 ? 'par semaine' : `toutes les ${n} semaines`}
              </option>
            ))}
          </select>
        </div>
        <button type="button" class="secondaire" onClick={() => ajouter({ ingredient, batchs, semaines })}>
          Ajouter
        </button>
      </div>
      {refus && <p class="message erreur">{refus}</p>}
    </>
  )
}

function ChampFormules({ moment, reponses, modifier }: PropsChamp & { moment: MomentFormule }) {
  const choisies = reponses.formulesPreferees ?? []
  const basculer = (id: string, coche: boolean) =>
    modifier({ formulesPreferees: coche ? [...choisies, id] : choisies.filter((x) => x !== id) })

  return (
    <div class="choix" role="group" aria-labelledby="question-titre">
      {formulesDuMoment(moment).map((f) => (
        <label key={f.id}>
          <input
            type="checkbox"
            checked={choisies.includes(f.id)}
            onChange={(e) => basculer(f.id, e.currentTarget.checked)}
          />
          <span>{f.nom}</span>
        </label>
      ))}
    </div>
  )
}

function Suggestions({ libelles, onChoisir }: { libelles: string[]; onChoisir: (index: number) => void }) {
  if (libelles.length === 0) return null
  return (
    <div class="suggestions">
      {libelles.map((libelle, i) => (
        <button key={libelle} type="button" class="puce" onClick={() => onChoisir(i)}>
          + {libelle}
        </button>
      ))}
    </div>
  )
}

function BoutonRetirer({ nom, onClick }: { nom: string; onClick: () => void }) {
  return (
    <button type="button" class="retirer" aria-label={`Retirer ${nom}`} onClick={onClick}>
      ×
    </button>
  )
}
