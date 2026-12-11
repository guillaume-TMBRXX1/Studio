// Aperçu d'un modèle GLB fourni (prototype) : trois vues fixes + deux instants de l'animation.
import { useMemo, useEffect } from 'react'
import { useParams } from 'react-router-dom'
import { Html, useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { SceneStudio } from '../three/Studio'

const MODELES: Record<string, { nom: string; instrument: string; fichier: string; anime: string; neon: string }> = {
  nebule: { nom: 'Nébule', instrument: 'Guitare', fichier: '/modeles/nebule.glb', anime: '/modeles/nebule-anime.glb', neon: '#FF6A3D' },
}

const FOND = '#2A1F1B'
const HAUTEUR = 1.6
// Pièces lumineuses : on les fait briller avec leur propre couleur.
const LUMINEUX = /Eye_|Antenna_Tip|EarRing|Chest_Indicator|Face_Screen/

/** Prépare une copie du modèle : normales lisses, matière mate, pièces néon émissives, taille normalisée. */
function preparer(scene: THREE.Object3D) {
  const copie = scene.clone(true)
  // Le fichier est exporté « Z en haut » : on le redresse (Y en haut, face vers +Z).
  copie.rotation.x = -Math.PI / 2
  copie.updateMatrixWorld(true)
  copie.traverse((o) => {
    const m = o as THREE.Mesh
    if (!m.isMesh) return
    m.geometry = m.geometry.clone()
    m.geometry.computeVertexNormals()
    const c = m.geometry.getAttribute('color')
    const teinte = c ? new THREE.Color(c.getX(0), c.getY(0), c.getZ(0)) : new THREE.Color('#888')
    const brille = LUMINEUX.test(m.name) && !/Face_Screen/.test(m.name)
    m.material = new THREE.MeshStandardMaterial({
      vertexColors: !!c,
      roughness: /Face_Screen/.test(m.name) ? 0.25 : 0.6,
      metalness: 0.05,
      emissive: brille ? teinte : new THREE.Color(0),
      emissiveIntensity: brille ? 2.2 : 0,
    })
    m.castShadow = true
    m.receiveShadow = true
  })
  const boite = new THREE.Box3().setFromObject(copie)
  const h = boite.max.y - boite.min.y
  const s = HAUTEUR / h
  const g = new THREE.Group()
  copie.scale.setScalar(s)
  copie.position.set(-((boite.min.x + boite.max.x) / 2) * s, -boite.min.y * s, -((boite.min.z + boite.max.z) / 2) * s)
  g.add(copie)
  return { groupe: g, racine: copie }
}

function Vue({ url, ry, t }: { url: string; ry: number; t?: number }) {
  const { scene, animations } = useGLTF(url)
  const { groupe, racine } = useMemo(() => preparer(scene), [scene])
  useEffect(() => {
    if (t == null || !animations.length) return
    const mixer = new THREE.AnimationMixer(racine)
    mixer.clipAction(animations[0]).play()
    mixer.setTime(t)
  }, [racine, animations, t])
  return <primitive object={groupe} rotation={[0, ry, 0]} />
}

const VUES = [
  { nom: 'Face', ry: 0, anime: false },
  { nom: 'Trois-quarts', ry: -0.7, anime: false },
  { nom: 'Profil', ry: -Math.PI / 2, anime: false },
  { nom: 'En jeu · 0,5 s', ry: 0.3, anime: true, t: 0.5 },
  { nom: 'En jeu · 1,5 s', ry: 0.3, anime: true, t: 1.5 },
]

export function PageModele() {
  const { id } = useParams()
  const m = MODELES[id ?? 'nebule'] ?? MODELES.nebule
  const ecart = 1.3
  return (
    <div className="ecran" style={{ background: FOND }}>
      <SceneStudio couleur={FOND} lumiere={1.1} camera={{ position: [0, 1.3, 9.6], cible: [0, 0.8, 0], fov: 24 }}>
        {VUES.map((v, i) => (
          <group key={v.nom} position={[(i - 2) * ecart, 0, 0]}>
            <Vue url={v.anime ? m.anime : m.fichier} ry={v.ry} t={v.t} />
            <Html position={[0, 0, 0.3]} center>
              <div className="etiquette" style={{ transform: 'translateY(40px)', color: '#EDE3DA' }}>
                <span>{v.nom.toUpperCase()}</span>
              </div>
            </Html>
          </group>
        ))}
      </SceneStudio>
      <header className="planche-entete" style={{ color: '#F3EAE2' }}>
        <p className="surtitre" style={{ color: '#CDBFB4' }}>STUDIO · PROTOTYPE GLB</p>
        <h1>{m.nom}</h1>
        <p className="planche-accroche" style={{ color: m.neon }}>{m.instrument}</p>
      </header>
    </div>
  )
}
