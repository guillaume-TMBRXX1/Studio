// Studio : fond infini d'une seule couleur, sol légèrement réfléchissant, lumière douce.
import { useLayoutEffect, useRef, type ReactNode } from 'react'
import * as THREE from 'three'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { ContactShadows, MeshReflectorMaterial } from '@react-three/drei'
import { nuance } from '../theme'

type V3 = [number, number, number]

/** Sol infini : un très grand plan qui se fond dans le brouillard (aucune arête visible), avec un reflet discret. */
function Sol({ color, reflet }: { color: string; reflet: boolean }) {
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
          mixStrength={0.22}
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
    if (n.current === 10) {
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

export interface PropsStudio {
  couleur: string
  camera: { position: V3; cible: V3; fov: number }
  reflet?: boolean
  /** Force d'éclairage globale (pour compenser les fonds clairs/sombres). */
  lumiere?: number
  children?: ReactNode
  className?: string
  style?: React.CSSProperties
}

/** Scène complète : canvas + studio + lumière + ombres. */
export function SceneStudio({ couleur, camera, reflet = true, lumiere = 1, children, className, style }: PropsStudio) {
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

      <Sol color={couleur} reflet={reflet} />
      <ContactShadows position={[0, 0.004, 0]} scale={18} resolution={1024} blur={2.6} far={3} opacity={0.55} color={ombre} />

      {children}
      <SignalPret />
    </Canvas>
  )
}
