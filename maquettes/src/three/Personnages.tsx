// Les 5 musiciens, construits uniquement avec des formes géométriques arrondies.
// Origine de chaque personnage : au sol, sous son centre. Il regarde vers +z.
import { useMemo, type ReactNode } from 'react'
import * as THREE from 'three'
import { RoundedBox } from '@react-three/drei'
import { PERSOS } from '../theme'
import { Pate } from './materiaux'
import { Visage, type Bouche } from './Visage'

export type Pose = 'repos' | 'joue'

type V3 = [number, number, number]

/** Petit bras en moignon : pivote depuis l'épaule. angle = écartement (z), avant = bascule vers l'avant (x). */
export function Moignon({
  a,
  angle = 0,
  avant = 0,
  long = 0.2,
  r = 0.085,
  color,
  children,
}: {
  a: V3
  angle?: number
  avant?: number
  long?: number
  r?: number
  color: string
  children?: ReactNode
}) {
  return (
    <group position={a} rotation={[avant, 0, angle]}>
      <mesh position={[0, -long / 2, 0]} castShadow>
        <capsuleGeometry args={[r, long, 8, 16]} />
        <Pate color={color} />
      </mesh>
      {/* Objet tenu au bout du bras (baguette…) */}
      {children && <group position={[0, -long - r * 0.6, 0]}>{children}</group>}
    </group>
  )
}

/** Petit pied arrondi. */
function Pied({ p, color, s = [0.17, 0.08, 0.21] }: { p: V3; color: string; s?: V3 }) {
  return (
    <mesh position={p} scale={s} castShadow>
      <sphereGeometry args={[1, 24, 16]} />
      <Pate color={color} />
    </mesh>
  )
}

/** Enveloppe commune : applique l'écrasement / étirement depuis le sol. */
function Corps({
  echelle = [1, 1, 1],
  rotation = [0, 0, 0],
  children,
}: {
  echelle?: V3
  rotation?: V3
  children: ReactNode
}) {
  return (
    <group scale={echelle} rotation={rotation}>
      {children}
    </group>
  )
}

/** Baguette de batterie. */
function Baguette({ inclinaison = 0.4 }: { inclinaison?: number }) {
  return (
    <mesh rotation={[inclinaison, 0, 0]} position={[0, -0.18, 0.12]} castShadow>
      <cylinderGeometry args={[0.016, 0.022, 0.52, 10]} />
      <meshStandardMaterial color="#EAD9BF" roughness={0.6} />
    </mesh>
  )
}

/* ------------------------------------------------------------------ */
/* Batteur : galet large et trapu, terracotta.                          */
/* ------------------------------------------------------------------ */
export function Batteur({ pose = 'repos', bouche, baguettes = false }: { pose?: Pose; bouche?: Bouche; baguettes?: boolean }) {
  const c = PERSOS.batteur
  const sx = 0.9, sy = 0.64, sz = 0.74, cy = 0.72
  // Profondeur de la surface avant de l'ellipsoïde en (x, y).
  const z = (x: number, y: number) => sz * Math.sqrt(Math.max(0, 1 - (x / sx) ** 2 - ((y - cy) / sy) ** 2))
  const joue = pose === 'joue'
  const ey = 0.95
  return (
    <Corps echelle={joue ? [1.06, 0.92, 1.04] : [1, 1, 1]} rotation={joue ? [0.06, 0, -0.05] : [0, 0, 0]}>
      <mesh position={[0, cy, 0]} scale={[sx, sy, sz]} rotation={[0, 0, 0.04]} castShadow receiveShadow>
        <sphereGeometry args={[1, 64, 48]} />
        <Pate color={c} />
      </mesh>
      <Visage
        yeux={[[-0.19, ey, z(-0.19, ey) - 0.01], [0.19, ey, z(0.19, ey) - 0.01]]}
        bouche={[0, ey - 0.12, z(0, ey - 0.12) - 0.005]}
        type={bouche ?? (joue ? 'ouvert' : 'sourire')}
        r={0.056}
      />
      {joue ? (
        <>
          <Moignon a={[-0.82, 0.78, 0.1]} angle={-2.4} avant={-0.4} color={c} r={0.1} long={0.2}>
            {baguettes && <Baguette inclinaison={-2.2} />}
          </Moignon>
          <Moignon a={[0.82, 0.72, 0.15]} angle={0.5} avant={-1.1} color={c} r={0.1} long={0.2}>
            {baguettes && <Baguette inclinaison={0.9} />}
          </Moignon>
        </>
      ) : (
        <>
          <Moignon a={[-0.84, 0.7, 0.05]} angle={-0.35} color={c} r={0.1} long={0.18}>
            {baguettes && <Baguette />}
          </Moignon>
          <Moignon a={[0.84, 0.7, 0.05]} angle={0.35} color={c} r={0.1} long={0.18}>
            {baguettes && <Baguette />}
          </Moignon>
        </>
      )}
      <Pied p={[-0.34, 0.07, 0.22]} color={c} s={[0.22, 0.09, 0.24]} />
      <Pied p={[0.34, 0.07, 0.22]} color={c} s={[0.22, 0.09, 0.24]} />
    </Corps>
  )
}

