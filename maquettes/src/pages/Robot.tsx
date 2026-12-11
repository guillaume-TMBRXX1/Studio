// Fiches sombres des robots musiciens (nouvelle direction artistique) + planche du groupe.
import { Html } from '@react-three/drei'
import { useParams } from 'react-router-dom'
import { SceneStudio } from '../three/Studio'
import { Robot, ROBOTS, type PoseRobot } from '../three/Robots'

const FOND = '#241A17'
const VUES: { nom: string; pose: PoseRobot; ry: number }[] = [
  { nom: 'Face', pose: 'repos', ry: 0 },
  { nom: 'Trois-quarts', pose: 'repos', ry: -0.75 },
  { nom: 'Dos', pose: 'repos', ry: Math.PI - 0.35 },
  { nom: 'En jeu', pose: 'joue', ry: 0.3 },
]

export function PageRobot() {
  const { id } = useParams()
  const r = ROBOTS.find((x) => x.id === id) ?? ROBOTS[0]
  const ecart = 1.5
  return (
    <div className="ecran fiche-sombre" style={{ background: FOND }}>
      <SceneStudio couleur={FOND} lumiere={1.05} camera={{ position: [0, 1.5, 12.2], cible: [0, 1.22, 0], fov: 24 }}>
        {VUES.map((v, i) => (
          <group key={v.nom} position={[(i - 1.5) * ecart - 0.3, 0, 0]}>
            <group rotation={[0, v.ry, 0]}>
              <Robot def={r} pose={v.pose} />
            </group>
            <pointLight position={[0, 1.5, -0.9]} color={r.c.neon} intensity={5} distance={3} decay={2} />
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
          <span className="fiche-numero">{r.numero}</span> {r.nom}
        </h1>
        <p className="planche-accroche" style={{ color: r.c.neon }}>{r.role}</p>
      </header>

      <aside className="fiche-notes">
        <dl>
          <dt>Forme</dt>
          <dd>{r.notes.forme}</dd>
          <dt>Tenue</dt>
          <dd>{r.notes.tenue}</dd>
          <dt>Détails</dt>
          <dd>{r.notes.details}</dd>
        </dl>
        <ul className="fiche-palette">
          {[['Néon', r.c.neon], ['Crème', r.c.coque], ['Sombre', r.c.brun], ['Noir', r.c.noir]].map(([nom, hex]) => (
            <li key={nom}>
              <span style={{ background: hex }} />
              {nom} <em>{hex.toUpperCase()}</em>
            </li>
          ))}
        </ul>
      </aside>
      <footer className="planche-pied">
        <span>Essai en code · d'après la planche</span>
        <span>{r.numero} / 05</span>
      </footer>
    </div>
  )
}

/** Le groupe au complet, chacun avec son instrument. */
export function PageRobots() {
  const ecart = 1.9
  return (
    <div className="ecran fiche-sombre" style={{ background: FOND }}>
      <SceneStudio couleur={FOND} lumiere={1.05} camera={{ position: [0, 1.7, 14.5], cible: [0, 1.05, 0], fov: 24 }}>
        {ROBOTS.map((r, i) => (
          <group key={r.id} position={[(i - 2) * ecart, 0, i % 2 ? -0.4 : 0]}>
            <group rotation={[0, (2 - i) * 0.1, 0]}>
              <Robot def={r} pose="joue" />
            </group>
            <pointLight position={[0, 1.5, -0.9]} color={r.c.neon} intensity={5} distance={3} decay={2} />
            <Html position={[0, 0, 0.6]} center>
              <div className="etiquette" style={{ transform: 'translateY(40px)' }}>
                <small>{r.numero}</small>
                <span style={{ color: r.c.neon }}>{r.nom.toUpperCase()}</span>
              </div>
            </Html>
          </group>
        ))}
      </SceneStudio>
      <header className="planche-entete">
        <p className="surtitre">STUDIO</p>
        <h1>Le groupe</h1>
        <p className="planche-accroche">Cinq robots, cinq instruments.</p>
      </header>
      <footer className="planche-pied">
        <span>Essai en code · d'après la planche</span>
        <span>Personnages</span>
      </footer>
    </div>
  )
}
