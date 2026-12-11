// Instruments stylisés construits en code, ton sur ton avec la couleur du studio.
import { useMemo } from 'react'
import * as THREE from 'three'
import { RoundedBox } from '@react-three/drei'
import { tonsInstruments } from '../theme'
import { Satin, MetalDoux } from './materiaux'

type Tons = ReturnType<typeof tonsInstruments>
type V3 = [number, number, number]

/** Petit pied d'instrument : tige fine + trépied simplifié. */
function Pied({ p, h, tons }: { p: V3; h: number; tons: Tons }) {
  return (
    <group position={p}>
      <mesh position={[0, h / 2, 0]} castShadow>
        <cylinderGeometry args={[0.014, 0.014, h, 10]} />
        <MetalDoux color={tons.metal} />
      </mesh>
      {[0, 2.1, 4.2].map((a) => (
        <mesh key={a} position={[Math.sin(a) * 0.1, 0.05, Math.cos(a) * 0.1]} rotation={[Math.cos(a) * 0.9, 0, -Math.sin(a) * 0.9]} castShadow>
          <cylinderGeometry args={[0.011, 0.011, 0.26, 8]} />
          <MetalDoux color={tons.metal} />
        </mesh>
      ))}
    </group>
  )
}

/** Fût de batterie (cylindre + peau plus claire + cercle). */
function Fut({ r, h, tons, peauAvant = false }: { r: number; h: number; tons: Tons; peauAvant?: boolean }) {
  return (
    <group>
      <mesh castShadow receiveShadow>
        <cylinderGeometry args={[r, r, h, 48]} />
        <Satin color={tons.coque} />
      </mesh>
      <mesh position={[0, h / 2 + 0.002, 0]}>
        <cylinderGeometry args={[r * 0.93, r * 0.93, 0.006, 48]} />
        <Satin color={tons.peau} />
      </mesh>
      {peauAvant && (
        <mesh position={[0, -h / 2 - 0.002, 0]}>
          <cylinderGeometry args={[r * 0.93, r * 0.93, 0.006, 48]} />
          <Satin color={tons.peau} />
        </mesh>
      )}
      {[h / 2, -h / 2].map((y) => (
        <mesh key={y} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[r, 0.016, 8, 48]} />
          <Satin color={tons.clair} />
        </mesh>
      ))}
    </group>
  )
}