/* ------------------------------------------------------------------ */
/* Bassiste : grande goutte allongée, vert sauge.                       */
/* ------------------------------------------------------------------ */
const H_GOUTTE = 2.05
const R_GOUTTE = 0.78
/** Rayon de la goutte à la hauteur relative t (0 = bas, 1 = pointe). */
const rayonGoutte = (t: number) => R_GOUTTE * 2 * Math.sqrt(Math.max(0, t * (1 - t))) * (1 - 0.68 * t)

export function Bassiste({ pose = 'repos', bouche }: { pose?: Pose; bouche?: Bouche }) {
  const c = PERSOS.bassiste
  const geo = useMemo(() => {
    const pts: THREE.Vector2[] = []
    const n = 80
    for (let i = 0; i <= n; i++) {
      const t = i / n
      pts.push(new THREE.Vector2(rayonGoutte(t), t * H_GOUTTE))
    }
    return new THREE.LatheGeometry(pts, 72)
  }, [])
  const base = 0.1
  const ey = base + 0.68 * H_GOUTTE
  const r = rayonGoutte(0.68)
  const z = (x: number, y: number) => Math.sqrt(Math.max(0, rayonGoutte((y - base) / H_GOUTTE) ** 2 - x * x))
  const joue = pose === 'joue'
  return (
    <Corps echelle={joue ? [0.95, 1.06, 0.95] : [1, 1, 1]} rotation={joue ? [0.1, 0, 0.09] : [0, 0, 0]}>
      <mesh geometry={geo} position={[0, base, 0]} castShadow receiveShadow>
        <Pate color={c} />
      </mesh>
      <Visage
        yeux={[[-0.12, ey, z(-0.12, ey) - 0.01], [0.12, ey, z(0.12, ey) - 0.01]]}
        bouche={[0, ey - 0.11, z(0, ey - 0.11) + 0.012]}
        type={bouche ?? 'sourire'}
        rotation={[0, 0, 0]}
        r={0.048}
      />
      {joue ? (
        <>
          <Moignon a={[-r - 0.13, 0.98, 0.12]} angle={-0.2} avant={-1.2} color={c} r={0.085} long={0.2} />
          <Moignon a={[r + 0.13, 1.0, 0.1]} angle={0.9} avant={-0.9} color={c} r={0.085} long={0.2} />
        </>
      ) : (
        <>
          <Moignon a={[-0.5, 0.95, 0]} angle={-0.3} color={c} r={0.085} long={0.18} />
          <Moignon a={[0.5, 0.95, 0]} angle={0.3} color={c} r={0.085} long={0.18} />
        </>
      )}
      <Pied p={[-0.2, 0.06, 0.2]} color={c} s={[0.15, 0.07, 0.17]} />
      <Pied p={[0.2, 0.06, 0.2]} color={c} s={[0.15, 0.07, 0.17]} />
    </Corps>
  )
}

