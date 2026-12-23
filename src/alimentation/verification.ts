import { formaterNombre } from '../format'
import { RECETTES } from './base-recettes'
import { CALENDRIER_ADEME } from './calendrier-ademe'
import { INGREDIENTS, type IdIngredient } from './catalogue-ingredients'
import { CIQUAL } from './ciqual'
import { RAYONS, estFruitOuLegume, valeursPour, type Ingredient } from './ingredients'
import { BATCH_MIN, ETIQUETTES, PROTEINES_MIN_PAR_PORTION_G, valeursParPortion, type Recette } from './recettes'

/**
 * Vérification de la base embarquée : les ingrédients pointent vers des
 * données qui existent, les Recettes sont complètes et chacune apporte au
 * moins 35 g de protéines par portion, quel que soit le Légume variable choisi.
 *
 * Lancée par `npm run verifier` et par les tests.
 */

export interface Base {
  ingredients: Readonly<Record<IdIngredient, Ingredient>>
  recettes: readonly Recette[]
}

const BASE_INTEGREE: Base = { ingredients: INGREDIENTS, recettes: RECETTES }

/** Les problèmes de la base, un par phrase ; aucun si elle est valide. */
export function verifierBase(base: Base = BASE_INTEGREE): string[] {
  return [...verifierIngredients(base.ingredients), ...base.recettes.flatMap((r) => verifierRecette(r, base))]
}

const IDENTIFIANT = /^[a-z0-9]+(-[a-z0-9]+)*$/

function estPositif(n: number): boolean {
  return Number.isFinite(n) && n > 0
}

function estEntier(n: number, min: number): boolean {
  return Number.isInteger(n) && n >= min
}

function doublons<T>(valeurs: readonly T[]): T[] {
  return [...new Set(valeurs.filter((v, i) => valeurs.indexOf(v) !== i))]
}

function verifierIngredients(ingredients: Base['ingredients']): string[] {
  const problemes: string[] = []
  for (const [id, ing] of Object.entries<Ingredient>(ingredients)) {
    const nom = `Ingrédient « ${id} »`
    if (!IDENTIFIANT.test(id)) problemes.push(`${nom} : l'identifiant doit être en minuscules, mots séparés par des tirets.`)
    if (!ing.nom.trim()) problemes.push(`${nom} : il n'a pas de nom.`)
    if (!CIQUAL[ing.ciqual]) {
      problemes.push(`${nom} : le code Ciqual ${ing.ciqual} n'est pas dans ciqual.ts ; relancez scripts/extraire-ciqual.mjs.`)
    }
    if (!Object.hasOwn(RAYONS, ing.rayon)) problemes.push(`${nom} : le rayon « ${ing.rayon} » n'existe pas.`)
    if (!ing.achat.nom.trim() || !estPositif(ing.achat.g)) {
      problemes.push(`${nom} : l'unité d'achat doit avoir un nom et un poids positif.`)
    }
    if (ing.saison !== undefined && ing.saison !== 'surgele' && !Object.hasOwn(CALENDRIER_ADEME, ing.saison)) {
      problemes.push(`${nom} : « ${ing.saison} » n'est pas dans le calendrier de l'ADEME.`)
    }
  }
  const codesUtilises = new Set(Object.values<Ingredient>(ingredients).map((i) => i.ciqual))
  for (const code of Object.keys(CIQUAL)) {
    if (!codesUtilises.has(Number(code))) {
      problemes.push(`Le code Ciqual ${code} n'est plus utilisé ; relancez scripts/extraire-ciqual.mjs.`)
    }
  }
  return problemes
}

