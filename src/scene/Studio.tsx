// Studio de nuit : canvas 3D, fond infini sombre, sol légèrement réfléchissant, lumières douces.
// La qualité s'adapte à l'appareil (voir qualite.ts).
import { useLayoutEffect, useRef, type ReactNode } from 'react'
import * as THREE from 'three'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { ContactShadows, MeshReflectorMaterial, PerformanceMonitor } from '@react-three/drei'
import { CAMERA, NUIT } from './config'
import { QUALITES, type NiveauQualite } from './qualite'
import { DPR_LOGICIEL, renduLogiciel } from './rendu'
import { CameraRealisee, type Cadre } from './CameraRealisee'
import { brancherScene } from '../export/scene'
import type { Tournage } from '../director/realisateur'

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

/** Marges (px) occupées par l'interface en haut et en bas de l'écran, au-dessus de la scène. */
export interface Marges {
  haut: number
  bas: number
}

/**
 * Caméra en plan fixe. Elle garde son angle, se place à la distance qui fait tenir le groupe
 * dans la zone laissée libre par l'interface, et décale le cadre pour l'y centrer.
 */
function CameraFixe({ marges }: { marges: Marges }) {
  const { camera, size, scene } = useThree()
  useLayoutEffect(() => {
    const cam = camera as THREE.PerspectiveCamera
    const { width: W, height: H } = size
    const libreH = Math.max(120, H - marges.haut - marges.bas)
    const dir = new THREE.Vector3(...CAMERA.direction).normalize()
    const cible = new THREE.Vector3(...CAMERA.cible)
    const { min, max } = CAMERA.boiteGroupe
    const coins = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => new THREE.Vector3(i & 1 ? max[0] : min[0], i & 2 ? max[1] : min[1], i & 4 ? max[2] : min[2]))
    cam.fov = CAMERA.fov
    cam.aspect = W / H
    cam.clearViewOffset()
    const projeter = (d: number) => {
      cam.position.copy(cible).addScaledVector(dir, d)
      cam.lookAt(cible)
      cam.updateMatrixWorld()
      cam.updateProjectionMatrix()
      const b = new THREE.Box2()
      for (const c of coins) {
        const p = c.clone().project(cam)
        b.expandByPoint(new THREE.Vector2(p.x, p.y))
      }
      return b
    }
    // Quelques itérations suffisent : la taille apparente varie presque comme 1 / distance.
    let d = 12
    for (let i = 0; i < 5; i++) {
      const b = projeter(d)
      const largeurPx = ((b.max.x - b.min.x) / 2) * W
      const hauteurPx = ((b.max.y - b.min.y) / 2) * H
      const k = Math.max(largeurPx / (W * CAMERA.remplissage[0]), hauteurPx / (libreH * CAMERA.remplissage[1]))
      d = Math.max(CAMERA.distanceMin, d * k)
    }
    const b = projeter(d)
    // Décalage vertical du cadre : le centre de la boîte va au centre de la zone libre.
    const centrePx = ((1 - (b.min.y + b.max.y) / 2) / 2) * H
    const voulu = marges.haut + libreH / 2
    cam.setViewOffset(W, H, 0, centrePx - voulu, W, H)
    cam.near = 0.1
    cam.far = d + 60
    cam.updateProjectionMatrix()
    // Le brouillard commence juste derrière le groupe : le sol se fond dans le fond, sans horizon.
    if (scene.fog instanceof THREE.Fog) {
      scene.fog.near = d + 4
      scene.fog.far = d + 34
    }
  }, [camera, size, scene, marges.haut, marges.bas])
  return null
}

/** Donne à l'export vidéo l'accès à la scène (rendu image par image). */
function BrancheExport() {
  const get = useThree((s) => s.get)
  useLayoutEffect(() => {
    brancherScene(get)
    return () => brancherScene(null)
  }, [get])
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
  /** Place prise par l'interface en haut et en bas (px) : le groupe est cadré dans l'espace restant. */
  marges?: Marges
  /** Mode clip : la caméra suit la liste de plans du réalisateur, cadrée dans le rectangle 9:16. */
  realisation?: { tournage: Tournage; cadre: Cadre | null; surPrise?: (index: number) => void } | null
  /** Export vidéo en cours : pas de baisse automatique de qualité (les images sont lentes à dessein). */
  figee?: boolean
  children?: ReactNode
}

export function Studio({ qualite, surRalentissement, cleOmbres = '', marges = { haut: 0, bas: 0 }, realisation, figee = false, children }: PropsStudio) {
  const q = QUALITES[qualite]
  return (
    <Canvas
      shadows="soft"
      dpr={renduLogiciel() ? DPR_LOGICIEL : [1, Math.min(q.dpr, window.devicePixelRatio || 1)]}
      gl={{ antialias: q.antialias, toneMapping: THREE.NeutralToneMapping, powerPreference: 'high-performance' }}
      camera={{ fov: CAMERA.fov }}
    >
      {/* Sans limite de bascules : une page d'accueil fluide comptait comme une « bascule » et, au bout de
          quelques secondes, désactivait la surveillance avant que le groupe complet ne fasse ramer l'image. */}
      {!figee && <PerformanceMonitor onDecline={surRalentissement} />}
      <BrancheExport />
      <color attach="background" args={[NUIT]} />
      <fog attach="fog" args={[NUIT, 17, 48]} />
      {realisation ? <CameraRealisee {...realisation} /> : <CameraFixe marges={marges} />}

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
