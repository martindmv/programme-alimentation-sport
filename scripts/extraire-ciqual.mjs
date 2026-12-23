// Extrait de la table Ciqual de l'ANSES les aliments utilisés par le catalogue
// d'ingrédients, et écrit src/alimentation/ciqual.ts.
//
//   node scripts/extraire-ciqual.mjs <dossier>
//
// <dossier> contient la table au format XML, décompressée (alim_*.xml et
// compo_*.xml), téléchargée depuis https://ciqual.anses.fr ou
// https://www.data.gouv.fr/fr/datasets/table-de-composition-nutritionnelle-des-aliments-ciqual/
//
// Lecture des teneurs : « traces » et « < x » comptent pour 0. Une teneur
// absente (« - ») en protéines, lipides ou glucides arrête l'extraction. Quand
// Ciqual ne donne pas l'énergie, on la recalcule avec les coefficients du
// règlement UE 1169/2011 et l'aliment est marqué kcalRecalculees.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { runnerImport } from 'vite'

const RACINE = resolve(fileURLToPath(import.meta.url), '../..')
const SORTIE = join(RACINE, 'src/alimentation/ciqual.ts')

const CONSTITUANTS = {
  kcal: '328', // Energie, Règlement UE N° 1169/2011 (kcal/100 g)
  proteinesG: '25000', // Protéines, N x facteur de Jones (g/100 g)
  lipidesG: '40000', // Lipides (g/100 g)
  glucidesG: '31000', // Glucides (g/100 g)
  fibresG: '34100',
  alcoolG: '60000',
  polyolsG: '34000',
  acidesOrganiquesG: '65000',
}

/** Règlement UE 1169/2011, annexe XIV : kcal par gramme. */
const KCAL_PAR_G = { proteinesG: 4, glucidesG: 4, lipidesG: 9, fibresG: 2, alcoolG: 7, polyolsG: 2.4, acidesOrganiquesG: 3 }

const dossier = process.argv[2]
if (!dossier) {
  console.error('Usage : node scripts/extraire-ciqual.mjs <dossier de la table Ciqual XML décompressée>')
  process.exit(1)
}

function fichier(prefixe) {
  const trouve = readdirSync(dossier).find((f) => f.startsWith(prefixe) && f.endsWith('.xml'))
  if (!trouve) throw new Error(`Pas de fichier ${prefixe}*.xml dans ${dossier}`)
  return trouve
}

function lireXml(nom) {
  const octets = readFileSync(join(dossier, nom))
  const encodage = /encoding="([^"]+)"/.exec(octets.subarray(0, 100).toString('latin1'))?.[1] ?? 'utf-8'
  return new TextDecoder(encodage).decode(octets)
}

/** « 12,4 » → 12.4 ; « traces » et « < 0,5 » → 0 ; « - » → undefined. */
function lireTeneur(texte) {
  if (texte === undefined || texte === '-' || texte === '') return undefined
  if (texte === 'traces' || texte.startsWith('<')) return 0
  const valeur = Number(texte.replace(',', '.'))
  if (Number.isNaN(valeur)) throw new Error(`Teneur illisible : « ${texte} »`)
  return valeur
}

const { module: catalogue } = await runnerImport(join(RACINE, 'src/alimentation/catalogue-ingredients.ts'), {
  configFile: false,
  logLevel: 'error',
})
const codes = new Set(Object.values(catalogue.INGREDIENTS).map((i) => String(i.ciqual)))

const fichierAlim = fichier('alim_')
const fichierCompo = fichier('compo_')
const noms = new Map()
for (const m of lireXml(fichierAlim).matchAll(/<alim_code>\s*(\d+)\s*<\/alim_code>\s*<alim_nom_fr>\s*(.*?)\s*<\/alim_nom_fr>/g)) {
  if (codes.has(m[1])) noms.set(m[1], m[2])
}
const voulus = new Set(Object.values(CONSTITUANTS))
const teneurs = new Map()
const COMPO = /<alim_code>\s*(\d+)\s*<\/alim_code>\s*<const_code>\s*(\d+)\s*<\/const_code>\s*<teneur>\s*(.*?)\s*<\/teneur>/g
for (const m of lireXml(fichierCompo).matchAll(COMPO)) {
  if (!codes.has(m[1]) || !voulus.has(m[2])) continue
  if (!teneurs.has(m[1])) teneurs.set(m[1], {})
  teneurs.get(m[1])[m[2]] = m[3]
}

const erreurs = []
const aliments = []
for (const code of [...codes].sort((a, b) => Number(a) - Number(b))) {
  const nom = noms.get(code)
  if (!nom) {
    erreurs.push(`${code} : absent de ${fichierAlim}`)
    continue
  }
  const brut = teneurs.get(code) ?? {}
  const v = Object.fromEntries(Object.entries(CONSTITUANTS).map(([cle, c]) => [cle, lireTeneur(brut[c])]))
  const manquants = ['proteinesG', 'lipidesG', 'glucidesG'].filter((cle) => v[cle] === undefined)
  if (manquants.length > 0) {
    erreurs.push(`${code} ${nom} : pas de valeur pour ${manquants.join(', ')}`)
    continue
  }
  const aliment = { nom, kcal: v.kcal, proteinesG: v.proteinesG, lipidesG: v.lipidesG, glucidesG: v.glucidesG }
  if (v.kcal === undefined) {
    const kcal = Object.entries(KCAL_PAR_G).reduce((total, [cle, k]) => total + k * (v[cle] ?? 0), 0)
    aliment.kcal = Math.round(kcal * 10) / 10
    aliment.kcalRecalculees = true
  }
  aliments.push([code, aliment])
}
if (erreurs.length > 0) {
  console.error(`Extraction impossible :\n- ${erreurs.join('\n- ')}`)
  process.exit(1)
}

const source = fichierAlim.replace(/^alim_|\.xml$/g, '').replaceAll('_', '-')
const lignes = aliments.map(([code, a]) => {
  const champs = [`nom: ${JSON.stringify(a.nom)}`, `kcal: ${a.kcal}`]
  if (a.kcalRecalculees) champs.push('kcalRecalculees: true')
  champs.push(`proteinesG: ${a.proteinesG}`, `lipidesG: ${a.lipidesG}`, `glucidesG: ${a.glucidesG}`)
  return `  ${code}: { ${champs.join(', ')} },`
})
writeFileSync(
  SORTIE,
  `// Généré par scripts/extraire-ciqual.mjs : ne pas modifier à la main.
import type { AlimentCiqual } from './ingredients'

/** D'où viennent les valeurs : la table Ciqual de l'ANSES, fichiers XML du ${source}. */
export const SOURCE_CIQUAL = 'Table Ciqual de l’ANSES, version du ${source}'

/** Les aliments Ciqual du catalogue d'ingrédients, par code ; valeurs pour 100 g. */
export const CIQUAL: Readonly<Record<number, AlimentCiqual>> = {
${lignes.join('\n')}
}
`,
)
const recalcules = aliments.filter(([, a]) => a.kcalRecalculees).map(([code, a]) => `${code} ${a.nom}`)
console.log(`${aliments.length} aliments écrits dans ${SORTIE}`)
if (recalcules.length > 0) console.log(`Énergie recalculée (absente de Ciqual) :\n- ${recalcules.join('\n- ')}`)