/* ------------------------------------------------------------------ */
/* Guitariste : cube aux angles très arrondis, blanc cassé.             */
/* ------------------------------------------------------------------ */
export function Guitariste({ pose = 'repos', bouche }: { pose?: Pose; bouche?: Bouche }) {
  const c = PERSOS.guitariste
  const w = 1.12, h = 1.04, d = 0.96, cy = 0.14 + h / 2
  const joue = pose === 'joue'
  const ey = cy + 0.15
  const zf = d / 2
  return (
    <Corps echelle={joue ? [1.04, 0.95, 1.04] : [1, 1, 1]} rotation={joue ? [0, 0.08, -0.09] : [0, 0, 0]}>
      <RoundedBox args={[w, h, d]} radius={0.34} smoothness={8} position={[0, cy, 0]} castShadow receiveShadow>
        <Pate color={c} />
      </RoundedBox>
      <Visage
        yeux={[[-0.17, ey, zf - 0.008], [0.17, ey, zf - 0.008]]}
        bouche={[0, ey - 0.12, zf - 0.004]}
        type={bouche ?? (joue ? 'ouvert' : 'sourire')}
        r={0.054}
      />
      {joue ? (
        <>
          <Moignon a={[-0.6, 0.7, 0.15]} angle={-0.5} avant={-1.15} color={c} r={0.095} long={0.18} />
          <Moignon a={[0.6, 0.78, 0.12]} angle={1.25} avant={-0.6} color={c} r={0.095} long={0.18} />
        </>
      ) : (
        <>
          <Moignon a={[-0.6, 0.65, 0]} angle={-0.35} color={c} r={0.095} long={0.17} />
          <Moignon a={[0.6, 0.65, 0]} angle={0.35} color={c} r={0.095} long={0.17} />
        </>
      )}
      <Pied p={[-0.27, 0.07, 0.1]} color={c} s={[0.19, 0.09, 0.22]} />
      <Pied p={[0.27, 0.07, 0.1]} color={c} s={[0.19, 0.09, 0.22]} />
    </Corps>
  )
}

