// Visage : deux petits yeux noirs brillants, une bouche minuscule, des joues rosées.
// Chaque élément est posé exactement sur la surface du corps (lancer de rayon).
import { useMemo } from 'react'
import * as THREE from 'three'
import { surSurface, type PointSurface } from './argile'

export type Bouche = 'sourire' | 'o' | 'ouvert' | 'trait' | 'moue'

type V3 = [number, number, number]

interface Props {
  geo: THREE.BufferGeometry
  xf?: { position?: V3; scale?: V3; rotation?: V3 }
  /** Hauteur des yeux. */
  y: number
  /** Demi-écart entre les yeux. */
  ecart: number
  /** Décalage horizontal du visage. */
  cx?: number
  r?: number
  bouche?: Bouche
  /** Distance yeux → bouche. */
  dyBouche?: number
  /** Couleur des joues (false = pas de joues). */
  joues?: string | false
  /** Petits sourcils : inclinaison en radians (undefined = pas de sourcils). */
  sourcils?: number
  /** Couleur des sourcils (ton foncé du corps). */
  couleurSourcils?: string
}

const NOIR = '#16120f'

function Element({ s, dz = 0, children }: { s: PointSurface; dz?: number; children: React.ReactNode }) {
  return (
    <group position={s.p} quaternion={s.q}>
      <group position={[0, 0, dz]}>{children}</group>
    </group>
  )
}

export function Visage({
  geo,
  xf = {},
  y,
  ecart,
  cx = 0,
  r = 0.05,
  bouche = 'sourire',
  dyBouche = 0.12,
  joues = '#f0857a',
  sourcils,
  couleurSourcils = '#3a2a22',
}: Props) {
  const pts = useMemo(
    () => ({
      g: surSurface(geo, cx - ecart, y, xf),
      d: surSurface(geo, cx + ecart, y, xf),
      b: surSurface(geo, cx, y - dyBouche, xf),
      jg: surSurface(geo, cx - ecart * 1.65, y - dyBouche * 0.62, xf, 0.2),
      jd: surSurface(geo, cx + ecart * 1.65, y - dyBouche * 0.62, xf, 0.2),
      sg: surSurface(geo, cx - ecart, y + r * 2.1, xf),
      sd: surSurface(geo, cx + ecart, y + r * 2.1, xf),
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [geo, y, ecart, cx, r, dyBouche, JSON.stringify(xf)],
  )

  const oeil = (
    <>
      <mesh scale={[0.9, 1.12, 0.62]}>
        <sphereGeometry args={[r, 32, 20]} />
        <meshPhysicalMaterial color={NOIR} roughness={0.1} clearcoat={1} clearcoatRoughness={0.04} />
      </mesh>
      <mesh position={[r * 0.3, r * 0.42, r * 0.5]}>
        <sphereGeometry args={[r * 0.27, 12, 8]} />
        <meshBasicMaterial color="#ffffff" />
      </mesh>
      <mesh position={[-r * 0.28, -r * 0.4, r * 0.52]}>
        <sphereGeometry args={[r * 0.11, 8, 6]} />
        <meshBasicMaterial color="#ffffff" />
      </mesh>
    </>
  )

  return (
    <group>
      <Element s={pts.g} dz={-r * 0.12}>{oeil}</Element>
      <Element s={pts.d} dz={-r * 0.12}>{oeil}</Element>

      {sourcils !== undefined && (
        <>
          <Element s={pts.sg}>
            <mesh rotation={[0, 0, Math.PI / 2 + sourcils]}>
              <capsuleGeometry args={[r * 0.17, r * 0.9, 4, 8]} />
              <meshStandardMaterial color={couleurSourcils} roughness={0.8} />
            </mesh>
          </Element>
          <Element s={pts.sd}>
            <mesh rotation={[0, 0, Math.PI / 2 - sourcils]}>
              <capsuleGeometry args={[r * 0.17, r * 0.9, 4, 8]} />
              <meshStandardMaterial color={couleurSourcils} roughness={0.8} />
            </mesh>
          </Element>
        </>
      )}

      {joues && (
        <>
          {[pts.jg, pts.jd].map((s, i) => (
            <Element key={i} s={s} dz={-r * 0.05}>
              <mesh scale={[1.45, 0.85, 0.28]}>
                <sphereGeometry args={[r, 24, 12]} />
                <meshStandardMaterial color={joues} roughness={1} transparent opacity={0.6} depthWrite={false} />
              </mesh>
            </Element>
          ))}
        </>
      )}

      <Element s={pts.b}>
        {bouche === 'sourire' && (
          <mesh rotation={[0, 0, Math.PI]}>
            <torusGeometry args={[r * 0.7, r * 0.17, 8, 24, Math.PI]} />
            <meshStandardMaterial color={NOIR} roughness={0.4} />
          </mesh>
        )}
        {bouche === 'moue' && (
          <mesh>
            <torusGeometry args={[r * 0.45, r * 0.15, 8, 20, Math.PI]} />
            <meshStandardMaterial color={NOIR} roughness={0.4} />
          </mesh>
        )}
        {bouche === 'o' && (
          <mesh scale={[0.8, 1.05, 0.4]}>
            <sphereGeometry args={[r * 0.8, 20, 14]} />
            <meshStandardMaterial color="#3a1714" roughness={0.5} />
          </mesh>
        )}
        {bouche === 'ouvert' && (
          <group>
            <mesh scale={[1.3, 0.8, 0.4]}>
              <sphereGeometry args={[r * 0.8, 24, 14, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2]} />
              <meshStandardMaterial color="#3a1714" roughness={0.5} side={THREE.DoubleSide} />
            </mesh>
            {/* Petite langue */}
            <mesh position={[0, -r * 0.42, r * 0.06]} scale={[0.9, 0.45, 0.3]}>
              <sphereGeometry args={[r * 0.45, 16, 10]} />
              <meshStandardMaterial color="#e2766d" roughness={0.6} />
            </mesh>
          </group>
        )}
        {bouche === 'trait' && (
          <mesh rotation={[0, 0, Math.PI / 2]}>
            <capsuleGeometry args={[r * 0.16, r * 0.8, 4, 8]} />
            <meshStandardMaterial color={NOIR} roughness={0.4} />
          </mesh>
        )}
      </Element>
    </group>
  )
}
