import type { ComponentChildren } from 'preact'

/** Une Fiche conseil : un titre à toucher, le texte et sa source dessous, sans quitter l'écran. */
export function FicheConseil({
  titre,
  source,
  children,
}: {
  titre: string
  /** Sans lien, pour se lire hors ligne : « ANSES, 2026 ». */
  source: string
  children: ComponentChildren
}) {
  return (
    <details class="explication fiche-conseil">
      <summary>{titre}</summary>
      <div class="texte">
        {children}
        <p class="discret">Source : {source}</p>
      </div>
    </details>
  )
}