/* ------------------------------------------------------------------ */
/* Pianiste : arche (U inversé), orange abricot.                        */
/* ------------------------------------------------------------------ */
export function Pianiste({ pose = 'repos', bouche }: { pose?: Pose; bouche?: Bouche }) {
  const c = PERSOS.pianiste
  const tube = 0.28, R = 0.47, jambe = 0.5
  const yArc = tube + jambe // centre de l'arc
  const joue = pose === 'joue'
  const ey = yArc + R + 0.06
  // Surface avant du tube près du sommet.
  const z = (x: number, y: number) => {
    const yc = yArc + Math.sqrt(Math.max(0, R * R - x * x))
    return Math.sqrt(Math.max(0, tube * tube - (y - yc) ** 2))
  }
  return (
    <Corps echelle={joue ? [1.05, 0.93, 1.02] : [1, 1, 1]} rotation={joue ? [0.08, 0, 0.05] : [0, 0, 0]}>
      {/* Arc supérieur */}
      <mesh position={[0, yArc, 0]} castShadow receiveShadow>
        <torusGeometry args={[R, tube, 40, 96, Math.PI]} />
        <Pate color={c} />
      </mesh>
      {/* Deux jambes, terminées par des bouts arrondis */}
      {[-R, R].map((x) => (
        <group key={x}>
          <mesh position={[x, tube + jambe / 2, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[tube, tube, jambe, 48]} />
            <Pate color={c} />
          </mesh>
          <mesh position={[x, tube, 0]} castShadow receiveShadow>
            <sphereGeometry args={[tube, 48, 24]} />
            <Pate color={c} />
          </mesh>
        </group>
      ))}
      <Visage
        yeux={[[-0.12, ey, z(-0.12, ey) - 0.01], [0.12, ey, z(0.12, ey) - 0.01]]}
        bouche={[0, ey - 0.1, z(0, ey - 0.1) - 0.004]}
        type={bouche ?? (joue ? 'ouvert' : 'sourire')}
        r={0.047}
        rotation={[0, 0, 0]}
      />
      {joue ? (
        <>
          <Moignon a={[-R - tube + 0.04, 0.82, 0.12]} angle={-0.25} avant={-1.25} color={c} r={0.085} long={0.2} />
          <Moignon a={[R + tube - 0.04, 0.86, 0.12]} angle={0.25} avant={-1.0} color={c} r={0.085} long={0.2} />
        </>
      ) : (
        <>
          <Moignon a={[-R - tube + 0.03, 0.72, 0]} angle={-0.3} color={c} r={0.085} long={0.17} />
          <Moignon a={[R + tube - 0.03, 0.72, 0]} angle={0.3} color={c} r={0.085} long={0.17} />
        </>
      )}
    </Corps>
  )
}

/* ------------------------------------------------------------------ */
/* Chanteur : silhouette fine et haute à tête ronde, bleu ciel.         */
/* ------------------------------------------------------------------ */
export function Chanteur({ pose = 'repos', bouche }: { pose?: Pose; bouche?: Bouche }) {
  const c = PERSOS.chanteur
  const rCorps = 0.23, lCorps = 0.92
  const yCorps = 0.4 + rCorps + lCorps / 2
  const rTete = 0.36
  const yTete = yCorps + lCorps / 2 + rCorps + 0.17
  const joue = pose === 'joue'
  const ey = 0.04
  const zt = (x: number, y: number) => Math.sqrt(Math.max(0, rTete * rTete - x * x - y * y))
  return (
    <Corps echelle={joue ? [0.95, 1.06, 0.95] : [1, 1, 1]} rotation={joue ? [0, 0, 0.03] : [0, 0, 0]}>
      {/* Jambes fines */}
      {[-0.1, 0.1].map((x) => (
        <mesh key={x} position={[x, 0.24, 0]} castShadow>
          <capsuleGeometry args={[0.07, 0.34, 8, 16]} />
          <Pate color={c} />
        </mesh>
      ))}
      <Pied p={[-0.11, 0.05, 0.06]} color={c} s={[0.1, 0.06, 0.14]} />
      <Pied p={[0.11, 0.05, 0.06]} color={c} s={[0.1, 0.06, 0.14]} />
      {/* Corps allongé */}
      <mesh position={[0, yCorps, 0]} castShadow receiveShadow>
        <capsuleGeometry args={[rCorps, lCorps, 16, 40]} />
        <Pate color={c} />
      </mesh>
      {/* Tête ronde, relevée vers le micro quand il chante */}
      <group position={[0, yTete, 0]} rotation={joue ? [-0.42, 0, 0] : [0, 0, 0]}>
        <mesh castShadow receiveShadow>
          <sphereGeometry args={[rTete, 64, 48]} />
          <Pate color={c} />
        </mesh>
        <Visage
          yeux={[[-0.12, ey, zt(-0.12, ey) - 0.01], [0.12, ey, zt(0.12, ey) - 0.01]]}
          bouche={[0, ey - 0.12, zt(0, ey - 0.12) - 0.004]}
          type={bouche ?? (joue ? 'o' : 'sourire')}
          r={0.046}
        />
      </group>
      {joue ? (
        <>
          <Moignon a={[-0.27, yCorps + 0.3, 0.02]} angle={-0.55} avant={-0.2} color={c} r={0.065} long={0.3} />
          <Moignon a={[0.27, yCorps + 0.32, 0.05]} angle={2.55} avant={-0.45} color={c} r={0.065} long={0.28} />
        </>
      ) : (
        <>
          <Moignon a={[-0.27, yCorps + 0.25, 0]} angle={-0.25} color={c} r={0.065} long={0.3} />
          <Moignon a={[0.27, yCorps + 0.25, 0]} angle={0.25} color={c} r={0.065} long={0.3} />
        </>
      )}
    </Corps>
  )
}

/** Hauteur de la bouche du chanteur en pose « joue » (pour placer le micro). */
export const HAUTEUR_BOUCHE_CHANTEUR = 2.12
