// Télécharge le calendrier des fruits et légumes de saison de l'ADEME
// (https://impactco2.fr/outils/fruitsetlegumes) et écrit
// src/alimentation/calendrier-ademe.ts.
//
//   node scripts/extraire-saisons.mjs
//
// L'API donne, pour un mois, les produits de saison et tous leurs mois : on
// l'interroge pour chaque mois afin de n'en manquer aucun.
import { writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const RACINE = resolve(fileURLToPath(import.meta.url), '../..')
const SORTIE = join(RACINE, 'src/alimentation/calendrier-ademe.ts')
const API = 'https://impactco2.fr/api/v1/fruitsetlegumes'

const produits = new Map()
for (let mois = 1; mois <= 12; mois++) {
  const reponse = await fetch(`${API}?month=${mois}`)
  if (!reponse.ok) throw new Error(`${API}?month=${mois} : ${reponse.status} ${reponse.statusText}`)
  const { data } = await reponse.json()
  for (const { slug, name, months } of data) {
    const connu = produits.get(slug)
    if (connu && connu.mois.join() !== months.join()) throw new Error(`Mois incohérents pour ${slug} d'un mois à l'autre`)
    produits.set(slug, { nom: name, mois: [...months].sort((a, b) => a - b) })
  }
}

const lignes = [...produits]
  .sort(([a], [b]) => a.localeCompare(b))
  .map(([slug, p]) => `  ${/^[a-z]\w*$/i.test(slug) ? slug : JSON.stringify(slug)}: { nom: ${JSON.stringify(p.nom)}, mois: [${p.mois.join(', ')}] },`)
writeFileSync(
  SORTIE,
  `// Généré par scripts/extraire-saisons.mjs : ne pas modifier à la main.
import type { Mois } from './ingredients'

/** D'où viennent les mois de saison. */
export const SOURCE_CALENDRIER = 'Calendrier des fruits et légumes de saison de l’ADEME (impactco2.fr), relevé le ${new Date().toISOString().slice(0, 10)}'

/** Les produits du calendrier, par identifiant ; mois de 1 (janvier) à 12 (décembre). */
export const CALENDRIER_ADEME = {
${lignes.join('\n')}
} as const satisfies Record<string, { nom: string; mois: readonly Mois[] }>
`,
)
console.log(`${produits.size} produits écrits dans ${SORTIE}`)
