// Scène de nuit : décor néon (couleur choisie par l'utilisateur) et groupe de robots en demi-cercle.
import { useMemo } from 'react'
import * as THREE from 'three'
import { Robot, ROBOTS, type PoseRobot } from './Robots'

type V3 = [number, number, number]
export type IdRobot = 'nebule' | 'brutus' | 'pixel' | 'pogo' | 'mellow'

/** Emplacements du demi-cercle (position + orientation vers la caméra). */
export const PLACES: Record<IdRobot, { p: V3; ry: number }> = {
  pogo: { p: [0, 0, -2.0], ry: 0 },
  brutus: { p: [-1.35, 0, -1.05], ry: 0.3 },
  nebule: { p: [1.15, 0, -1.3], ry: -0.28 },
  pixel: { p: [-2.15, 0, 0.75], ry: 0.45 },
  mellow: { p: [2.1, 0, 0.85], ry: -0.42 },
}

/** Instrument choisi dans l'interface → robot qui en joue. */
export const PAR_INSTRUMENT: Record<string, IdRobot> = {
  batterie: 'pogo',
  basse: 'brutus',
  guitare: 'nebule',
  piano: 'pixel',
  chant: 'mellow',
}

/** Point exprimé dans le repère d'un robot → coordonnées du monde (pour cadrer la caméra). */
export function repere(id: IdRobot, local: V3): V3 {
  const { p, ry } = PLACES[id]
  const c = Math.cos(ry), s = Math.sin(ry)
  return [p[0] + local[0] * c + local[2] * s, p[1] + local[1], p[2] - local[0] * s + local[2] * c]
}

// Halo additif partagé
let texHalo: THREE.Texture | null = null
function halo() {
  if (texHalo) return texHalo
  const cv = document.createElement('canvas')
  cv.width = cv.height = 128
  const g = cv.getContext('2d')!
  const d = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  d.addColorStop(0, 'rgba(255,255,255,0.8)')
  d.addColorStop(0.3, 'rgba(255,255,255,0.25)')
  d.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = d
  g.fillRect(0, 0, 128, 128)
  texHalo = new THREE.CanvasTexture(cv)
  return texHalo
}

function Lueur({ position, taille, couleur, force = 0.5 }: { position: V3; taille: [number, number]; couleur: string; force?: number }) {
  return (
    <sprite position={position} scale={[taille[0], taille[1], 1]}>
      <spriteMaterial map={halo()} color={couleur} opacity={force} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} transparent />
    </sprite>
  )
}

/** Décor néon : arc de tubes verticaux au fond, rampe de petites barres au sol devant, contre-jour coloré. */
export function DecorNeon({ neon, rayon = 4.6, devant = 2.7 }: { neon: string; rayon?: number; devant?: number }) {
  const tubes = useMemo(
    () =>
      Array.from({ length: 11 }, (_, i) => {
        const a = -1.15 + (i * 2.3) / 10
        const h = 1.4 + 1.2 * Math.cos(a * 1.3) + (i % 2) * 0.35
        return { x: Math.sin(a) * rayon, z: -0.6 - Math.cos(a) * rayon, h }
      }),
    [rayon],
  )
  const barres = useMemo(() => Array.from({ length: 9 }, (_, i) => -3.2 + i * 0.8), [])
  return (
    <group>
      {tubes.map((t, i) => (
        <group key={i} position={[t.x, 0, t.z]}>
          <mesh position={[0, t.h / 2 + 0.05, 0]}>
            <capsuleGeometry args={[0.035, t.h, 6, 12]} />
            <meshBasicMaterial color={neon} toneMapped={false} />
          </mesh>
          <Lueur position={[0, t.h / 2 + 0.05, 0.05]} taille={[0.9, t.h + 0.9]} couleur={neon} force={0.4} />
          <mesh position={[0, 0.03, 0]}>
            <cylinderGeometry args={[0.09, 0.11, 0.06, 20]} />
            <meshStandardMaterial color="#141010" roughness={0.5} />
          </mesh>
        </group>
      ))}
      {barres.map((x) => (
        <group key={x} position={[x, 0.025, devant]}>
          <mesh rotation={[0, 0, Math.PI / 2]}>
            <capsuleGeometry args={[0.025, 0.36, 6, 12]} />
            <meshBasicMaterial color={neon} toneMapped={false} />
          </mesh>
          <Lueur position={[0, 0.06, 0]} taille={[0.9, 0.35]} couleur={neon} force={0.45} />
        </group>
      ))}
      {/* Lumière colorée du décor sur les robots */}
      <pointLight position={[0, 2.6, -3.6]} color={neon} intensity={28} distance={9} decay={2} />
      <pointLight position={[-3.5, 1.2, -1.5]} color={neon} intensity={10} distance={6} decay={2} />
      <pointLight position={[3.5, 1.2, -1.5]} color={neon} intensity={10} distance={6} decay={2} />
      <pointLight position={[0, 0.4, devant + 0.4]} color={neon} intensity={6} distance={4} decay={2} />
    </group>
  )
}

/** Anneau lumineux au sol sous le robot sélectionné. */
function Anneau({ r, neon, z = 0 }: { r: number; neon: string; z?: number }) {
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.008, z]}>
      <ringGeometry args={[r, r + 0.035, 96]} />
      <meshBasicMaterial color={neon} toneMapped={false} transparent opacity={0.95} />
    </mesh>
  )
}

export function GroupeRobots({
  neon,
  membres = ['pogo', 'brutus', 'nebule', 'pixel', 'mellow'],
  pose = 'joue',
  selection,
}: {
  neon: string
  membres?: IdRobot[]
  pose?: PoseRobot
  selection?: IdRobot
}) {
  return (
    <group>
      {membres.map((id) => {
        const def = ROBOTS.find((r) => r.id === id)!
        const { p, ry } = PLACES[id]
        return (
          <group key={id} position={p} rotation={[0, ry, 0]}>
            <Robot def={def} pose={pose} />
            {/* Petit contre-jour à la couleur du robot */}
            <pointLight position={[0, 1.6, -0.8]} color={def.c.neon} intensity={3} distance={2.5} decay={2} />
            {selection === id && <Anneau r={id === 'pogo' ? 1.0 : 0.62} z={id === 'pogo' ? 0.3 : 0} neon={neon} />}
          </group>
        )
      })}
    </group>
  )
}
