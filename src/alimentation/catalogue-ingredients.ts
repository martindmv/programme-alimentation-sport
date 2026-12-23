import type { Ingredient } from './ingredients'

/**
 * Catalogue des ingrédients des Recettes et des Formules. Chacun pointe vers
 * un aliment Ciqual par son code : après avoir ajouté un ingrédient ou changé
 * un code, relancer scripts/extraire-ciqual.mjs pour mettre à jour ciqual.ts.
 *
 * Les Recettes et les Profils retiennent un ingrédient par son identifiant :
 * on ne change jamais l'identifiant d'un ingrédient publié.
 *
 * On choisit l'aliment Ciqual tel qu'on le pèse en cuisine : cru, sec,
 * égoutté pour une conserve.
 */
const CATALOGUE = {
  // Fruits et légumes
  oignon: {
    nom: 'Oignon',
    ciqual: 20239,
    rayon: 'fruits-legumes',
    achat: { nom: 'filet de 1 kg', g: 1000 },
    saison: 'oignon',
  },
  courgette: {
    nom: 'Courgette',
    ciqual: 20020,
    rayon: 'fruits-legumes',
    achat: { nom: 'courgette', g: 250 },
    saison: 'courgette',
  },
  carotte: {
    nom: 'Carotte',
    ciqual: 20009,
    rayon: 'fruits-legumes',
    achat: { nom: 'sachet de 1 kg', g: 1000 },
    saison: 'carotte',
  },
  brocoli: {
    nom: 'Brocoli',
    ciqual: 20057,
    rayon: 'fruits-legumes',
    achat: { nom: 'tête de brocoli', g: 500 },
    saison: 'brocoli',
  },
  poivron: {
    nom: 'Poivron rouge',
    ciqual: 20087,
    rayon: 'fruits-legumes',
    achat: { nom: 'poivron', g: 200 },
    saison: 'poivron',
  },
  poireau: {
    nom: 'Poireau',
    ciqual: 20039,
    rayon: 'fruits-legumes',
    achat: { nom: 'botte de 3 poireaux', g: 600 },
    saison: 'poireau',
  },
  'pomme-de-terre': {
    nom: 'Pomme de terre',
    ciqual: 4008,
    rayon: 'fruits-legumes',
    achat: { nom: 'filet de 2,5 kg', g: 2500 },
  },
  banane: {
    nom: 'Banane',
    ciqual: 13005,
    rayon: 'fruits-legumes',
    achat: { nom: 'banane', g: 120 },
    saison: 'banane',
  },
  pomme: {
    nom: 'Pomme',
    ciqual: 13620,
    noteCiqual: 'Ciqual ne donne pas d’énergie pour la pomme « tout type » : on prend la Golden avec la peau.',
    rayon: 'fruits-legumes',
    achat: { nom: 'pomme', g: 150 },
    saison: 'pomme',
  },

  // Boulangerie
  baguette: {
    nom: 'Baguette',
    ciqual: 7001,
    rayon: 'boulangerie',
    achat: { nom: 'baguette', g: 250 },
  },

  // Boucherie et poissonnerie
  'filet-poulet': {
    nom: 'Filet de poulet',
    ciqual: 36017,
    rayon: 'boucherie',
    achat: { nom: 'barquette de 4 filets', g: 500 },
    aCuisinerVite: true,
  },
  saumon: {
    nom: 'Pavé de saumon',
    ciqual: 26036,
    rayon: 'poissonnerie',
    achat: { nom: 'barquette de 2 pavés', g: 250 },
    aCuisinerVite: true,
  },

  // Crèmerie et œufs
  'lait-demi-ecreme': {
    nom: 'Lait demi-écrémé',
    ciqual: 19041,
    rayon: 'cremerie',
    achat: { nom: 'bouteille de 1 L', g: 1030 },
  },
  skyr: {
    nom: 'Skyr',
    ciqual: 19644,
    noteCiqual: 'Le skyr n’est pas dans Ciqual 2020 : on prend le fromage blanc nature 0 %, un peu moins riche en protéines.',
    rayon: 'cremerie',
    achat: { nom: 'pot de 450 g', g: 450 },
  },
  emmental: {
    nom: 'Emmental',
    ciqual: 12115,
    rayon: 'cremerie',
    achat: { nom: 'morceau de 250 g', g: 250 },
  },
  'emmental-rape': {
    nom: 'Emmental râpé',
    ciqual: 12118,
    rayon: 'cremerie',
    achat: { nom: 'sachet de 200 g', g: 200 },
  },
  oeuf: {
    nom: 'Œuf',
    ciqual: 22000,
    rayon: 'cremerie',
    achat: { nom: 'boîte de 6 œufs', g: 300 },
  },

  // Épicerie salée
  'riz-basmati': {
    nom: 'Riz basmati',
    ciqual: 9119,
    rayon: 'epicerie-salee',
    achat: { nom: 'paquet de 1 kg', g: 1000 },
    placard: true,
  },
  pates: {
    nom: 'Pâtes',
    ciqual: 9810,
    rayon: 'epicerie-salee',
    achat: { nom: 'paquet de 500 g', g: 500 },
    placard: true,
  },
  'huile-olive': {
    nom: 'Huile d’olive',
    ciqual: 17270,
    rayon: 'epicerie-salee',
    achat: { nom: 'bouteille de 1 L', g: 915 },
    placard: true,
  },
  'thon-naturel': {
    nom: 'Thon au naturel',
    ciqual: 26039,
    rayon: 'epicerie-salee',
    achat: { nom: 'boîte de 140 g', g: 104 },
  },
  'pulpe-tomate': {
    nom: 'Pulpe de tomate',
    ciqual: 20169,
    rayon: 'epicerie-salee',
    achat: { nom: 'boîte de 400 g', g: 400 },
  },

  // Épicerie sucrée
  'flocons-avoine': {
    nom: 'Flocons d’avoine',
    ciqual: 9311,
    rayon: 'epicerie-sucree',
    achat: { nom: 'paquet de 500 g', g: 500 },
  },
  crunchy: {
    nom: 'Crunchy',
    ciqual: 32108,
    noteCiqual: 'Ciqual n’a pas de « crunchy » : on prend le muesli croustillant aux fruits.',
    rayon: 'epicerie-sucree',
    achat: { nom: 'paquet de 500 g', g: 500 },
  },
  'beurre-cacahuete': {
    nom: 'Beurre de cacahuète',
    ciqual: 15202,
    rayon: 'epicerie-sucree',
    achat: { nom: 'pot de 350 g', g: 350 },
    placard: true,
  },
  'pate-a-tartiner': {
    nom: 'Pâte à tartiner',
    ciqual: 31032,
    rayon: 'epicerie-sucree',
    achat: { nom: 'pot de 400 g', g: 400 },
    placard: true,
  },
  confiture: {
    nom: 'Confiture',
    ciqual: 31006,
    rayon: 'epicerie-sucree',
    achat: { nom: 'pot de 370 g', g: 370 },
    placard: true,
  },
  'abricot-sec': {
    nom: 'Abricot sec',
    ciqual: 13001,
    rayon: 'epicerie-sucree',
    achat: { nom: 'sachet de 250 g', g: 250 },
  },

  // Surgelés
  'haricots-verts-surgeles': {
    nom: 'Haricots verts surgelés',
    ciqual: 20070,
    rayon: 'surgeles',
    achat: { nom: 'sachet de 1 kg', g: 1000 },
    saison: 'surgele',
  },
} satisfies Record<string, Ingredient>

export type IdIngredient = keyof typeof CATALOGUE

export const INGREDIENTS: Readonly<Record<IdIngredient, Ingredient>> = CATALOGUE

export function estIdIngredient(id: string): id is IdIngredient {
  return Object.hasOwn(INGREDIENTS, id)
}
