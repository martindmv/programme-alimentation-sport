import { useCallback, useEffect, useState } from 'preact/hooks'
import type { ComponentChildren } from 'preact'
import { BandeauMiseAJour } from './composants/bandeau-mise-a-jour'
import { Bouton } from './composants/bouton'
import { Chargement, Erreur } from './composants/etats'
import { ImportSauvegarde } from './composants/import-sauvegarde'
import { Navigation } from './composants/navigation'
import { Aujourdhui } from './ecrans/aujourdhui'
import { Courses } from './ecrans/courses'
import { Menu } from './ecrans/menu'
import { Questionnaire } from './ecrans/questionnaire'
import { Reglages } from './ecrans/reglages'
import { Seance } from './ecrans/seance'
import { Suivi } from './ecrans/suivi'
import { AujourdhuiExemple, Vitrine } from './ecrans/vitrine'
import { versDate, versJour, type JourIso } from './dates'
import { useRepriseUnAutreJour } from './ecrans/reprise'
import { formaterJour } from './format'
import { reponsesInitiales, type Profil } from './profil/profil'
import { baseApp } from './stockage/base-app'
import { enregistrerProfil, lireProfil } from './stockage/profil'

const ECRANS = {
  aujourdhui: { titre: 'Aujourd’hui', chemin: '#/' },
  seance: { titre: 'Séance', chemin: '#/seance' },
  menu: { titre: 'Menu', chemin: '#/menu' },
  courses: { titre: 'Courses', chemin: '#/courses' },
  suivi: { titre: 'Suivi', chemin: '#/suivi' },
  reglages: { titre: 'Réglages', chemin: '#/reglages' },
} as const

/** En développement seulement : la vitrine du design et Aujourd'hui sur une journée d'exemple. */
const ECRANS_DEV = {
  vitrine: { titre: 'Vitrine du design', chemin: '#/vitrine' },
  exemple: { titre: 'Aujourd’hui', chemin: '#/exemple' },
} as const

type Ecran = keyof typeof ECRANS | keyof typeof ECRANS_DEV

// Rattachés à la seule condition DEV : le build de production les retire entièrement.
const RENDUS_DEV = import.meta.env.DEV
  ? {
      vitrine: () => <Vitrine />,
      exemple: (profil: Profil) => <AujourdhuiExemple profil={profil} />,
    }
  : undefined

const CLES = Object.keys(ECRANS) as (keyof typeof ECRANS)[]

/** Les onglets ; les Réglages, plus rarement ouverts, sont dans l'en-tête. */
const LIENS = CLES.filter((cle) => cle !== 'reglages').map((cle) => ({ cle, ...ECRANS[cle] }))

// Navigation par ancre (#/…) : aucune configuration serveur, et GitHub Pages
// sert toujours index.html.
function ecranCourant(): Ecran {
  if (RENDUS_DEV) {
    if (location.hash === ECRANS_DEV.vitrine.chemin) return 'vitrine'
    if (location.hash === ECRANS_DEV.exemple.chemin) return 'exemple'
  }
  return CLES.find((cle) => ECRANS[cle].chemin === location.hash) ?? 'aujourdhui'
}