function verifierRecette(recette: Recette, { ingredients, recettes }: Base): string[] {
  const nom = `Recette « ${recette.nom || recette.id} »`
  const problemes: string[] = []
  const signaler = (texte: string) => problemes.push(`${nom} : ${texte}`)
  const existe = (id: string) => Object.hasOwn(ingredients, id)

  if (!IDENTIFIANT.test(recette.id)) signaler("l'identifiant doit être en minuscules, mots séparés par des tirets.")
  if (recettes.filter((r) => r.id === recette.id).length > 1) signaler(`l'identifiant « ${recette.id} » est déjà pris.`)
  if (!recette.nom.trim()) signaler("elle n'a pas de nom.")

  if (recette.ingredients.length === 0) signaler("elle n'a aucun ingrédient.")
  for (const { ingredient, g } of recette.ingredients) {
    if (!existe(ingredient)) signaler(`l'ingrédient « ${ingredient} » n'est pas dans le catalogue.`)
    if (!estPositif(g)) signaler(`la quantité de « ${ingredient} » doit être positive.`)
  }
  for (const id of doublons(recette.ingredients.map((q) => q.ingredient))) signaler(`« ${id} » apparaît plusieurs fois.`)

  recette.legumesVariables.forEach((emplacement, i) => {
    const place = `le Légume variable ${i + 1}`
    if (emplacement.options.length === 0) signaler(`${place} n'a aucune option.`)
    if (!estPositif(emplacement.g)) signaler(`${place} doit avoir une quantité positive.`)
    for (const id of emplacement.options) {
      if (!existe(id)) signaler(`${place} propose « ${id} », absent du catalogue.`)
      else if (!estFruitOuLegume(ingredients[id])) signaler(`${place} propose « ${id} », qui n'est pas un légume.`)
    }
    for (const id of doublons(emplacement.options)) signaler(`${place} propose « ${id} » plusieurs fois.`)
  })

  if (!estEntier(recette.tempsActifMin, 1)) signaler('le Temps actif doit être un nombre entier de minutes, au moins 1.')
  if (!estEntier(recette.tempsPassifMin, 0)) signaler('le temps passif doit être un nombre entier de minutes.')
  if (!estEntier(recette.batchMax, BATCH_MIN)) signaler(`la taille de Batch max doit être un entier d'au moins ${BATCH_MIN}.`)
  if (!estEntier(recette.conservationFrigoJours, 1)) {
    signaler('la conservation au frigo doit être un nombre entier de jours, au moins 1.')
  }
  for (const etiquette of recette.etiquettes) {
    if (!(ETIQUETTES as readonly string[]).includes(etiquette)) signaler(`l'étiquette « ${etiquette} » n'existe pas.`)
  }
  for (const etiquette of doublons(recette.etiquettes)) signaler(`l'étiquette « ${etiquette} » apparaît plusieurs fois.`)

  // Les protéines ne se calculent que sur une Recette dont tous les ingrédients sont connus.
  const references = [...recette.ingredients.map((q) => q.ingredient), ...recette.legumesVariables.flatMap((e) => e.options)]
  const calculable =
    references.every((id) => existe(id) && CIQUAL[ingredients[id].ciqual]) &&
    recette.legumesVariables.every((e) => e.options.length > 0)
  if (calculable) {
    const choix = legumesLesMoinsProteines(recette, ingredients)
    const { proteinesG } = valeursParPortion(recette, choix, ingredients)
    if (proteinesG < PROTEINES_MIN_PAR_PORTION_G) {
      const avec = choix.length > 0 ? ` avec ${choix.map((id) => ingredients[id].nom.toLocaleLowerCase('fr-FR')).join(', ')}` : ''
      signaler(
        `${formaterNombre(proteinesG, 1)} g de protéines par portion${avec}, il en faut au moins ${PROTEINES_MIN_PAR_PORTION_G}.`,
      )
    }
  }
  return problemes
}

/** Pour chaque Légume variable, l'option qui apporte le moins de protéines : le pire cas. */
function legumesLesMoinsProteines(recette: Recette, ingredients: Base['ingredients']): IdIngredient[] {
  return recette.legumesVariables.map((emplacement) => {
    const proteines = (id: IdIngredient) => valeursPour(ingredients[id], emplacement.g).proteinesG
    return emplacement.options.reduce((min, id) => (proteines(id) < proteines(min) ? id : min))
  })
}