/** Cymbale : disque très fin et légèrement bombé. */
function Cymbale({ r, tons }: { r: number; tons: Tons }) {
  return (
    <group>
      <mesh castShadow scale={[1, 0.08, 1]}>
        <sphereGeometry args={[r, 48, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color={tons.cymbale} roughness={0.45} metalness={0.35} side={2} />
      </mesh>
      {/* Sillons concentriques, comme sur une vraie cymbale */}
      {[0.45, 0.7].map((k) => (
        <mesh key={k} position={[0, 0.0045 + (1 - k) * 0.012, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[r * k, 0.004, 4, 48]} />
          <meshStandardMaterial color={tons.coque} roughness={0.5} metalness={0.3} />
        </mesh>
      ))}
      <mesh position={[0, 0.012, 0]}>
        <sphereGeometry args={[0.03, 12, 8]} />
        <meshStandardMaterial color={tons.cymbale} roughness={0.45} metalness={0.35} />
      </mesh>
    </group>
  )
}

/* ------------------------------------------------------------------ */
/* Batterie (le batteur se place derrière, vers -z).                    */
/* ------------------------------------------------------------------ */
export function Batterie({ studio }: { studio: string }) {
  const t = tonsInstruments(studio)
  return (
    <group>
      {/* Grosse caisse, peau tournée vers la caméra */}
      <group position={[0, 0.4, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <Fut r={0.4} h={0.36} tons={t} peauAvant />
      </group>
      {/* Toms sur la grosse caisse */}
      <group position={[-0.2, 0.92, 0.02]} rotation={[0.35, 0, 0.12]}>
        <Fut r={0.16} h={0.16} tons={t} />
      </group>
      <group position={[0.2, 0.92, 0.02]} rotation={[0.35, 0, -0.12]}>
        <Fut r={0.16} h={0.16} tons={t} />
      </group>
      {/* Caisse claire à gauche, tom basse à droite */}
      <group position={[-0.6, 0.68, 0.12]} rotation={[0.3, 0, 0.05]}>
        <Fut r={0.2} h={0.13} tons={t} />
      </group>
      <Pied p={[-0.6, 0, 0.12]} h={0.62} tons={t} />
      <group position={[0.62, 0.44, 0.08]} rotation={[0.18, 0, 0]}>
        <Fut r={0.23} h={0.36} tons={t} />
      </group>
      {[[0.5, 0], [0.74, -0.05], [0.62, 0.22]].map(([x, z], i) => (
        <mesh key={i} position={[x, 0.13, 0.08 + z]} castShadow>
          <cylinderGeometry args={[0.013, 0.013, 0.26, 8]} />
          <MetalDoux color={t.metal} />
        </mesh>
      ))}
      {/* Charleston */}
      <Pied p={[-0.95, 0, 0.1]} h={0.92} tons={t} />
      <group position={[-0.95, 0.92, 0.1]} rotation={[0.25, 0, 0]}>
        <Cymbale r={0.19} tons={t} />
        <group position={[0, 0.03, 0]}>
          <Cymbale r={0.19} tons={t} />
        </group>
      </group>
      {/* Deux cymbales hautes */}
      <Pied p={[-0.78, 0, -0.2]} h={1.32} tons={t} />
      <group position={[-0.78, 1.34, -0.2]} rotation={[0.35, 0, 0.25]}>
        <Cymbale r={0.3} tons={t} />
      </group>
      <Pied p={[0.95, 0, -0.15]} h={1.22} tons={t} />
      <group position={[0.95, 1.24, -0.15]} rotation={[0.35, 0, -0.25]}>
        <Cymbale r={0.34} tons={t} />
      </group>
    </group>
  )
}

/* ------------------------------------------------------------------ */
/* Guitare et basse : corps en deux lobes, manche, tête, cordes.        */
/* ------------------------------------------------------------------ */
function useLobe(rx: number, ry: number, ep: number) {
  return useMemo(() => {
    const s = new THREE.Shape()
    s.absellipse(0, 0, rx, ry, 0, Math.PI * 2, false, 0)
    const g = new THREE.ExtrudeGeometry(s, {
      depth: ep,
      bevelEnabled: true,
      bevelThickness: 0.025,
      bevelSize: 0.025,
      bevelSegments: 5,
      curveSegments: 48,
    })
    g.translate(0, 0, -ep / 2)
    return g
  }, [rx, ry, ep])
}

function Cordophone({
  studio,
  manche,
  cordes,
  bas,
  haut,
  couleurCorps,
}: {
  studio: string
  manche: number
  cordes: number
  bas: [number, number]
  haut: [number, number]
  couleurCorps?: string
}) {
  const t = tonsInstruments(studio)
  const corps = couleurCorps ?? t.coque
  const ep = 0.07
  const lobeBas = useLobe(bas[0], bas[1], ep)
  const lobeHaut = useLobe(haut[0], haut[1], ep)
  const yHaut = bas[1] * 0.95
  const yManche0 = yHaut + haut[1] * 0.6
  const largeurManche = 0.045 + cordes * 0.007
  const zFace = ep / 2 + 0.026
  return (
    <group>
      <mesh geometry={lobeBas} castShadow receiveShadow>
        <Satin color={corps} />
      </mesh>
      <mesh geometry={lobeHaut} position={[0.02, yHaut, 0]} castShadow receiveShadow>
        <Satin color={corps} />
      </mesh>
      {/* Plaque de protection plus claire */}
      <mesh position={[0.06, -0.02, zFace]} scale={[bas[0] * 0.62, bas[1] * 0.62, 1]}>
        <circleGeometry args={[1, 40]} />
        <Satin color={t.clair} />
      </mesh>
      {/* Micros */}
      {[0.02, 0.17].map((y) => (
        <RoundedBox key={y} args={[largeurManche + 0.04, 0.045, 0.02]} radius={0.008} position={[0, y, zFace + 0.008]}>
          <Satin color={t.peau} />
        </RoundedBox>
      ))}
      {/* Chevalet */}
      <RoundedBox args={[largeurManche + 0.03, 0.035, 0.025]} radius={0.008} position={[0, -bas[1] * 0.45, zFace + 0.01]}>
        <MetalDoux color={t.metal} />
      </RoundedBox>
      {/* Boutons */}
      {[[0.18, -0.15], [0.22, -0.05]].map(([x, y], i) => (
        <mesh key={i} position={[x * (bas[0] / 0.3), y, zFace + 0.012]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.022, 0.022, 0.025, 16]} />
          <Satin color={t.sombre} />
        </mesh>
      ))}
      {/* Manche */}
      <RoundedBox args={[largeurManche, manche, 0.04]} radius={0.012} position={[0, yManche0 + manche / 2, 0.01]} castShadow>
        <Satin color={t.sombre} />
      </RoundedBox>
      {/* Tête */}
      <RoundedBox args={[largeurManche + 0.05, 0.17, 0.035]} radius={0.015} position={[0, yManche0 + manche + 0.08, 0.005]} castShadow>
        <Satin color={corps} />
      </RoundedBox>
      {Array.from({ length: cordes }).map((_, i) => {
        const cote = i < cordes / 2 ? -1 : 1
        const rang = i % Math.ceil(cordes / 2)
        return (
          <mesh key={i} position={[cote * (largeurManche / 2 + 0.035), yManche0 + manche + 0.03 + rang * 0.05, 0.01]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.012, 0.012, 0.03, 8]} />
            <MetalDoux color={t.metal} />
          </mesh>
        )
      })}
      {/* Cordes */}
      {Array.from({ length: cordes }).map((_, i) => {
        const x = (i - (cordes - 1) / 2) * (largeurManche * 0.7 / cordes)
        const y0 = -bas[1] * 0.45
        const y1 = yManche0 + manche
        return (
          <mesh key={'c' + i} position={[x, (y0 + y1) / 2, zFace + 0.024]}>
            <boxGeometry args={[0.0035, y1 - y0, 0.0035]} />
            <MetalDoux color={t.metal} />
          </mesh>
        )
      })}
    </group>
  )
}

export function Guitare({ studio }: { studio: string }) {
  return <Cordophone studio={studio} manche={0.58} cordes={6} bas={[0.29, 0.25]} haut={[0.23, 0.2]} />
}

export function Basse({ studio }: { studio: string }) {
  return <Cordophone studio={studio} manche={0.86} cordes={4} bas={[0.31, 0.27]} haut={[0.24, 0.21]} />
}

/* ------------------------------------------------------------------ */
/* Clavier sur stand en X.                                              */
/* ------------------------------------------------------------------ */
export function Clavier({ studio, hauteur = 0.78 }: { studio: string; hauteur?: number }) {
  const t = tonsInstruments(studio)
  const nBlanches = 22
  const largeur = 1.5
  const lt = largeur / nBlanches
  const motifNoires = [1, 1, 0, 1, 1, 1, 0]
  return (
    <group>
      {/* Stand en X vu de face */}
      {[-0.55, 0.55].map((x) => (
        <group key={x} position={[x, hauteur / 2, 0]}>
          <mesh rotation={[0.55, 0, 0]} castShadow>
            <cylinderGeometry args={[0.018, 0.018, hauteur * 1.15, 10]} />
            <MetalDoux color={t.metal} />
          </mesh>
          <mesh rotation={[-0.55, 0, 0]} castShadow>
            <cylinderGeometry args={[0.018, 0.018, hauteur * 1.15, 10]} />
            <MetalDoux color={t.metal} />
          </mesh>
        </group>
      ))}
      <group position={[0, hauteur, 0]}>
        {/* Caisse */}
        <RoundedBox args={[largeur + 0.16, 0.11, 0.46]} radius={0.04} position={[0, 0.03, 0]} castShadow receiveShadow>
          <Satin color={t.coque} />
        </RoundedBox>
        {/* Panneau arrière légèrement relevé */}
        <RoundedBox args={[largeur + 0.16, 0.035, 0.1]} radius={0.015} position={[0, 0.09, -0.18]} castShadow>
          <Satin color={t.coque} />
        </RoundedBox>
        {/* Touches blanches */}
        {Array.from({ length: nBlanches }).map((_, i) => (
          <RoundedBox
            key={i}
            args={[lt - 0.006, 0.035, 0.27]}
            radius={0.008}
            position={[-largeur / 2 + lt / 2 + i * lt, 0.095, 0.07]}
            castShadow
          >
            <Satin color={t.clair} />
          </RoundedBox>
        ))}
        {/* Touches noires */}
        {Array.from({ length: nBlanches - 1 }).map((_, i) =>
          motifNoires[i % 7] ? (
            <RoundedBox
              key={'n' + i}
              args={[lt * 0.55, 0.04, 0.16]}
              radius={0.008}
              position={[-largeur / 2 + (i + 1) * lt, 0.125, 0.015]}
              castShadow
            >
              <Satin color={t.sombre} />
            </RoundedBox>
          ) : null,
        )}
      </group>
    </group>
  )
}

/* ------------------------------------------------------------------ */
/* Micro suspendu par un fil (origine = tête du micro).                 */
/* ------------------------------------------------------------------ */
export function Micro({ studio }: { studio: string }) {
  const t = tonsInstruments(studio)
  return (
    <group>
      {/* Fil qui monte hors du cadre */}
      <mesh position={[0, 0.2 + 10, 0]}>
        <cylinderGeometry args={[0.005, 0.005, 20, 6]} />
        <meshStandardMaterial color="#1c1c1c" roughness={0.6} />
      </mesh>
      {/* Corps du micro */}
      <mesh position={[0, 0.02, 0]}>
        <capsuleGeometry args={[0.055, 0.2, 8, 24]} />
        <MetalDoux color="#d9d9d6" />
      </mesh>
      {/* Grille, légèrement plus sombre */}
      <mesh position={[0, -0.09, 0]}>
        <sphereGeometry args={[0.062, 24, 16]} />
        <meshStandardMaterial color="#c4c3bd" roughness={0.5} metalness={0.5} />
      </mesh>
      <mesh position={[0, -0.03, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.058, 0.008, 8, 32]} />
        <MetalDoux color={t.metal} />
      </mesh>
      {/* Attache */}
      <mesh position={[0, 0.17, 0]}>
        <cylinderGeometry args={[0.02, 0.035, 0.05, 16]} />
        <meshStandardMaterial color="#2a2a2a" roughness={0.5} />
      </mesh>
    </group>
  )
}