export function App() {
  const [ecran, setEcran] = useState<Ecran>(ecranCourant)
  const enLigne = useEnLigne()
  const jour = useJour()
  const { profil, setProfil, recharger, erreur } = useProfil()

  useEffect(() => {
    const suivre = () => setEcran(ecranCourant())
    addEventListener('hashchange', suivre)
    return () => removeEventListener('hashchange', suivre)
  }, [])

  if (erreur) {
    return (
      <Coque titre="Programme" enLigne={enLigne}>
        <Erreur
          titre="Les données de l’appareil n’ont pas pu être lues"
          action={<Bouton onClick={() => void recharger()}>Réessayer</Bouton>}
        >
          Réessayez. Si le problème continue, fermez complètement l’app puis rouvrez-la.
        </Erreur>
      </Coque>
    )
  }

  if (profil === undefined) {
    return (
      <Coque titre="Programme" enLigne={enLigne}>
        <Chargement />
      </Coque>
    )
  }

  // Le Questionnaire initial ne s'affiche que tant qu'il n'y a pas de Profil sur l'appareil.
  if (profil === null) {
    const terminer = async (nouveau: Profil) => {
      await enregistrerProfil(await baseApp(), nouveau)
      location.hash = ECRANS.aujourdhui.chemin
      setProfil(nouveau)
    }
    return (
      <Coque titre="Questionnaire initial" enLigne={enLigne}>
        <Questionnaire initial={reponsesInitiales()} accueil libelleFin="Terminer" onTermine={terminer}>
          <div class="restauration">
            <p class="discret">Vous avez une sauvegarde d’un autre appareil ? Restaurez-la plutôt que de répondre.</p>
            <ImportSauvegarde libelle="Restaurer une sauvegarde" onRestaure={() => void recharger()} />
          </div>
        </Questionnaire>
      </Coque>
    )
  }

  const { titre } = ecran in ECRANS_DEV ? ECRANS_DEV[ecran as keyof typeof ECRANS_DEV] : ECRANS[ecran as keyof typeof ECRANS]
  const duJour = ecran === 'aujourdhui' || ecran === 'exemple'

  return (
    <Coque
      titre={titre}
      sousTitre={duJour ? formaterJour(versDate(jour)) : undefined}
      enLigne={enLigne}
      reglages={ecran === 'reglages' ? 'ouverts' : 'fermes'}
      navigation={<Navigation liens={LIENS} courant={ecran === 'exemple' ? 'aujourdhui' : ecran} />}
    >
      {ecran === 'reglages' ? (
        <Reglages profil={profil} onProfilEnregistre={setProfil} onDonneesRestaurees={recharger} />
      ) : ecran === 'seance' ? (
        <Seance profil={profil} />
      ) : ecran === 'menu' ? (
        <Menu profil={profil} />
      ) : ecran === 'courses' ? (
        <Courses profil={profil} />
      ) : ecran === 'suivi' ? (
        <Suivi profil={profil} onProfil={setProfil} />
      ) : RENDUS_DEV && ecran === 'vitrine' ? (
        RENDUS_DEV.vitrine()
      ) : RENDUS_DEV && ecran === 'exemple' ? (
        RENDUS_DEV.exemple(profil)
      ) : (
        <Aujourdhui profil={profil} onProfil={setProfil} />
      )}
    </Coque>
  )
}

function Coque({
  titre,
  sousTitre,
  enLigne,
  reglages,
  navigation,
  children,
}: {
  titre: string
  sousTitre?: string
  enLigne: boolean
  /** Le lien vers les Réglages ; absent tant qu'il n'y a pas de Profil. */
  reglages?: 'ouverts' | 'fermes'
  navigation?: ComponentChildren
  children: ComponentChildren
}) {
  return (
    <div class={navigation ? 'app avec-navigation' : 'app'}>
      <header class="entete">
        <div>
          <h1>{titre}</h1>
          {sousTitre && <p class="sous-titre">{sousTitre}</p>}
        </div>
        <div class="cote">
          {!enLigne && <span class="pastille-etat">Hors-ligne</span>}
          {reglages && (
            <a
              class="lien-reglages"
              href={ECRANS.reglages.chemin}
              aria-current={reglages === 'ouverts' ? 'page' : undefined}
            >
              {ECRANS.reglages.titre}
            </a>
          )}
        </div>
      </header>
      <BandeauMiseAJour />
      <main class="contenu">{children}</main>
      {navigation}
    </div>
  )
}

/** Le Profil de l'appareil : undefined pendant la lecture, null s'il n'y en a pas encore. */
function useProfil() {
  const [profil, setProfil] = useState<Profil | null | undefined>(undefined)
  const [erreur, setErreur] = useState(false)

  const recharger = useCallback(async () => {
    setErreur(false)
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

/** Le jour affiché dans l'en-tête, à jour quand l'app reprend le lendemain. */
function useJour(): JourIso {
  const [jour, setJour] = useState(() => versJour(new Date()))
  const relire = useCallback(async () => setJour(versJour(new Date())), [])
  useRepriseUnAutreJour(jour, relire)
  return jour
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
