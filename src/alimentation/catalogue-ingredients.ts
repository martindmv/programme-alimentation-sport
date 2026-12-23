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
  //
  // L'oignon, l'ail et l'échalote ne portent pas de saison, comme la pomme de
  // terre : ils se conservent et s'achètent toute l'année. Le calendrier de
  // l'ADEME leur donne des mois de saison, mais les suivre rendrait hors saison
  // presque toutes les Recettes une partie de l'année.
  oignon: {
    nom: 'Oignon',
    ciqual: 20239,
    rayon: 'fruits-legumes',
    achat: { nom: 'filet de 1 kg', g: 1000 },
  },
  ail: {
    nom: 'Ail',
    ciqual: 11000,
    rayon: 'fruits-legumes',
    achat: { nom: 'tête d’ail', g: 50 },
  },
  echalote: {
    nom: 'Échalote',
    ciqual: 20097,
    rayon: 'fruits-legumes',
    achat: { nom: 'sachet de 250 g', g: 250 },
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
  aubergine: {
    nom: 'Aubergine',
    ciqual: 20053,
    rayon: 'fruits-legumes',
    achat: { nom: 'aubergine', g: 300 },
    saison: 'aubergine',
  },
  tomate: {
    nom: 'Tomate',
    ciqual: 20047,
    rayon: 'fruits-legumes',
    achat: { nom: 'tomate', g: 150 },
    saison: 'tomate',
  },
  'haricot-vert': {
    nom: 'Haricots verts frais',
    ciqual: 20061,
    rayon: 'fruits-legumes',
    achat: { nom: 'barquette de 500 g', g: 500 },
    saison: 'haricotvert',
  },
  'chou-fleur': {
    nom: 'Chou-fleur',
    ciqual: 20016,
    rayon: 'fruits-legumes',
    achat: { nom: 'chou-fleur', g: 600 },
    saison: 'choufleur',
  },
  courge: {
    nom: 'Courge butternut',
    ciqual: 20138,
    rayon: 'fruits-legumes',
    achat: { nom: 'courge butternut', g: 800 },
    saison: 'courge',
  },
  epinard: {
    nom: 'Épinards frais',
    ciqual: 20059,
    rayon: 'fruits-legumes',
    achat: { nom: 'sachet de 400 g', g: 400 },
    saison: 'epinard',
  },
  navet: {
    nom: 'Navet',
    ciqual: 20064,
    rayon: 'fruits-legumes',
    achat: { nom: 'botte de navets', g: 500 },
    saison: 'navet',
  },
  panais: {
    nom: 'Panais',
    ciqual: 20181,
    rayon: 'fruits-legumes',
    achat: { nom: 'panais', g: 200 },
    saison: 'panais',
  },
  fenouil: {
    nom: 'Fenouil',
    ciqual: 20028,
    rayon: 'fruits-legumes',
    achat: { nom: 'bulbe de fenouil', g: 250 },
    saison: 'fenouil',
  },
  endive: {
    nom: 'Endive',
    ciqual: 20026,
    rayon: 'fruits-legumes',
    achat: { nom: 'sachet de 1 kg', g: 1000 },
    saison: 'endive',
  },
  // Cultivé en champignonnière toute l'année, absent du calendrier de l'ADEME : pas de saison.
  champignon: {
    nom: 'Champignons de Paris',
    ciqual: 20056,
    rayon: 'fruits-legumes',
    achat: { nom: 'barquette de 250 g', g: 250 },
  },
  'pomme-de-terre': {
    nom: 'Pomme de terre',
    ciqual: 4008,
    rayon: 'fruits-legumes',
    achat: { nom: 'filet de 2,5 kg', g: 2500 },
  },
  // Absente du calendrier de l'ADEME et se conserve comme la pomme de terre : pas de saison.
  'patate-douce': {
    nom: 'Patate douce',
    ciqual: 4101,
    rayon: 'fruits-legumes',
    achat: { nom: 'patate douce', g: 400 },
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
  'haut-cuisse-poulet': {
    nom: 'Haut de cuisse de poulet désossé',
    ciqual: 36019,
    rayon: 'boucherie',
    achat: { nom: 'barquette de 6 hauts de cuisse', g: 600 },
    aCuisinerVite: true,
  },
  'escalope-dinde': {
    nom: 'Escalope de dinde',
    ciqual: 36304,
    rayon: 'boucherie',
    achat: { nom: 'barquette de 4 escalopes', g: 500 },
    aCuisinerVite: true,
  },
  'filet-mignon-porc': {
    nom: 'Filet mignon de porc',
    ciqual: 28204,
    rayon: 'boucherie',
    achat: { nom: 'filet mignon', g: 500 },
    aCuisinerVite: true,
  },
  'echine-porc': {
    nom: 'Échine de porc',
    ciqual: 28302,
    rayon: 'boucherie',
    achat: { nom: 'barquette de 600 g', g: 600 },
    aCuisinerVite: true,
  },
  'saute-porc': {
    nom: 'Sauté de porc',
    ciqual: 28001,
    noteCiqual: 'Le sauté de porc se taille dans l’épaule : on prend l’épaule crue.',
    rayon: 'boucherie',
    achat: { nom: 'barquette de 800 g', g: 800 },
    aCuisinerVite: true,
  },
  'boeuf-hache': {
    nom: 'Bœuf haché 5 %',
    ciqual: 6250,
    rayon: 'boucherie',
    achat: { nom: 'barquette de 500 g', g: 500 },
    aCuisinerVite: true,
  },
  'boeuf-a-braiser': {
    nom: 'Bœuf à braiser',
    ciqual: 6231,
    rayon: 'boucherie',
    achat: { nom: 'barquette de 1 kg', g: 1000 },
    aCuisinerVite: true,
  },
  // Cuits ou salés, ils se gardent plus longtemps que la viande crue.
  'jambon-blanc': {
    nom: 'Jambon blanc',
    ciqual: 28900,
    rayon: 'boucherie',
    achat: { nom: 'paquet de 4 tranches', g: 160 },
  },
  lardons: {
    nom: 'Lardons nature',
    ciqual: 28501,
    rayon: 'boucherie',
    achat: { nom: 'barquette de 200 g', g: 200 },
  },
  saumon: {
    nom: 'Pavé de saumon',
    ciqual: 26036,
    rayon: 'poissonnerie',
    achat: { nom: 'barquette de 2 pavés', g: 250 },
    aCuisinerVite: true,
  },
  truite: {
    nom: 'Filet de truite',
    ciqual: 27009,
    rayon: 'poissonnerie',
    achat: { nom: 'barquette de 2 filets', g: 250 },
    aCuisinerVite: true,
  },
  maquereau: {
    nom: 'Filet de maquereau',
    ciqual: 26051,
    rayon: 'poissonnerie',
    achat: { nom: 'barquette de 4 filets', g: 400 },
    aCuisinerVite: true,
  },
  cabillaud: {
    nom: 'Dos de cabillaud',
    ciqual: 26043,
    rayon: 'poissonnerie',
    achat: { nom: 'barquette de 2 dos', g: 300 },
    aCuisinerVite: true,
  },
  colin: {
    nom: 'Filet de colin',
    ciqual: 26129,
    rayon: 'poissonnerie',
    achat: { nom: 'barquette de 2 filets', g: 300 },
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
  'creme-legere': {
    nom: 'Crème fraîche légère',
    ciqual: 19431,
    rayon: 'cremerie',
    achat: { nom: 'pot de 20 cl', g: 200 },
  },
  beurre: {
    nom: 'Beurre doux',
    ciqual: 16400,
    rayon: 'cremerie',
    achat: { nom: 'plaquette de 250 g', g: 250 },
    placard: true,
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
  parmesan: {
    nom: 'Parmesan',
    ciqual: 12120,
    rayon: 'cremerie',
    achat: { nom: 'sachet de 100 g', g: 100 },
  },
  mozzarella: {
    nom: 'Mozzarella',
    ciqual: 19590,
    rayon: 'cremerie',
    achat: { nom: 'boule de 125 g', g: 125 },
  },
  'yaourt-nature': {
    nom: 'Yaourt nature',
    ciqual: 19593,
    rayon: 'cremerie',
    achat: { nom: 'pack de 4 pots', g: 500 },
  },
  feta: {
    nom: 'Feta',
    ciqual: 12066,
    rayon: 'cremerie',
    achat: { nom: 'paquet de 200 g', g: 200 },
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
  'riz-risotto': {
    nom: 'Riz à risotto',
    ciqual: 9100,
    noteCiqual: 'Ciqual n’a pas de riz arborio : on prend le riz blanc cru.',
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
  'feuilles-lasagne': {
    nom: 'Feuilles de lasagne',
    ciqual: 9810,
    rayon: 'epicerie-salee',
    achat: { nom: 'boîte de 500 g', g: 500 },
    placard: true,
  },
  semoule: {
    nom: 'Semoule',
    ciqual: 9610,
    rayon: 'epicerie-salee',
    achat: { nom: 'paquet de 1 kg', g: 1000 },
    placard: true,
  },
  boulgour: {
    nom: 'Boulgour',
    ciqual: 9690,
    rayon: 'epicerie-salee',
    achat: { nom: 'paquet de 500 g', g: 500 },
    placard: true,
  },
  quinoa: {
    nom: 'Quinoa',
    ciqual: 9340,
    rayon: 'epicerie-salee',
    achat: { nom: 'paquet de 500 g', g: 500 },
    placard: true,
  },
  'lentilles-vertes': {
    nom: 'Lentilles vertes',
    ciqual: 20585,
    rayon: 'epicerie-salee',
    achat: { nom: 'paquet de 500 g', g: 500 },
    placard: true,
  },
  'lentilles-corail': {
    nom: 'Lentilles corail',
    ciqual: 20535,
    rayon: 'epicerie-salee',
    achat: { nom: 'paquet de 500 g', g: 500 },
    placard: true,
  },
  'pois-chiches': {
    nom: 'Pois chiches en conserve',
    ciqual: 20532,
    rayon: 'epicerie-salee',
    achat: { nom: 'boîte de 400 g', g: 265 },
  },
  'haricots-blancs': {
    nom: 'Haricots blancs en conserve',
    ciqual: 20511,
    rayon: 'epicerie-salee',
    achat: { nom: 'boîte de 400 g', g: 250 },
  },
  farine: {
    nom: 'Farine de blé',
    ciqual: 9436,
    rayon: 'epicerie-salee',
    achat: { nom: 'paquet de 1 kg', g: 1000 },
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
  sardines: {
    nom: 'Sardines à l’huile d’olive',
    ciqual: 26040,
    rayon: 'epicerie-salee',
    achat: { nom: 'boîte de 135 g', g: 100 },
  },
  'pulpe-tomate': {
    nom: 'Pulpe de tomate',
    ciqual: 20169,
    rayon: 'epicerie-salee',
    achat: { nom: 'boîte de 400 g', g: 400 },
  },
  'lait-coco': {
    nom: 'Lait de coco',
    ciqual: 18041,
    rayon: 'epicerie-salee',
    achat: { nom: 'brique de 20 cl', g: 200 },
  },
  'bouillon-volaille': {
    nom: 'Bouillon de volaille en cube',
    ciqual: 11174,
    rayon: 'epicerie-salee',
    achat: { nom: 'boîte de 10 cubes', g: 100 },
    placard: true,
  },
  'sauce-soja': {
    nom: 'Sauce soja',
    ciqual: 11104,
    rayon: 'epicerie-salee',
    achat: { nom: 'bouteille de 25 cl', g: 275 },
    placard: true,
  },
  moutarde: {
    nom: 'Moutarde',
    ciqual: 11013,
    rayon: 'epicerie-salee',
    achat: { nom: 'pot de 200 g', g: 200 },
    placard: true,
  },
  pesto: {
    nom: 'Pesto',
    ciqual: 11179,
    rayon: 'epicerie-salee',
    achat: { nom: 'pot de 190 g', g: 190 },
  },
  'haricots-rouges': {
    nom: 'Haricots rouges en conserve',
    ciqual: 20524,
    rayon: 'epicerie-salee',
    achat: { nom: 'boîte de 400 g', g: 250 },
  },
  'olives-noires': {
    nom: 'Olives noires',
    ciqual: 13032,
    rayon: 'epicerie-salee',
    achat: { nom: 'bocal de 160 g', g: 160 },
  },
  'nuoc-mam': {
    nom: 'Nuoc-mâm',
    ciqual: 11194,
    rayon: 'epicerie-salee',
    achat: { nom: 'bouteille de 20 cl', g: 240 },
    placard: true,
  },
  'vin-blanc': {
    nom: 'Vin blanc sec',
    ciqual: 5215,
    rayon: 'epicerie-salee',
    achat: { nom: 'bouteille de 75 cl', g: 750 },
    placard: true,
  },
  cidre: {
    nom: 'Cidre brut',
    ciqual: 5006,
    rayon: 'epicerie-salee',
    achat: { nom: 'bouteille de 75 cl', g: 750 },
  },
  // Épices et herbes : parfumées, jamais pimentées.
  'herbes-provence': {
    nom: 'Herbes de Provence',
    ciqual: 11060,
    rayon: 'epicerie-salee',
    achat: { nom: 'pot de 20 g', g: 20 },
    placard: true,
  },
  'bouquet-garni': {
    nom: 'Bouquet garni',
    ciqual: 11038,
    noteCiqual: 'Ciqual n’a pas de bouquet garni : on prend le thym séché, qui en fait l’essentiel.',
    rayon: 'epicerie-salee',
    achat: { nom: 'sachet de 10 bouquets', g: 30 },
    placard: true,
  },
  paprika: {
    nom: 'Paprika doux',
    ciqual: 11049,
    rayon: 'epicerie-salee',
    achat: { nom: 'pot de 40 g', g: 40 },
    placard: true,
  },
  cumin: {
    nom: 'Cumin',
    ciqual: 11042,
    rayon: 'epicerie-salee',
    achat: { nom: 'pot de 40 g', g: 40 },
    placard: true,
  },
  gingembre: {
    nom: 'Gingembre en poudre',
    ciqual: 11006,
    rayon: 'epicerie-salee',
    achat: { nom: 'pot de 30 g', g: 30 },
    placard: true,
  },
  curcuma: {
    nom: 'Curcuma',
    ciqual: 11089,
    rayon: 'epicerie-salee',
    achat: { nom: 'pot de 40 g', g: 40 },
    placard: true,
  },
  muscade: {
    nom: 'Muscade en poudre',
    ciqual: 11048,
    rayon: 'epicerie-salee',
    achat: { nom: 'pot de 30 g', g: 30 },
    placard: true,
  },
  curry: {
    nom: 'Curry en poudre',
    ciqual: 11005,
    rayon: 'epicerie-salee',
    achat: { nom: 'pot de 40 g', g: 40 },
    placard: true,
  },
  'epices-couscous': {
    nom: 'Épices à couscous',
    ciqual: 11042,
    noteCiqual: 'Ciqual n’a pas de mélange à couscous : on prend le cumin, son épice principale.',
    rayon: 'epicerie-salee',
    achat: { nom: 'pot de 40 g', g: 40 },
    placard: true,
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
  miel: {
    nom: 'Miel',
    ciqual: 31008,
    rayon: 'epicerie-sucree',
    achat: { nom: 'pot de 500 g', g: 500 },
    placard: true,
  },
  sucre: {
    nom: 'Sucre en poudre',
    ciqual: 31016,
    rayon: 'epicerie-sucree',
    achat: { nom: 'paquet de 1 kg', g: 1000 },
    placard: true,
  },
  'abricot-sec': {
    nom: 'Abricot sec',
    ciqual: 13001,
    rayon: 'epicerie-sucree',
    achat: { nom: 'sachet de 250 g', g: 250 },
  },

  // Surgelés : de saison toute l'année, et le poisson surgelé se garde pour la fin de semaine.
  'haricots-verts-surgeles': {
    nom: 'Haricots verts surgelés',
    ciqual: 20070,
    rayon: 'surgeles',
    achat: { nom: 'sachet de 1 kg', g: 1000 },
    saison: 'surgele',
  },
  'epinards-surgeles': {
    nom: 'Épinards surgelés',
    ciqual: 20083,
    rayon: 'surgeles',
    achat: { nom: 'sachet de 750 g', g: 750 },
    saison: 'surgele',
  },
  'brocoli-surgele': {
    nom: 'Brocoli surgelé',
    ciqual: 20204,
    rayon: 'surgeles',
    achat: { nom: 'sachet de 1 kg', g: 1000 },
    saison: 'surgele',
  },
  'petits-pois-surgeles': {
    nom: 'Petits pois surgelés',
    ciqual: 20084,
    rayon: 'surgeles',
    achat: { nom: 'sachet de 1 kg', g: 1000 },
    saison: 'surgele',
  },
  'lieu-noir-surgele': {
    nom: 'Filets de lieu noir surgelés',
    ciqual: 26047,
    rayon: 'surgeles',
    achat: { nom: 'sachet de 1 kg', g: 1000 },
  },
  'merlu-surgele': {
    nom: 'Filets de merlu surgelés',
    ciqual: 26048,
    rayon: 'surgeles',
    achat: { nom: 'sachet de 1 kg', g: 1000 },
  },
  'crevettes-surgelees': {
    nom: 'Crevettes décortiquées surgelées',
    ciqual: 10038,
    rayon: 'surgeles',
    achat: { nom: 'sachet de 500 g', g: 500 },
  },
} satisfies Record<string, Ingredient>

export type IdIngredient = keyof typeof CATALOGUE

export const INGREDIENTS: Readonly<Record<IdIngredient, Ingredient>> = CATALOGUE

export function estIdIngredient(id: string): id is IdIngredient {
  return Object.hasOwn(INGREDIENTS, id)
}
