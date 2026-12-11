// Studio : fond infini d'une seule couleur, sol légèrement réfléchissant, lumière douce.
import { useLayoutEffect, useMemo, useRef, type ReactNode } from 'react'
import * as THREE from 'three'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { ContactShadows, MeshReflectorMaterial } from '@react-three/drei'
import { nuance } from '../theme'

type V3 = [number, number, number]

/** Sol infini : un très grand plan qui se fond dans le brouillard (aucune arête visible), avec un reflet discret. */
function Sol({ color, reflet, force = 0.22 }: { color: string; reflet: boolean; force?: number }) {
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
      <planeGeometry args={[400, 400]} />
      {reflet ? (
        <MeshReflectorMaterial
          color={color}
          roughness={1}
          metalness={0}
          blur={[700, 260]}
          resolution={1024}
          mixBlur={1.2}
          mixStrength={force}
          mixContrast={1}
          depthScale={1.4}
          minDepthThreshold={0.15}
          maxDepthThreshold={1.0}
          mirror={0}
        />
      ) : (
        <meshStandardMaterial color={color} roughness={1} />
      )}
    </mesh>
  )
}

/** Signale aux scripts de capture que la scène a bien été rendue. */
function SignalPret() {
  const n = useRef(0)
  useFrame(() => {
    n.current++
    // Horodatage de chaque image (diagnostic des captures).
    const w = window as unknown as { __tempsImages?: number[] }
    ;(w.__tempsImages ??= []).push(Math.round(performance.now()))
    if (n.current === 4) {
      ;(window as unknown as { __scenesPretes: number }).__scenesPretes =
        ((window as unknown as { __scenesPretes?: number }).__scenesPretes ?? 0) + 1
    }
  })
  return null
}

/** Caméra fixe qui vise un point. */
function Camera({ position, cible, fov }: { position: V3; cible: V3; fov: number }) {
  const { camera, size } = useThree()
  useLayoutEffect(() => {
    const cam = camera as THREE.PerspectiveCamera
    cam.position.set(...position)
    cam.fov = fov
    cam.near = 0.05
    cam.far = 200
    cam.lookAt(...cible)
    cam.updateProjectionMatrix()
  }, [camera, position, cible, fov, size])
  return null
}

/** Point de vue de caméra. */
export interface VueCamera { position: V3; cible: V3 }

/**
 * Travelling : interpole la caméra entre deux vues selon window.__t (0 → 1, adouci).
 * Le script de capture fait varier __t pour produire les images de la vidéo.
 */
function Travelling({ de, a }: { de: VueCamera; a: VueCamera }) {
  const p = useMemo(() => new THREE.Vector3(), [])
  const c = useMemo(() => new THREE.Vector3(), [])
  useFrame(({ camera }) => {
    const brut = (window as unknown as { __t?: number }).__t ?? 0.5
    const t = brut * brut * (3 - 2 * brut)
    p.set(...de.position).lerp(new THREE.Vector3(...a.position), t)
    c.set(...de.cible).lerp(new THREE.Vector3(...a.cible), t)
    camera.position.copy(p)
    camera.lookAt(c)
  }, -1)
  return null
}

export interface PropsStudio {
  couleur: string
  camera: { position: V3; cible: V3; fov: number }
  reflet?: boolean
  /** Force d'éclairage globale (pour compenser les fonds clairs/sombres). */
  lumiere?: number
  /** Intensité du reflet au sol (plus fort sur fond sombre, pour refléter les néons). */
  refletForce?: number
  /** Si présent, la caméra se déplace entre deux vues (voir Travelling). */
  travelling?: { de: VueCamera; a: VueCamera }
  children?: ReactNode
  className?: string
  style?: React.CSSProperties
}

/** Scène complète : canvas + studio + lumière + ombres. */
export function SceneStudio({ couleur, camera, reflet = true, lumiere = 1, refletForce, travelling, children, className, style }: PropsStudio) {
  const ombre = nuance(couleur, 0, 0.05, -0.38)
  // Le brouillard commence juste derrière le groupe : le sol se fond dans le fond, sans horizon.
  const dist = Math.hypot(...camera.position)
  const brouillard: [number, number] = [dist + 4, dist + 34]
  return (
    <Canvas
      className={className}
      style={style}
      shadows="soft"
      dpr={[1, 2]}
      gl={{ antialias: true, toneMapping: THREE.NeutralToneMapping, toneMappingExposure: 1, preserveDrawingBuffer: true }}
    >
      <Camera {...camera} />
      {travelling && <Travelling {...travelling} />}
      <color attach="background" args={[couleur]} />
      <fog attach="fog" args={[couleur, ...brouillard]} />

      {/* Lumière douce : ciel + lumière principale + contre-jour léger */}
      <hemisphereLight args={['#ffffff', couleur, 1.0 * lumiere]} />
      <ambientLight intensity={0.45 * lumiere} />
      <directionalLight
        position={[-2.5, 12, 4.5]}
        intensity={1.45 * lumiere}
        castShadow
        shadow-intensity={0.42}
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
        shadow-radius={10}
        shadow-camera-left={-8}
        shadow-camera-right={8}
        shadow-camera-top={8}
        shadow-camera-bottom={-8}
        shadow-camera-far={30}
      />
      <directionalLight position={[5, 3, 8]} intensity={0.6 * lumiere} />
      {/* Remplissage bas et frontal pour déboucher le dessous des personnages */}
      <directionalLight position={[0, 0.6, 10]} intensity={0.55 * lumiere} />
      <directionalLight position={[0, 5, -8]} intensity={0.35 * lumiere} />

      <Sol color={couleur} reflet={reflet} force={refletForce} />
      <ContactShadows position={[0, 0.004, 0]} scale={18} resolution={1024} blur={2.6} far={3} opacity={0.55} color={ombre} />

      {children}
      <SignalPret />
    </Canvas>
  )
}
