// Le groupe en place, en demi-cercle face à la caméra, avec les instruments.
import { Batteur, Bassiste, Guitariste, Pianiste, Chanteur, type Pose } from './Personnages'
import { Batterie, Basse, Guitare, Clavier, Micro } from './Instruments'
import { nuance } from '../theme'

export type Membre = 'batterie' | 'basse' | 'guitare' | 'piano' | 'chant'

type V3 = [number, number, number]

/** Emplacements du demi-cercle (position + orientation vers le centre). */
export const PLACES: Record<Membre, { p: V3; ry: number }> = {
  batterie: { p: [0, 0, -1.9], ry: 0 },
  basse: { p: [-1.8, 0, -0.8], ry: 0.4 },
  guitare: { p: [1.8, 0, -0.6], ry: -0.45 },
  piano: { p: [-2.0, 0, 1.15], ry: 0.65 },
  chant: { p: [0.8, 0, 1.3], ry: -0.22 },
}

/** Position du micro suspendu, relative à l'emplacement du chanteur. */
export const MICRO_LOCAL: V3 = [0, 2.66, 0.52]

/** Convertit un point exprimé dans le repère d'un musicien en coordonnées du monde (pour cadrer la caméra). */
export function repere(m: Membre, local: V3): V3 {
  const { p, ry } = PLACES[m]
  const c = Math.cos(ry), s = Math.sin(ry)
  return [p[0] + local[0] * c + local[2] * s, p[1] + local[1], p[2] - local[0] * s + local[2] * c]
}

/** Anneau discret au sol pour indiquer le musicien sélectionné. */
function Anneau({ r }: { r: number }) {
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.006, 0]}>
      <ringGeometry args={[r, r + 0.045, 96]} />
      <meshBasicMaterial color="#ffffff" transparent opacity={0.85} />
    </mesh>
  )
}

interface Props {
  studio: string
  membres?: Membre[]
  pose?: Pose
  selection?: Membre
  /** Affiche le micro même sans chanteur. */
  microSeul?: boolean
}

export function Groupe({
  studio,
  membres = ['batterie', 'basse', 'guitare', 'piano', 'chant'],
  pose = 'joue',
  selection,
  microSeul = false,
}: Props) {
  const a = (m: Membre) => membres.includes(m)
  const place = (m: Membre) => ({ position: PLACES[m].p, rotation: [0, PLACES[m].ry, 0] as V3 })
  return (
    <group>
      {a('batterie') && (
        <group {...place('batterie')}>
          {/* Le batteur est assis sur un petit tabouret derrière ses fûts */}
          <group position={[0, 0, -1.05]}>
            <mesh position={[0, 0.2, 0]} castShadow>
              <cylinderGeometry args={[0.2, 0.24, 0.4, 32]} />
              <meshStandardMaterial color={nuance(studio, 0, 0, -0.22)} roughness={0.6} />
            </mesh>
            <group position={[0, 0.3, 0]}>
              {/* Batteur un peu réduit pour rester à l'échelle de sa batterie */}
              <group scale={0.86}>
                <Batteur pose={pose} baguettes />
              </group>
            </group>
          </group>
          <group scale={1.12}>
            <Batterie studio={studio} />
          </group>
          {selection === 'batterie' && <Anneau r={1.25} />}
        </group>
      )}
      {a('basse') && (
        <group {...place('basse')}>
          <Bassiste pose={pose} />
          <group position={[0.02, 0.92, 0.5]} rotation={[0.08, 0, -1.0]}>
            <Basse studio={studio} />
          </group>
          {selection === 'basse' && <Anneau r={0.75} />}
        </group>
      )}
      {a('guitare') && (
        <group {...place('guitare')}>
          <Guitariste pose={pose} />
          <group position={[0.02, 0.55, 0.56]} rotation={[0.05, 0, -1.0]}>
            <Guitare studio={studio} />
          </group>
          {selection === 'guitare' && <Anneau r={0.8} />}
        </group>
      )}
      {a('piano') && (
        <group {...place('piano')}>
          <Pianiste pose={pose} />
          <group position={[0, 0, 0.62]} rotation={[0, Math.PI, 0]}>
            <Clavier studio={studio} />
          </group>
          {selection === 'piano' && <Anneau r={1.0} />}
        </group>
      )}
      {(a('chant') || microSeul) && (
        <group {...place('chant')}>
          {a('chant') && <Chanteur pose={pose} />}
          <group position={MICRO_LOCAL}>
            <Micro studio={studio} />
          </group>
          {selection === 'chant' && <Anneau r={0.6} />}
        </group>
      )}
    </group>
  )
}
