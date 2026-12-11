// Studio de nuit : canvas 3D, fond infini sombre, sol légèrement réfléchissant, lumières douces.
// La qualité s'adapte à l'appareil (voir qualite.ts).
import { useLayoutEffect, useRef, type ReactNode } from 'react'
import * as THREE from 'three'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { ContactShadows, MeshReflectorMaterial, PerformanceMonitor } from '@react-three/drei'
import { CAMERA, NUIT } from './config'
import { QUALITES, type NiveauQualite } from './qualite'

/** Sol infini : un très grand plan qui se fond dans le brouillard (aucune arête visible). */
function Sol({ reflet }: { reflet: boolean }) {
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
      <planeGeometry args={[400, 400]} />
      {reflet ? (
        <MeshReflectorMaterial
          color={NUIT}
          roughness={1}
          metalness={0}
          blur={[700, 260]}
          resolution={1024}
          mixBlur={1.2}
          mixStrength={0.6}
          mixContrast={1}
          depthScale={1.4}
          minDepthThreshold={0.15}
          maxDepthThreshold={1.0}
          mirror={0}
        />
      ) : (
        // Version légère : pas de vrai reflet, mais un sol satiné qui accroche la lumière des néons.
        <meshStandardMaterial color={NUIT} roughness={0.75} metalness={0} />
      )}
    </mesh>
  )
}

/**
 * Caméra en plan fixe. Sur un écran étroit (téléphone en portrait), elle recule
 * juste assez pour que tout le groupe tienne dans la largeur.
 */
function CameraFixe() {
  const { camera, size, scene } = useThree()
  useLayoutEffect(() => {
    const cam = camera as THREE.PerspectiveCamera
    const aspect = size.width / size.height
    const demiAngle = THREE.MathUtils.degToRad(CAMERA.fov / 2)
    const distanceLargeur = CAMERA.demiLargeurGroupe / (Math.tan(demiAngle) * aspect)
    const distance = Math.max(CAMERA.distancePaysage, distanceLargeur)
    const dir = new THREE.Vector3(...CAMERA.direction).normalize()
    cam.position.set(...CAMERA.cible).addScaledVector(dir, distance)
    cam.fov = CAMERA.fov
    cam.near = 0.1
    cam.far = distance + 60
    cam.lookAt(...CAMERA.cible)
    cam.updateProjectionMatrix()
    // Le brouillard commence juste derrière le groupe : le sol se fond dans le fond, sans horizon.
    if (scene.fog instanceof THREE.Fog) {
      scene.fog.near = distance + 4
      scene.fog.far = distance + 34
    }
  }, [camera, size, scene])
  return null
}

/**
 * Mesure la fluidité (images par seconde) et la charge de rendu de chaque image complète
 * (ombres et reflets compris) ; exposé dans window.__rendu pour les tests.
 */
function Mesures({ qualite }: { qualite: NiveauQualite }) {
  const { gl, scene } = useThree()
  Object.assign(window, { __scene3d: scene, __gl: gl })
  const acc = useRef({ images: 0, debut: performance.now() })
  useLayoutEffect(() => {
    gl.info.autoReset = false
    return () => void (gl.info.autoReset = true)
  }, [gl])
  // Priorité très basse : s'exécute avant tous les autres calculs de l'image.
  useFrame(() => {
    const a = acc.current
    a.images++
    const maintenant = performance.now()
    if (maintenant - a.debut >= 1000) {
      const w = window as unknown as { __rendu?: object }
      w.__rendu = {
        ips: Math.round((a.images * 1000) / (maintenant - a.debut)),
        appels: gl.info.render.calls,
        triangles: gl.info.render.triangles,
        qualite,
        dpr: gl.getPixelRatio(),
      }
      a.images = 0
      a.debut = maintenant
    }
    gl.info.reset()
  }, -1000)
  return null
}

export interface PropsStudio {
  qualite: NiveauQualite
  /** Appelé quand l'appareil peine : la page baisse alors la qualité d'un cran. */
  surRalentissement?: () => void
  /** Change quand le groupe change (entrée/sortie d'un robot) : recalcule les ombres de contact figées. */
  cleOmbres?: string
  children?: ReactNode
}

export function Studio({ qualite, surRalentissement, cleOmbres = '', children }: PropsStudio) {
  const q = QUALITES[qualite]
  return (
    <Canvas
      shadows="soft"
      dpr={[1, Math.min(q.dpr, window.devicePixelRatio || 1)]}
      gl={{ antialias: q.antialias, toneMapping: THREE.NeutralToneMapping, powerPreference: 'high-performance' }}
      camera={{ fov: CAMERA.fov }}
    >
      <PerformanceMonitor onDecline={surRalentissement} flipflops={2} />
      <color attach="background" args={[NUIT]} />
      <fog attach="fog" args={[NUIT, 17, 48]} />
      <CameraFixe />

      {/* Lumière douce : ciel + lumière principale + débouchage frontal */}
      <hemisphereLight args={['#ffffff', NUIT, 1.0]} />
      <ambientLight intensity={0.45} />
      <directionalLight
        key={q.ombres}
        position={[-2.5, 12, 4.5]}
        intensity={1.45}
        castShadow={q.ombres > 0}
        shadow-intensity={0.42}
        shadow-mapSize={[q.ombres || 512, q.ombres || 512]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
        shadow-radius={8}
        shadow-camera-left={-6}
        shadow-camera-right={6}
        shadow-camera-top={6}
        shadow-camera-bottom={-6}
        shadow-camera-far={30}
      />
      <directionalLight position={[5, 3, 8]} intensity={0.6} />
      <directionalLight position={[0, 0.6, 10]} intensity={0.55} />
      <directionalLight position={[0, 5, -8]} intensity={0.35} />

      <Sol reflet={q.reflet} />
      <ContactShadows
        key={qualite + cleOmbres}
        position={[0, 0.004, 0]}
        scale={14}
        resolution={q.contact.resolution}
        frames={q.contact.images}
        blur={2.6}
        far={3}
        opacity={0.55}
        color="#000000"
      />

      {children}
      <Mesures qualite={qualite} />
    </Canvas>
  )
}
