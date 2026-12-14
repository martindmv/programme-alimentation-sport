/**
 * Remettre un fichier à l'utilisateur. Sur iPhone, la feuille de partage
 * permet « Enregistrer dans Fichiers » (ou AirDrop, Mail…) ; ailleurs, on télécharge.
 */
export type ResultatEnregistrement = 'enregistre' | 'annule' | 'geste-requis'

export async function enregistrerFichier(fichier: File): Promise<ResultatEnregistrement> {
  if (partageDeFichiersPossible(fichier)) {
    try {
      await navigator.share({ files: [fichier], title: fichier.name })
      return 'enregistre'
    } catch (erreur) {
      if (erreur instanceof DOMException && erreur.name === 'AbortError') return 'annule'
      // Safari exige un geste récent : la préparation du fichier a pu le faire expirer.
      if (erreur instanceof DOMException && erreur.name === 'NotAllowedError') return 'geste-requis'
      throw erreur
    }
  }
  telecharger(fichier)
  return 'enregistre'
}

function partageDeFichiersPossible(fichier: File): boolean {
  const ecranTactile = window.matchMedia('(pointer: coarse)').matches
  return ecranTactile && typeof navigator.canShare === 'function' && navigator.canShare({ files: [fichier] })
}

function telecharger(fichier: File): void {
  const url = URL.createObjectURL(fichier)
  const lien = document.createElement('a')
  lien.href = url
  lien.download = fichier.name
  document.body.append(lien)
  lien.click()
  lien.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}
