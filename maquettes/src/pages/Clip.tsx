// Images du clip vertical 9:16 : un plan par route (/clip/1 … /clip/4).
import { useParams } from 'react-router-dom'
import { SceneStudio } from '../three/Studio'
import { Groupe, repere } from '../three/Groupe'
import { STUDIOS } from '../theme'

type V3 = [number, number, number]

type Vue = { position: V3; cible: V3 }

export const PLANS: {
  nom: string
  couleur: string
  camera: { position: V3; cible: V3; fov: number }
  lumiere?: number
  travelling?: { de: Vue; a: Vue }
}[] = [
  {
    nom: 'Plan large du groupe',
    couleur: STUDIOS.peche.hex,
    camera: { position: [0, 3.1, 15.5], cible: [0, 1.15, -0.2], fov: 38 },
  },
  {
    nom: 'Gros plan sur le chanteur',
    couleur: STUDIOS.ocre.hex,
    camera: { position: repere('chant', [-0.85, 1.45, 4.3]), cible: repere('chant', [0, 2.15, 0.3]), fov: 34 },
  },
  {
    nom: 'Plongée sur la batterie',
    couleur: STUDIOS.sauge.hex,
    camera: { position: repere('batterie', [0.5, 7.6, 3.0]), cible: repere('batterie', [0, 0.3, -0.35]), fov: 46 },
  },
  {
    nom: 'Travelling latéral sur le clavier',
    couleur: STUDIOS.lilas.hex,
    camera: { position: repere('piano', [-1.0, 1.55, 3.2]), cible: repere('piano', [0.1, 1.0, 0.35]), fov: 38 },
    // Glissement latéral le long du clavier, de gauche à droite.
    travelling: {
      de: { position: repere('piano', [-2.7, 1.5, 2.9]), cible: repere('piano', [-0.45, 1.0, 0.35]) },
      a: { position: repere('piano', [0.9, 1.6, 3.3]), cible: repere('piano', [0.6, 1.0, 0.35]) },
    },
  },
]

/** Image du clip seule (utilisée aussi dans l'aperçu de partage). */
export function ImageClip({ plan, signature = true }: { plan: number; signature?: boolean }) {
  const p = PLANS[plan] ?? PLANS[0]
  return (
    <div className="image-clip" style={{ background: p.couleur }}>
      <SceneStudio couleur={p.couleur} camera={p.camera} lumiere={p.lumiere} travelling={p.travelling}>
        <Groupe studio={p.couleur} />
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
