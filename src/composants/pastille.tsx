/**
 * Chaque aliment a sa couleur, celle qu'on lui voit sur l'étal ; c'est la
 * signature visuelle de l'app. Un aliment absent de la table reçoit la
 * pastille neutre, ajourée pour ne se confondre avec aucune couleur.
 *
 * Les clés sont sans accent ni majuscule ; « lait demi-écrémé » retombe sur
 * « lait » (on retire des mots à la fin jusqu'à trouver une clé).
 */
const COULEURS_ALIMENTS: Readonly<Record<string, string>> = {
  // Féculents et céréales
  "flocons d'avoine": '#d6c19a',
  avoine: '#d6c19a',
  crunchy: '#d9a55b',
  pain: '#d6a766',
  baguette: '#d6a766',
  riz: '#dccfae',
  pates: '#f0d79a',
  'pomme de terre': '#e6cf94',
  lentilles: '#b07a4a',
  // Laitages et œufs
  lait: '#b3d1ea',
  skyr: '#c6dcee',
  fromage: '#f0c566',
  emmental: '#f0c566',
  oeuf: '#f2c230',
  oeufs: '#f2c230',
  // Protéines
  poulet: '#ebc9a0',
  dinde: '#ebc9a0',
  porc: '#e9a9a0',
  boeuf: '#a8473b',
  saumon: '#ee9a86',
  thon: '#b85c5c',
  cabillaud: '#d9d2c4',
  // Fruits
  banane: '#f5d96b',
  pomme: '#e06c5a',
  poire: '#c9d36b',
  orange: '#f29b38',
  clementine: '#f29b38',
  kiwi: '#8fb34a',
  fraise: '#e2475a',
  fraises: '#e2475a',
  cerise: '#b3283d',
  cerises: '#b3283d',
  abricot: '#f2a65a',
  peche: '#f6b38a',
  prune: '#7b4a8c',
  raisin: '#a7c26b',
  'raisins secs': '#8a5a3c',
  pruneaux: '#5a3550',
  figues: '#8c5a6e',
  // Légumes
  poireau: '#a9c98a',
  poireaux: '#a9c98a',
  carotte: '#f08a3c',
  carottes: '#f08a3c',
  courge: '#f0a04b',
  brocoli: '#5e9e57',
  epinards: '#4f8a4a',
  tomate: '#e5604d',
  // Sucré et gras
  'beurre de cacahuete': '#c98f55',
  'pate a tartiner': '#7a4e35',
  confiture: '#c8485a',
}

function normaliser(nom: string): string {
  return nom
    .toLowerCase()
    .replace(/[’`]/g, "'")
    .replace(/œ/g, 'oe')
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .trim()
}

/** La couleur de l'aliment, ou undefined s'il n'en a pas : il prendra la pastille neutre. */
export function couleurAliment(nom: string): string | undefined {
  const mots = normaliser(nom).split(/\s+/)
  for (let n = mots.length; n > 0; n--) {
    const couleur = COULEURS_ALIMENTS[mots.slice(0, n).join(' ')]
    if (couleur) return couleur
  }
  return undefined
}

/** Le petit rond de couleur posé devant un aliment ; décoratif, le nom est toujours écrit à côté. */
export function Pastille({ aliment }: { aliment: string }) {
  const couleur = couleurAliment(aliment)
  return (
    <span
      class={couleur ? 'pastille' : 'pastille neutre'}
      style={couleur ? { '--couleur': couleur } : undefined}
      aria-hidden="true"
    />
  )
}
