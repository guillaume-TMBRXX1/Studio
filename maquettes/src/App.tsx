import { Link, Route, Routes } from 'react-router-dom'
import { PagePersonnages } from './pages/Personnages'
import { PageAccueil } from './pages/Accueil'
import { PageStudioVide } from './pages/StudioVide'
import { PageStudioComplet } from './pages/StudioComplet'
import { PageClip } from './pages/Clip'
import { PagePartage } from './pages/Partage'
import { PageFiche } from './pages/Fiche'
import { PageModele } from './pages/Modele'
import { PageRobot, PageRobots } from './pages/Robot'

/** Sommaire des maquettes. */
function Sommaire() {
  const liens = [
    ['/personnages', 'Planche des personnages'],
    ['/personnage/batteur', 'Fiche — batteur'],
    ['/personnage/bassiste', 'Fiche — bassiste'],
    ['/personnage/guitariste', 'Fiche — guitariste'],
    ['/personnage/pianiste', 'Fiche — pianiste'],
    ['/personnage/chanteur', 'Fiche — chanteur'],
    ['/accueil', 'Accueil (mobile)'],
    ['/studio-vide', 'Studio vide (mobile)'],
    ['/studio-complet', 'Studio complet (mobile)'],
    ['/clip/1', 'Clip — plan large'],
    ['/clip/2', 'Clip — gros plan chanteur'],
    ['/clip/3', 'Clip — plongée batterie'],
    ['/clip/4', 'Clip — travelling clavier'],
    ['/partage', 'Partage (mobile)'],
  ]
  return (
    <main className="sommaire">
      <p className="surtitre">STUDIO</p>
      <h1>Maquettes</h1>
      <ul>
        {liens.map(([to, nom]) => (
          <li key={to}>
            <Link to={to}>{nom}</Link>
          </li>
        ))}
      </ul>
    </main>
  )
}

export function App() {
  return (
    <Routes>
      <Route path="/" element={<Sommaire />} />
      <Route path="/personnages" element={<PagePersonnages />} />
      <Route path="/accueil" element={<PageAccueil />} />
      <Route path="/studio-vide" element={<PageStudioVide />} />
      <Route path="/studio-complet" element={<PageStudioComplet />} />
      <Route path="/clip" element={<PageClip />} />
      <Route path="/clip/:plan" element={<PageClip />} />
      <Route path="/partage" element={<PagePartage />} />
      <Route path="/personnage/:id" element={<PageFiche />} />
      <Route path="/modele/:id" element={<PageModele />} />
      <Route path="/robot/:id" element={<PageRobot />} />
      <Route path="/robots" element={<PageRobots />} />
    </Routes>
  )
}
