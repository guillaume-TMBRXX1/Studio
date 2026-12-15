import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/inter/300.css'
import '@fontsource/inter/400.css'
import '@fontsource/inter/500.css'
import './ui/styles.css'
import { App } from './ui/App'
import { brancherClics } from './ui/clic'
import { chargerMoteur } from './audio/etat'
import { brancherJournal } from './ui/journal'

if (new URLSearchParams(location.search).has('diag')) brancherJournal()
brancherClics()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

// Une fois la page affichée : préchargement du moteur audio (pour que le premier son parte
// aussitôt), puis accès pour les tests automatisés.
setTimeout(() => {
  chargerMoteur().then(() => import('./ui/accesTests'))
}, 600)
