import { useEffect } from 'preact/hooks'
import { useRegisterSW } from 'virtual:pwa-register/preact'

const VERIFICATION_TOUTES_LES = 60 * 60 * 1000

/**
 * Propose la nouvelle version quand un push sur main a été déployé.
 * L'app installée sur iPhone reprend souvent depuis l'arrière-plan sans
 * recharger la page : on vérifie donc aussi à chaque retour au premier plan.
 */
export function BandeauMiseAJour() {
  const {
    needRefresh: [miseAJourDisponible, setMiseAJourDisponible],
    offlineReady: [pretHorsLigne, setPretHorsLigne],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, enregistrement) {
      if (!enregistrement) return
      const verifier = () => {
        if (navigator.onLine) void enregistrement.update().catch(() => {})
      }
      setInterval(verifier, VERIFICATION_TOUTES_LES)
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') verifier()
      })
    },
  })

  useEffect(() => {
    if (!pretHorsLigne) return
    const minuteur = setTimeout(() => setPretHorsLigne(false), 4000)
    return () => clearTimeout(minuteur)
  }, [pretHorsLigne])

  if (miseAJourDisponible) {
    return (
      <div class="bandeau" role="status">
        <span>Une nouvelle version est disponible.</span>
        <div class="actions">
          <button type="button" class="secondaire" onClick={() => setMiseAJourDisponible(false)}>
            Plus tard
          </button>
          <button type="button" onClick={() => void updateServiceWorker(true)}>
            Mettre à jour
          </button>
        </div>
      </div>
    )
  }
  if (pretHorsLigne) {
    return (
      <div class="bandeau" role="status">
        <span>L’app est prête à fonctionner hors-ligne.</span>
      </div>
    )
  }
  return null
}
