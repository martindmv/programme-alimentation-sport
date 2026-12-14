import { useEffect, useState } from 'preact/hooks'
import { BandeauMiseAJour } from './composants/bandeau-mise-a-jour'
import { Aujourdhui } from './ecrans/aujourdhui'
import { Reglages } from './ecrans/reglages'

const ECRANS = {
  aujourdhui: { titre: 'Aujourd’hui', chemin: '#/' },
  reglages: { titre: 'Réglages', chemin: '#/reglages' },
} as const

type Ecran = keyof typeof ECRANS

// Navigation par ancre (#/…) : aucune configuration serveur, et GitHub Pages
// sert toujours index.html.
function ecranCourant(): Ecran {
  return location.hash === ECRANS.reglages.chemin ? 'reglages' : 'aujourdhui'
}

export function App() {
  const [ecran, setEcran] = useState<Ecran>(ecranCourant)
  const enLigne = useEnLigne()

  useEffect(() => {
    const suivre = () => setEcran(ecranCourant())
    addEventListener('hashchange', suivre)
    return () => removeEventListener('hashchange', suivre)
  }, [])

  return (
    <div class="app">
      <header class="entete">
        <h1>{ECRANS[ecran].titre}</h1>
        {!enLigne && <span class="pastille">Hors-ligne</span>}
      </header>
      <BandeauMiseAJour />
      <main class="contenu">{ecran === 'reglages' ? <Reglages /> : <Aujourdhui />}</main>
      <nav class="onglets" aria-label="Navigation principale">
        {(Object.keys(ECRANS) as Ecran[]).map((cle) => (
          <a key={cle} href={ECRANS[cle].chemin} aria-current={cle === ecran ? 'page' : undefined}>
            {ECRANS[cle].titre}
          </a>
        ))}
      </nav>
    </div>
  )
}

function useEnLigne(): boolean {
  const [enLigne, setEnLigne] = useState(navigator.onLine)
  useEffect(() => {
    const maj = () => setEnLigne(navigator.onLine)
    addEventListener('online', maj)
    addEventListener('offline', maj)
    return () => {
      removeEventListener('online', maj)
      removeEventListener('offline', maj)
    }
  }, [])
  return enLigne
}
