// Fiche individuelle d'un personnage : trois vues (face, trois-quarts, en jeu) + palette.
import { useParams } from 'react-router-dom'
import { Html } from '@react-three/drei'
import type { ComponentType } from 'react'
import { SceneStudio } from '../three/Studio'
import { Batteur, Bassiste, Guitariste, Pianiste, Chanteur, ACCESSOIRES, type Pose } from '../three/Personnages'
import { PERSOS, STUDIOS } from '../theme'

type Perso = ComponentType<{ pose?: Pose }>

export const FICHES: {
  id: string
  numero: string
  nom: string
  instrument: string
  forme: string
  accessoire: string
  C: Perso
  hauteur: number
  ecart: number
  couleurs: [string, string][]
}[] = [
  {
    id: 'batteur', numero: '01', nom: 'Le batteur', instrument: 'Batterie',
    forme: 'Galet large et trapu, dessous aplati', accessoire: 'Bandeau rayé noué sur le côté',
    C: Batteur, hauteur: 1.4, ecart: 2.35,
    couleurs: [['Terracotta', PERSOS.batteur], ['Bandeau', ACCESSOIRES.bandeau], ['Rayure', ACCESSOIRES.bandeauRayure]],
  },
  {
    id: 'bassiste', numero: '02', nom: 'La bassiste', instrument: 'Basse',
    forme: 'Grande goutte allongée', accessoire: 'Bonnet côtelé à pompon',
    C: Bassiste, hauteur: 2.35, ecart: 1.9,
    couleurs: [['Vert sauge', PERSOS.bassiste], ['Bonnet', ACCESSOIRES.bonnet], ['Pompon', '#F3E4C4']],
  },
  {
    id: 'guitariste', numero: '03', nom: 'Le guitariste', instrument: 'Guitare',
    forme: 'Cube moelleux, un peu évasé en haut', accessoire: 'Bob en toile avec ruban',
    C: Guitariste, hauteur: 1.5, ecart: 2.0,
    couleurs: [['Blanc cassé', PERSOS.guitariste], ['Bob', ACCESSOIRES.bob], ['Ruban', ACCESSOIRES.bobRuban]],
  },
  {
    id: 'pianiste', numero: '04', nom: 'La pianiste', instrument: 'Piano',
    forme: 'Arche aux jambes affinées, chaussons ronds', accessoire: 'Lunettes rondes et nœud papillon',
    C: Pianiste, hauteur: 1.75, ecart: 2.1,
    couleurs: [['Abricot', PERSOS.pianiste], ['Lunettes', ACCESSOIRES.lunettes], ['Nœud', ACCESSOIRES.noeud]],
  },
  {
    id: 'chanteur', numero: '05', nom: 'Le chanteur', instrument: 'Chant',
    forme: 'Silhouette fine et haute, tête ronde', accessoire: 'Écharpe rayée et petite mèche',
    C: Chanteur, hauteur: 2.45, ecart: 1.6,
    couleurs: [['Bleu ciel', PERSOS.chanteur], ['Écharpe', ACCESSOIRES.echarpe[0]], ['Écharpe', ACCESSOIRES.echarpe[2]]],
  },
]

const FOND = STUDIOS.blanc.hex
const VUES: { nom: string; pose: Pose; ry: number }[] = [
  { nom: 'Face', pose: 'repos', ry: 0 },
  { nom: 'Trois-quarts', pose: 'repos', ry: -0.75 },
  { nom: 'En jeu', pose: 'joue', ry: 0.35 },
]

export function PageFiche() {
  const { id } = useParams()
  const f = FICHES.find((x) => x.id === id) ?? FICHES[0]
  const { C } = f
  // Cadrage : on recule assez pour que les trois vues tiennent en largeur et en hauteur.
  const d = Math.max((3 * f.ecart) / 0.64, (f.hauteur * 2.0) / 0.425)
  return (
    <div className="ecran" style={{ background: FOND }}>
      <SceneStudio
        couleur={FOND}
        lumiere={0.95}
        camera={{ position: [0, f.hauteur * 0.62 + 0.6, d], cible: [0, f.hauteur * 0.5, 0], fov: 24 }}
      >
        {VUES.map((v, i) => (
          <group key={v.nom} position={[(i - 1) * f.ecart, 0, 0]}>
            <group rotation={[0, v.ry, 0]}>
              <C pose={v.pose} />
            </group>
            <Html position={[0, 0, 0.3]} center>
              <div className="etiquette" style={{ transform: 'translateY(46px)' }}>
                <span>{v.nom.toUpperCase()}</span>
              </div>
            </Html>
          </group>
        ))}
      </SceneStudio>

      <header className="planche-entete">
        <p className="surtitre">STUDIO · PERSONNAGES</p>
        <h1>
          <span className="fiche-numero">{f.numero}</span> {f.nom}
        </h1>
        <p className="planche-accroche">{f.instrument}</p>
      </header>

      <aside className="fiche-notes">
        <dl>
          <dt>Forme</dt>
          <dd>{f.forme}</dd>
          <dt>Accessoire</dt>
          <dd>{f.accessoire}</dd>
          <dt>Matière</dt>
          <dd>Pâte à modeler mate, grain fin et traces de modelage</dd>
        </dl>
        <ul className="fiche-palette">
          {f.couleurs.map(([nom, hex], i) => (
            <li key={i}>
              <span style={{ background: hex }} />
              {nom} <em>{hex.toUpperCase()}</em>
            </li>
          ))}
        </ul>
      </aside>
      <footer className="planche-pied">
        <span>Fiche à retoucher</span>
        <span>{f.numero} / 05</span>
      </footer>
    </div>
  )
}
