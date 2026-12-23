import { render } from 'preact'
import { App } from './app'
import './polices.css'
import './styles.css'

// Demande au navigateur de ne pas effacer les données de l'app pour faire de la place.
void navigator.storage?.persist?.().catch(() => false)

render(<App />, document.getElementById('app')!)
