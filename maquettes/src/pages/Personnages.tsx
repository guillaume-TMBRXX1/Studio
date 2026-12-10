// Planche de présentation des 5 personnages, sur fond blanc cassé.
import { Html } from '@react-three/drei'
import { SceneStudio } from '../three/Studio'
import { Batteur, Bassiste, Guitariste, Pianiste, Chanteur } from '../three/Personnages'
import { STUDIOS } from '../theme'

const FOND = STUDIOS.blanc.hex
const ECART = 2.2

const MEMBRES = [
  { nom: 'Batterie', C: Batteur },
  { nom: 'Basse', C: Bassiste },
  { nom: 'Guitare', C: Guitariste },
  { nom: 'Piano', C: Pianiste },
  { nom: 'Chant', C: Chanteur },
]

export function PagePersonnages() {
  return (
    <div className="ecran" style={{ background: FOND }}>
      <SceneStudio
        couleur={FOND}
        lumiere={0.92}
        camera={{ position: [0, 2.2, 17.6], cible: [0, 0.95, 0], fov: 21 }}
      >
        {MEMBRES.map(({ nom, C }, i) => (
          <group key={nom} position={[(i - 2) * ECART, 0, 0]}>
            <C />
            <Html position={[0, 0, 0.3]} center>
              <div className="etiquette" style={{ transform: 'translateY(52px)' }}>
                <span className="numero">0{i + 1}</span>
                <span>{nom.toUpperCase()}</span>
              </div>
            </Html>
          </group>
        ))}
      </SceneStudio>

      <header className="planche-entete">
        <p className="surtitre">STUDIO</p>
        <h1>Le groupe</h1>
        <p className="planche-accroche">Cinq formes, cinq instruments.</p>
      </header>
      <footer className="planche-pied">
        <span>Pâte à modeler mate · ombres douces</span>
        <span>01 / Personnages</span>
      </footer>
    </div>
  )
}
