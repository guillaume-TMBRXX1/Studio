// Décor du studio : scène ronde et gradins beiges, tubes lumineux verticaux à la couleur de néon choisie.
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

/** Gradin en arc de cercle (secteur d'anneau extrudé vers le haut), centré sur le milieu de la scène. */
function gradin(rInt: number, rExt: number, hauteur: number, ouverture: number) {
  const forme = new THREE.Shape()
  const a0 = Math.PI / 2 - ouverture, a1 = Math.PI / 2 + ouverture
  forme.absarc(0, 0, rExt, a0, a1, false)
  forme.absarc(0, 0, rInt, a1, a0, true)
  const g = new THREE.ExtrudeGeometry(forme, { depth: hauteur, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 2, curveSegments: 72 })
  // Le profil est dessiné dans le plan (x, y) ; on le couche : y du dessin → -z du monde, extrusion → +y.
  g.rotateX(-Math.PI / 2)
  g.computeVertexNormals()
  return g
}

/** Mur du fond : portion de cylindre vue de l'intérieur. */
function mur(rayon: number, hauteur: number, ouverture: number) {
  return new THREE.CylinderGeometry(rayon, rayon, hauteur, 96, 1, true, Math.PI - ouverture, 2 * ouverture)
}

/**
 * Studio clair : sol beige, scène ronde, deux gradins en arc et un mur courbe au fond, rythmé de tubes
 * lumineux verticaux à la couleur de néon choisie.
 */
export const DecorNeon = memo(function DecorNeon({ neon }: { neon: string }) {
  const centre: V3 = [0, 0, -0.6]
  const geo = useMemo(
    () => ({
      gradin1: gradin(3.75, 4.35, 0.26, 1.25),
      gradin2: gradin(4.35, 4.95, 0.52, 1.25),
      mur: mur(5.0, 3.3, 1.25),
      scene: new THREE.CircleGeometry(3.75, 96),
    }),
    [],
  )
  // Tubes posés sur le gradin du haut, devant le mur, de hauteurs alternées comme sur l'affiche.
  const tubes = useMemo(
    () =>
      Array.from({ length: 9 }, (_, i) => {
        const a = -1.08 + (i * 2.16) / 8
        const r = 4.72
        return { x: Math.sin(a) * r, z: -Math.cos(a) * r, h: i % 2 ? 1.75 : 2.25 }
      }),
    [],
  )
  return (
    <group position={centre}>
      <Fusion>
        {/* Scène : disque à peine plus clair que le sol */}
        <mesh geometry={geo.scene} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.003, 0]} receiveShadow>
          <meshStandardMaterial color="#DDC8BA" roughness={0.9} polygonOffset polygonOffsetFactor={-1} />
        </mesh>
        <mesh geometry={geo.gradin1} receiveShadow castShadow>
          <meshStandardMaterial color="#DCC6B7" roughness={0.85} />
        </mesh>
        <mesh geometry={geo.gradin2} receiveShadow castShadow>
          <meshStandardMaterial color="#D6BFAF" roughness={0.85} />
        </mesh>
        <mesh geometry={geo.mur} position={[0, 1.65, 0]} receiveShadow>
          <meshStandardMaterial color="#D9C2B3" roughness={0.95} side={THREE.BackSide} />
        </mesh>
        {tubes.map((t, i) => (
          <group key={i} position={[t.x, 0.52, t.z]}>
            <mesh position={[0, t.h / 2 + 0.06, 0]}>
              <capsuleGeometry args={[0.04, t.h, 6, 12]} />
              <meshBasicMaterial color={neon} toneMapped={false} />
            </mesh>
            <mesh position={[0, 0.03, 0]}>
              <cylinderGeometry args={[0.08, 0.1, 0.06, 20]} />
              <meshStandardMaterial color="#B9A190" roughness={0.6} />
            </mesh>
          </group>
        ))}
      </Fusion>
      {/* Lueur des tubes sur le mur (douce : le fond est clair) */}
      {tubes.map((t, i) => (
        <Lueur key={i} position={[t.x * 1.03, 0.52 + t.h / 2, t.z * 1.03]} taille={[1.1, t.h + 1.2]} couleur={neon} force={0.22} />
      ))}
      {/* Lumière colorée des néons sur le groupe */}
      <pointLight position={[0, 2.6, -3.9]} color={neon} intensity={9} distance={8} decay={2} />
      <pointLight position={[-3.4, 1.6, -2.4]} color={neon} intensity={7} distance={5} decay={2} />
      <pointLight position={[3.4, 1.6, -2.4]} color={neon} intensity={7} distance={5} decay={2} />
    </group>
  )
})
