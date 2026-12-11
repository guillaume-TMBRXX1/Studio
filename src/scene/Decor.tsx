// Décor néon à la couleur choisie : arc de tubes verticaux au fond, rampe de barres au sol devant.
import { memo, useMemo } from 'react'
import * as THREE from 'three'
import type { V3 } from './config'
import { Fusion } from '../characters/Fusion'

// Texture de halo partagée (dégradé radial), utilisée en mélange additif pour simuler la lueur.
let texHalo: THREE.Texture | null = null
export function halo() {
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

export const DecorNeon = memo(function DecorNeon({ neon, rayon = 4.6, devant = 2.7 }: { neon: string; rayon?: number; devant?: number }) {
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
  // Le décor est fixe : ses tubes, socles et barres sont fusionnés (3 appels de dessin au lieu d'une trentaine).
  return (
    <Fusion>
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
    </Fusion>
  )
})
