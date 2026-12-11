// Fiche sombre d'un personnage robot (nouvelle direction artistique).
import { Html } from '@react-three/drei'
import { SceneStudio } from '../three/Studio'
import { Nebule, NEBULE, type PoseRobot } from '../three/Nebule'

const FOND = '#241A17'
const VUES: { nom: string; pose: PoseRobot; ry: number }[] = [
  { nom: 'Face', pose: 'repos', ry: 0 },
  { nom: 'Trois-quarts', pose: 'repos', ry: -0.75 },
  { nom: 'Dos', pose: 'repos', ry: Math.PI - 0.35 },
  { nom: 'En jeu', pose: 'joue', ry: 0.3 },
]

export function PageRobot() {
  const ecart = 1.5
  return (
    <div className="ecran fiche-sombre" style={{ background: FOND }}>
      <SceneStudio couleur={FOND} lumiere={1.05} camera={{ position: [0, 1.5, 12.2], cible: [0, 0.98, 0], fov: 24 }}>
        {VUES.map((v, i) => (
          <group key={v.nom} position={[(i - 1.5) * ecart - 0.3, 0, 0]}>
            <group rotation={[0, v.ry, 0]}>
              <Nebule pose={v.pose} />
            </group>
            {/* Contre-jour néon */}
            <pointLight position={[0, 1.5, -0.9]} color={NEBULE.neon} intensity={5} distance={3} decay={2} />
            <Html position={[0, 0, 0.3]} center>
              <div className="etiquette" style={{ transform: 'translateY(40px)' }}>
                <span>{v.nom.toUpperCase()}</span>
              </div>
            </Html>
          </group>
        ))}
      </SceneStudio>

      <header className="planche-entete">
        <p className="surtitre">STUDIO · PERSONNAGES</p>
        <h1>
          <span className="fiche-numero">01</span> Nébule
        </h1>
        <p className="planche-accroche" style={{ color: NEBULE.neon }}>Guitare</p>
      </header>

      <aside className="fiche-notes">
        <dl>
          <dt>Forme</dt>
          <dd>Petit robot, grosse tête-écran aux yeux lumineux</dd>
          <dt>Tenue</dt>
          <dd>Veste à capuche et sangles, cargo, grosses baskets</dd>
          <dt>Détails</dt>
          <dd>Casque audio à anneaux néon, antenne lumineuse</dd>
        </dl>
        <ul className="fiche-palette">
          {[['Néon', NEBULE.neon], ['Crème', NEBULE.creme], ['Brun', NEBULE.brun], ['Noir', NEBULE.noir]].map(([nom, hex]) => (
            <li key={nom}>
              <span style={{ background: hex }} />
              {nom} <em>{hex.toUpperCase()}</em>
            </li>
          ))}
        </ul>
      </aside>
      <footer className="planche-pied">
        <span>Essai en code · d'après la planche</span>
        <span>01 / 05</span>
      </footer>
    </div>
  )
}
