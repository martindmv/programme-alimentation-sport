export interface LienNavigation {
  cle: string
  titre: string
  chemin: string
}

/** Barre d'onglets en bas sur téléphone, colonne à gauche sur grand écran. */
export function Navigation({ liens, courant }: { liens: readonly LienNavigation[]; courant: string }) {
  return (
    <nav class="navigation" aria-label="Navigation principale">
      <p class="nom-app" aria-hidden="true">
        Programme
      </p>
      {liens.map((lien) => (
        <a key={lien.cle} href={lien.chemin} aria-current={lien.cle === courant ? 'page' : undefined}>
          {lien.titre}
        </a>
      ))}
    </nav>
  )
}
