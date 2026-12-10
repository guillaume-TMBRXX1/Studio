// Visage minimal : deux petits yeux noirs brillants et une bouche minuscule.

export type Bouche = 'sourire' | 'o' | 'ouvert' | 'trait'

type V3 = [number, number, number]

interface Props {
  /** Positions des deux yeux (centre posé sur la surface). */
  yeux: [V3, V3]
  /** Position de la bouche. */
  bouche: V3
  type?: Bouche
  /** Rayon des yeux. */
  r?: number
  /** Inclinaison du visage (pour suivre la courbure du corps). */
  rotation?: V3
}

const NOIR = '#141210'

export function Visage({ yeux, bouche, type = 'sourire', r = 0.052, rotation = [0, 0, 0] }: Props) {
  return (
    <group rotation={rotation}>
      {yeux.map((p, i) => (
        <group key={i} position={p}>
          {/* Œil légèrement aplati pour bien coller à la surface */}
          <mesh scale={[1, 1.12, 0.6]}>
            <sphereGeometry args={[r, 24, 16]} />
            <meshPhysicalMaterial color={NOIR} roughness={0.12} clearcoat={1} clearcoatRoughness={0.05} />
          </mesh>
          {/* Petit reflet blanc pour l'effet « brillant » */}
          <mesh position={[r * 0.32, r * 0.38, r * 0.5]}>
            <sphereGeometry args={[r * 0.28, 12, 8]} />
            <meshBasicMaterial color="#ffffff" />
          </mesh>
        </group>
      ))}

      <group position={bouche}>
        {type === 'sourire' && (
          <mesh rotation={[0, 0, Math.PI]}>
            <torusGeometry args={[r * 0.75, r * 0.2, 8, 24, Math.PI]} />
            <meshStandardMaterial color={NOIR} roughness={0.4} />
          </mesh>
        )}
        {type === 'o' && (
          <mesh scale={[0.8, 1, 0.45]}>
            <sphereGeometry args={[r * 0.85, 20, 14]} />
            <meshStandardMaterial color="#2a1512" roughness={0.5} />
          </mesh>
        )}
        {type === 'ouvert' && (
          <mesh scale={[1.25, 0.75, 0.45]}>
            <sphereGeometry args={[r * 0.85, 20, 14, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2]} />
            <meshStandardMaterial color="#2a1512" roughness={0.5} side={2} />
          </mesh>
        )}
        {type === 'trait' && (
          <mesh rotation={[0, 0, Math.PI / 2]}>
            <capsuleGeometry args={[r * 0.18, r * 0.9, 4, 8]} />
            <meshStandardMaterial color={NOIR} roughness={0.4} />
          </mesh>
        )}
      </group>
    </group>
  )
}
