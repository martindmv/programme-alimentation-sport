// Généré par scripts/extraire-ciqual.mjs : ne pas modifier à la main.
import type { AlimentCiqual } from './ingredients'

/** D'où viennent les valeurs : la table Ciqual de l'ANSES, fichiers XML du 2020-07-07. */
export const SOURCE_CIQUAL = 'Table Ciqual de l’ANSES, version du 2020-07-07'

/** Les aliments Ciqual du catalogue d'ingrédients, par code ; valeurs pour 100 g. */
export const CIQUAL: Readonly<Record<number, AlimentCiqual>> = {
  4008: { nom: "Pomme de terre, sans peau, crue", kcal: 80.5, proteinesG: 2.16, lipidesG: 0.18, glucidesG: 16.2 },
  7001: { nom: "Pain, baguette, courante", kcal: 287, proteinesG: 8.27, lipidesG: 1.4, glucidesG: 58.3 },
  9119: { nom: "Riz thaï ou basmati, cru", kcal: 353, proteinesG: 7.67, lipidesG: 0.84, glucidesG: 77.8 },
  9311: { nom: "Flocon d'avoine", kcal: 367, proteinesG: 13.3, lipidesG: 6.51, glucidesG: 57.9 },
  9810: { nom: "Pâtes sèches standard, crues", kcal: 336, proteinesG: 11.5, lipidesG: 1.79, glucidesG: 65.8 },
  12115: { nom: "Emmental ou emmenthal", kcal: 373, proteinesG: 27.9, lipidesG: 28.8, glucidesG: 0 },
  12118: { nom: "Emmental ou emmenthal râpé", kcal: 367, proteinesG: 28.1, lipidesG: 28.6, glucidesG: 0 },
  13001: { nom: "Abricot, dénoyauté, sec", kcal: 239, proteinesG: 2.88, lipidesG: 0.5, glucidesG: 59.1 },
  13005: { nom: "Banane, pulpe, crue", kcal: 90.5, proteinesG: 1.06, lipidesG: 0, glucidesG: 19.7 },
  13620: { nom: "Pomme Golden, pulpe et peau, crue", kcal: 57.1, proteinesG: 0, lipidesG: 0, glucidesG: 12.8 },
  15202: { nom: "Beurre de cacahuète ou Pâte d'arachide", kcal: 635.7, kcalRecalculees: true, proteinesG: 22.2, lipidesG: 52.5, glucidesG: 16.1 },
  17270: { nom: "Huile d'olive vierge extra", kcal: 900, proteinesG: 0, lipidesG: 99.9, glucidesG: 0 },
  19041: { nom: "Lait demi-écrémé, UHT", kcal: 47, proteinesG: 3.38, lipidesG: 1.55, glucidesG: 4.83 },
  19644: { nom: "Fromage blanc nature, 0% MG", kcal: 49.4, proteinesG: 7.95, lipidesG: 0.044, glucidesG: 3.89 },
  20009: { nom: "Carotte, crue", kcal: 40.2, proteinesG: 0.63, lipidesG: 0, glucidesG: 7.59 },
  20020: { nom: "Courgette, pulpe et peau, crue", kcal: 16.5, proteinesG: 1.23, lipidesG: 0.26, glucidesG: 1.8 },
  20039: { nom: "Poireau, cru", kcal: 32.3, proteinesG: 1.49, lipidesG: 0.25, glucidesG: 4.9 },
  20057: { nom: "Brocoli, cru", kcal: 36, kcalRecalculees: true, proteinesG: 3.95, lipidesG: 0.48, glucidesG: 1.7 },
  20070: { nom: "Haricot vert, surgelé, cru", kcal: 34, proteinesG: 1.97, lipidesG: 0.17, glucidesG: 4.35 },
  20087: { nom: "Poivron rouge, cru", kcal: 36.6, proteinesG: 1.06, lipidesG: 0, glucidesG: 5.98 },
  20169: { nom: "Tomate, pulpe, appertisée", kcal: 26.1, proteinesG: 1.2, lipidesG: 0, glucidesG: 3.63 },
  20239: { nom: "Oignon jaune, cru", kcal: 37.8, proteinesG: 1.19, lipidesG: 0, glucidesG: 6.39 },
  22000: { nom: "Oeuf, cru", kcal: 140, proteinesG: 12.7, lipidesG: 9.83, glucidesG: 0.27 },
  26036: { nom: "Saumon, cru, élevage", kcal: 194, proteinesG: 20.5, lipidesG: 12.4, glucidesG: 0 },
  26039: { nom: "Thon, au naturel, appertisé, égoutté", kcal: 111, proteinesG: 26.8, lipidesG: 0.4, glucidesG: 0 },
  31006: { nom: "Confiture ou Marmelade, tout type de fruits (aliment moyen)", kcal: 249, proteinesG: 0.29, lipidesG: 0.31, glucidesG: 60.2 },
  31032: { nom: "Pâte à tartiner chocolat et noisette", kcal: 549.7, kcalRecalculees: true, proteinesG: 5.02, lipidesG: 32.4, glucidesG: 57.9 },
  32108: { nom: "Muesli croustillant aux fruits et/ou fruits secs, graines (non enrichi en vitamines et minéraux)", kcal: 436, proteinesG: 8.88, lipidesG: 16.7, glucidesG: 59.7 },
  36017: { nom: "Poulet, filet, sans peau, cru", kcal: 110, proteinesG: 23.4, lipidesG: 1.5, glucidesG: 0 },
}
