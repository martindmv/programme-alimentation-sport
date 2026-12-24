import { useEffect } from 'preact/hooks'
import { versJour, type JourIso } from '../dates'

/**
 * L'app installée reprend depuis l'arrière-plan sans se recharger : si le jour
 * a changé depuis l'affichage, on recharge, car la semaine a pu changer aussi.
 */
export function useRepriseUnAutreJour(jourAffiche: JourIso | undefined, recharger: () => Promise<void>): void {
  useEffect(() => {
    const reprendre = () => {
      if (document.visibilityState === 'visible' && jourAffiche && versJour(new Date()) !== jourAffiche) void recharger()
    }
    document.addEventListener('visibilitychange', reprendre)
    return () => document.removeEventListener('visibilitychange', reprendre)
  }, [jourAffiche, recharger])
}
