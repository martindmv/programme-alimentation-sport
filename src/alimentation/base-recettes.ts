import type { Recette } from './recettes'

/**
 * La base de Recettes intégrée. Quantités pour une portion, pesées comme dans
 * Ciqual (cru, sec, égoutté) ; `npm run verifier` contrôle chaque Recette.
 */
export const RECETTES: readonly Recette[] = [
  {
    id: 'poulet-riz-legume',
    nom: 'Poulet, riz et légume de saison',
    ingredients: [
      { ingredient: 'filet-poulet', g: 180 },
      { ingredient: 'riz-basmati', g: 90 },
      { ingredient: 'huile-olive', g: 10 },
    ],
    legumesVariables: [
      { options: ['courgette', 'poivron', 'carotte', 'brocoli', 'haricots-verts-surgeles'], g: 150 },
    ],
    tempsActifMin: 25,
    tempsPassifMin: 15,
    batchMax: 4,
    conservationFrigoJours: 3,
    congelable: true,
    etiquettes: ['poêlée'],
  },
  {
    id: 'saumon-pommes-de-terre-poireaux',
    nom: 'Saumon au four, pommes de terre et poireaux',
    ingredients: [
      { ingredient: 'saumon', g: 160 },
      { ingredient: 'pomme-de-terre', g: 250 },
      { ingredient: 'poireau', g: 150 },
      { ingredient: 'huile-olive', g: 10 },
    ],
    legumesVariables: [],
    tempsActifMin: 20,
    tempsPassifMin: 40,
    batchMax: 4,
    conservationFrigoJours: 2,
    congelable: false,
    etiquettes: ['au four', 'poisson'],
  },
  {
    id: 'pates-thon-tomate',
    nom: 'Pâtes au thon et à la tomate',
    ingredients: [
      { ingredient: 'pates', g: 110 },
      { ingredient: 'thon-naturel', g: 110 },
      { ingredient: 'pulpe-tomate', g: 150 },
      { ingredient: 'oignon', g: 40 },
      { ingredient: 'huile-olive', g: 10 },
      { ingredient: 'emmental-rape', g: 20 },
    ],
    legumesVariables: [],
    tempsActifMin: 20,
    tempsPassifMin: 10,
    batchMax: 5,
    conservationFrigoJours: 3,
    congelable: true,
    etiquettes: ['poisson'],
  },
]
