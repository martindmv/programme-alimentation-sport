// Vérifie la base embarquée (ingrédients et Recettes) : voir src/alimentation/verification.ts.
//
//   npm run verifier
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { runnerImport } from 'vite'

const RACINE = resolve(fileURLToPath(import.meta.url), '../..')
const { module } = await runnerImport(join(RACINE, 'src/alimentation/verification.ts'), {
  configFile: false,
  logLevel: 'error',
})
const problemes = module.verifierBase()
if (problemes.length > 0) {
  console.error(`La base a ${problemes.length} problème(s) :\n- ${problemes.join('\n- ')}`)
  process.exit(1)
}
console.log('La base est valide : chaque Recette apporte au moins 35 g de protéines par portion.')
