// Images du clip vertical 9:16 : un plan par route (/clip/1 … /clip/4), chacun dans une couleur de néon.
import { useParams } from 'react-router-dom'
import { SceneStudio } from '../three/Studio'
import { GroupeRobots, DecorNeon, repere } from '../three/Scene'
import { NEONS, NUIT } from '../theme'

type V3 = [number, number, number]
type Vue = { position: V3; cible: V3 }

export const PLANS: {
  nom: string
  neon: string
  camera: { position: V3; cible: V3; fov: number }
  travelling?: { de: Vue; a: Vue }
}[] = [
  {
    nom: 'Plan large du groupe',
    neon: NEONS.ambre.hex,
    camera: { position: [0, 5.0, 14.6], cible: [0, 1.7, -0.4], fov: 40 },
  },
  {
    nom: 'Gros plan sur la chanteuse',
    neon: NEONS.rose.hex,
    camera: { position: repere('mellow', [1.25, 1.4, 2.8]), cible: repere('mellow', [0.12, 1.45, 0.2]), fov: 36 },
  },
  {
    nom: 'Plongée sur la batterie',
    neon: NEONS.bleu.hex,
    camera: { position: repere('pogo', [0.4, 5.6, 3.6]), cible: repere('pogo', [0, 0.5, 0.25]), fov: 44 },
  },
  {
    nom: 'Travelling latéral sur le clavier',
    neon: NEONS.corail.hex,
    camera: { position: repere('pixel', [-0.6, 1.3, 2.4]), cible: repere('pixel', [0.05, 0.95, 0.35]), fov: 38 },
    travelling: {
      de: { position: repere('pixel', [-2.0, 1.25, 2.2]), cible: repere('pixel', [-0.3, 0.95, 0.35]) },
      a: { position: repere('pixel', [1.1, 1.35, 2.5]), cible: repere('pixel', [0.35, 0.95, 0.35]) },
    },
  },
]

/** Image du clip seule (utilisée aussi dans l'aperçu de partage). */
export function ImageClip({ plan, signature = true }: { plan: number; signature?: boolean }) {
  const p = PLANS[plan] ?? PLANS[0]
  return (
    <div className="image-clip" style={{ background: NUIT }}>
      <SceneStudio couleur={NUIT} refletForce={0.6} camera={p.camera} travelling={p.travelling}>
        <DecorNeon neon={p.neon} />
        <GroupeRobots neon={p.neon} />
      </SceneStudio>
      {signature && <span className="signature">STUDIO</span>}
    </div>
  )
}

export function PageClip() {
  const { plan } = useParams()
  const i = Math.max(0, Math.min(PLANS.length - 1, Number(plan ?? 1) - 1))
  return (
    <div className="ecran">
      <ImageClip plan={i} />
    </div>
  )
}
