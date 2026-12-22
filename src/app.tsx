import { useCallback, useEffect, useState } from 'preact/hooks'
import { BandeauMiseAJour } from './composants/bandeau-mise-a-jour'
import { ImportSauvegarde } from './composants/import-sauvegarde'
import { Aujourdhui } from './ecrans/aujourdhui'
import { Questionnaire } from './ecrans/questionnaire'
import { Reglages } from './ecrans/reglages'
import { reponsesInitiales, type Profil } from './profil/profil'
import { baseApp } from './stockage/base-app'
import { enregistrerProfil, lireProfil } from './stockage/profil'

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
  const { profil, setProfil, recharger, erreur } = useProfil()

  useEffect(() => {
    const suivre = () => setEcran(ecranCourant())
    addEventListener('hashchange', suivre)
    return () => removeEventListener('hashchange', suivre)
  }, [])

  // Le Questionnaire initial ne s'affiche que tant qu'il n'y a pas de Profil sur l'appareil.
  if (erreur || profil === null) {
    const terminer = async (nouveau: Profil) => {
      await enregistrerProfil(await baseApp(), nouveau)
      location.hash = ECRANS.aujourdhui.chemin
      setProfil(nouveau)
    }
    return (
      <div class="app">
        <header class="entete">
          <h1>Questionnaire initial</h1>
          {!enLigne && <span class="pastille">Hors-ligne</span>}
        </header>
        <BandeauMiseAJour />
        <main class="contenu">
          {erreur ? (
            <p class="message erreur" role="alert">
              Impossible de lire les données de l’appareil. Fermez puis rouvrez l’app.
            </p>
          ) : (
            <Questionnaire initial={reponsesInitiales()} accueil libelleFin="Terminer" onTermine={terminer}>
              <div class="restauration">
                <p class="discret">Vous avez une sauvegarde d’un autre appareil ? Restaurez-la plutôt que de répondre.</p>
                <ImportSauvegarde libelle="Restaurer une sauvegarde" onRestaure={() => void recharger()} />
              </div>
            </Questionnaire>
          )}
        </main>
      </div>
    )
  }

  if (profil === undefined) return <div class="app" aria-busy="true" />

  return (
    <div class="app">
      <header class="entete">
        <h1>{ECRANS[ecran].titre}</h1>
        {!enLigne && <span class="pastille">Hors-ligne</span>}
      </header>
      <BandeauMiseAJour />
      <main class="contenu">
        {ecran === 'reglages' ? (
          <Reglages profil={profil} onProfilEnregistre={setProfil} onDonneesRestaurees={recharger} />
        ) : (
          <Aujourdhui profil={profil} />
        )}
      </main>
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

/** Le Profil de l'appareil : undefined pendant la lecture, null s'il n'y en a pas encore. */
function useProfil() {
  const [profil, setProfil] = useState<Profil | null | undefined>(undefined)
  const [erreur, setErreur] = useState(false)

  const recharger = useCallback(async () => {
    try {
      setProfil((await lireProfil(await baseApp())) ?? null)
    } catch (e) {
      console.error(e)
      setErreur(true)
    }
  }, [])

  useEffect(() => {
    void recharger()
  }, [recharger])

  return { profil, setProfil, recharger, erreur }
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
