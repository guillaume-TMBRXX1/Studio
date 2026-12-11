// Nébule, le guitariste robot : tête-écran, casque audio, antenne lumineuse,
// veste à capuche avec sangles, cargo, grosses baskets. Construit entièrement en code.
import { useMemo, type ReactNode } from 'react'
import * as THREE from 'three'
import { cubeMoelleux, deformer, texRelief } from './argile'

export const NEBULE = {
  neon: '#FF6A3D',
  neonClair: '#FF9A70',
  creme: '#E7D6CB',
  brun: '#3B2A25',
  noir: '#111111',
  veste: '#BE5230',
  vesteSombre: '#7E3320',
  semelle: '#F2EAE0',
}

export type PoseRobot = 'repos' | 'joue'
export type YeuxRobot = 'barres' | 'arcs'

// ————— Matières —————

function Plastique({ color, rugosite = 0.48 }: { color: string; rugosite?: number }) {
  return (
    <meshPhysicalMaterial color={color} roughness={rugosite} clearcoat={0.3} clearcoatRoughness={0.4} bumpMap={texRelief()} bumpScale={0.35} />
  )
}
function Toile({ color }: { color: string }) {
  return <meshPhysicalMaterial color={color} roughness={0.92} sheen={0.6} sheenRoughness={0.6} sheenColor="#ffd9c4" bumpMap={texRelief()} bumpScale={2.2} />
}
function Neon({ color = NEBULE.neonClair }: { color?: string }) {
  return <meshBasicMaterial color={color} toneMapped={false} />
}
function Ecran() {
  return <meshPhysicalMaterial color="#15110F" roughness={0.12} clearcoat={1} clearcoatRoughness={0.05} />
}

// Halo lumineux (remplace un post-traitement « bloom ») : sprite additif à dégradé radial.
let texHalo: THREE.Texture | null = null
function halo() {
  if (texHalo) return texHalo
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d')!
  const d = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  d.addColorStop(0, 'rgba(255,255,255,0.9)')
  d.addColorStop(0.25, 'rgba(255,255,255,0.35)')
  d.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = d
  g.fillRect(0, 0, 128, 128)
  texHalo = new THREE.CanvasTexture(c)
  return texHalo
}
function Halo({ position, taille = 0.25, color = NEBULE.neon, force = 0.8 }: { position: [number, number, number]; taille?: number; color?: string; force?: number }) {
  return (
    <sprite position={position} scale={[taille, taille, 1]}>
      <spriteMaterial map={halo()} color={color} opacity={force} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} transparent />
    </sprite>
  )
}

// ————— Outils géométriques —————

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
const HAUT = V(0, 1, 0)

/** Capsule tendue entre deux points. */
function Segment({ a, b, r, children }: { a: THREE.Vector3; b: THREE.Vector3; r: number; children: ReactNode }) {
  const d = b.clone().sub(a)
  const q = new THREE.Quaternion().setFromUnitVectors(HAUT, d.clone().normalize())
  const m = a.clone().add(b).multiplyScalar(0.5)
  return (
    <mesh position={m} quaternion={q} castShadow>
      <capsuleGeometry args={[r, Math.max(0.001, d.length()), 8, 20]} />
      {children}
    </mesh>
  )
}

/** Cinématique inverse à deux segments : position du coude. */
function coude(epaule: THREE.Vector3, cible: THREE.Vector3, l1: number, l2: number, pole: THREE.Vector3) {
  const dir = cible.clone().sub(epaule)
  const d = Math.min(dir.length(), l1 + l2 - 0.001)
  dir.normalize()
  const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d)
  const h = Math.sqrt(Math.max(0, l1 * l1 - a * a))
  const perp = pole.clone().sub(dir.clone().multiplyScalar(pole.dot(dir))).normalize()
  const main = epaule.clone().add(dir.clone().multiplyScalar(d))
  return { coude: epaule.clone().add(dir.multiplyScalar(a)).add(perp.multiplyScalar(h)), main }
}

function Bras({ epaule, cible, pole }: { epaule: THREE.Vector3; cible: THREE.Vector3; pole: THREE.Vector3 }) {
  const { coude: c, main } = coude(epaule, cible, 0.25, 0.23, pole)
  const avantBras = main.clone().sub(c).normalize()
  const poignet = main.clone().sub(avantBras.clone().multiplyScalar(0.075))
  const q = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), avantBras)
  return (
    <group>
      {/* Épaule bouffante de la veste */}
      <mesh position={epaule} castShadow>
        <sphereGeometry args={[0.105, 24, 18]} />
        <Toile color={NEBULE.veste} />
      </mesh>
      <Segment a={epaule} b={c} r={0.088}>
        <Toile color={NEBULE.veste} />
      </Segment>
      <Segment a={c} b={poignet} r={0.082}>
        <Toile color={NEBULE.veste} />
      </Segment>
      {/* Poignet côtelé sombre */}
      <mesh position={poignet} quaternion={q}>
        <torusGeometry args={[0.075, 0.026, 12, 28]} />
        <Toile color={NEBULE.brun} />
      </mesh>
      {/* Gant */}
      <mesh position={main} quaternion={q} scale={[1, 0.85, 1.05]} castShadow>
        <sphereGeometry args={[0.078, 24, 18]} />
        <Plastique color={NEBULE.creme} rugosite={0.7} />
      </mesh>
    </group>
  )
}

// ————— Tête —————

function Tete({ yeux }: { yeux: YeuxRobot }) {
  const coque = useMemo(() => cubeMoelleux(0.76, 0.56, 0.58, 0.34, 48), [])
  const ecran = useMemo(() => cubeMoelleux(0.6, 0.38, 0.08, 0.6, 32), [])
  const front = 0.29
  return (
    <group>
      <mesh geometry={coque} castShadow receiveShadow>
        <Plastique color={NEBULE.creme} />
      </mesh>
      {/* Liseré sombre autour de l'écran */}
      <mesh position={[0, -0.005, front - 0.02]} scale={[1.05, 1.08, 1]}>
        <primitive object={ecran} attach="geometry" />
        <Plastique color={NEBULE.brun} rugosite={0.6} />
      </mesh>
      <mesh geometry={ecran} position={[0, -0.005, front - 0.005]}>
        <Ecran />
      </mesh>
      {/* Yeux */}
      {yeux === 'barres'
        ? [-0.11, 0.11].map((x) => (
            <group key={x} position={[x, -0.005, front + 0.04]}>
              <mesh>
                <capsuleGeometry args={[0.024, 0.1, 6, 12]} />
                <Neon />
              </mesh>
              <Halo position={[0, 0, 0.02]} taille={0.3} force={0.55} />
            </group>
          ))
        : [-0.12, 0.12].map((x) => (
            <group key={x} position={[x, -0.035, front + 0.04]}>
              <mesh rotation={[0, 0, 0]}>
                <torusGeometry args={[0.055, 0.017, 10, 28, Math.PI]} />
                <Neon />
              </mesh>
              <Halo position={[0, 0.03, 0.02]} taille={0.3} force={0.5} />
            </group>
          ))}
      {/* Vis aux coins de la coque */}
      {[[-0.33, 0.2], [0.33, 0.2], [-0.33, -0.2], [0.33, -0.2]].map(([x, y], i) => (
        <mesh key={i} position={[x, y, front - 0.035]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.014, 0.014, 0.02, 12]} />
          <meshStandardMaterial color="#A89A90" roughness={0.4} metalness={0.5} />
        </mesh>
      ))}
      {/* Trappe arrière vissée */}
      <mesh position={[0, 0, -0.285]}>
        <boxGeometry args={[0.36, 0.24, 0.02]} />
        <Plastique color="#D9C6B9" rugosite={0.55} />
      </mesh>
      {[[-0.15, 0.09], [0.15, 0.09], [-0.15, -0.09], [0.15, -0.09]].map(([x, y], i) => (
        <mesh key={'t' + i} position={[x, y, -0.297]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.012, 0.012, 0.01, 10]} />
          <meshStandardMaterial color="#A89A90" roughness={0.4} metalness={0.5} />
        </mesh>
      ))}
      <mesh position={[0, -0.03, -0.297]}>
        <boxGeometry args={[0.12, 0.016, 0.01]} />
        <Neon />
      </mesh>
      {/* Grille d'aération sur le dessus */}
      {[-0.06, 0, 0.06].map((z) => (
        <mesh key={z} position={[-0.12, 0.281, z - 0.05]}>
          <boxGeometry args={[0.16, 0.012, 0.022]} />
          <meshStandardMaterial color={NEBULE.brun} roughness={0.7} />
        </mesh>
      ))}
      {/* Casque audio */}
      {[-1, 1].map((s) => (
        <group key={s} position={[s * 0.4, -0.01, 0]} rotation={[0, 0, (s * Math.PI) / 2]}>
          <mesh castShadow>
            <cylinderGeometry args={[0.15, 0.15, 0.09, 40]} />
            <Plastique color={NEBULE.brun} rugosite={0.55} />
          </mesh>
          <mesh position={[0, -s * 0.05, 0]}>
            <cylinderGeometry args={[0.12, 0.13, 0.03, 40]} />
            <Plastique color={NEBULE.creme} />
          </mesh>
          <mesh position={[0, -s * 0.068, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.085, 0.012, 10, 40]} />
            <Neon />
          </mesh>
          <mesh position={[0, -s * 0.066, 0]}>
            <cylinderGeometry args={[0.07, 0.07, 0.01, 32]} />
            <Ecran />
          </mesh>
          <Halo position={[0, -s * 0.1, 0]} taille={0.32} force={0.35} />
        </group>
      ))}
      {/* Arceau */}
      <mesh position={[0, 0.02, 0]} scale={[1, 0.78, 1]} castShadow>
        <torusGeometry args={[0.43, 0.032, 14, 60, Math.PI]} />
        <Plastique color={NEBULE.brun} rugosite={0.55} />
      </mesh>
      <mesh position={[0, 0.355, 0]} rotation={[0, 0, Math.PI / 2]}>
        <capsuleGeometry args={[0.04, 0.22, 8, 16]} />
        <Toile color={NEBULE.vesteSombre} />
      </mesh>
      {/* Antenne */}
      <group position={[0.2, 0.27, -0.06]} rotation={[0, 0, -0.22]}>
        <mesh position={[0, 0.02, 0]}>
          <cylinderGeometry args={[0.04, 0.05, 0.05, 20]} />
          <Plastique color={NEBULE.brun} />
        </mesh>
        <mesh position={[0, 0.14, 0]}>
          <cylinderGeometry args={[0.011, 0.011, 0.2, 10]} />
          <meshStandardMaterial color="#7A6A62" roughness={0.4} metalness={0.5} />
        </mesh>
        <mesh position={[0, 0.3, 0]}>
          <capsuleGeometry args={[0.022, 0.13, 6, 12]} />
          <Neon />
        </mesh>
        <Halo position={[0, 0.3, 0]} taille={0.42} force={0.6} />
      </group>
    </group>
  )
}

// ————— Corps —————

function Veste() {
  const tronc = useMemo(() => {
    const g = cubeMoelleux(0.58, 0.48, 0.42, 0.45, 48)
    deformer(g, 0.01, 7, 3)
    return g
  }, [])
  const front = 0.205
  return (
    <group position={[0, 0.86, 0]}>
      <mesh geometry={tronc} castShadow receiveShadow>
        <Toile color={NEBULE.veste} />
      </mesh>
      {/* Bas de veste côtelé */}
      <mesh position={[0, -0.22, 0]} scale={[1.05, 1, 0.78]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.25, 0.04, 12, 40]} />
        <Toile color={NEBULE.vesteSombre} />
      </mesh>
      {/* Capuche roulée autour du cou et tombant dans le dos */}
      <mesh position={[0, 0.22, -0.02]} rotation={[Math.PI / 2 + 0.15, 0, 0]} scale={[1.1, 1, 1]}>
        <torusGeometry args={[0.17, 0.075, 16, 40]} />
        <Toile color={NEBULE.veste} />
      </mesh>
      <mesh position={[0, 0.12, -0.2]} scale={[0.25, 0.17, 0.11]} castShadow>
        <sphereGeometry args={[1, 32, 24]} />
        <Toile color={NEBULE.veste} />
      </mesh>
      <mesh position={[0, 0.1, -0.215]} scale={[0.17, 0.1, 0.07]}>
        <sphereGeometry args={[1, 24, 16]} />
        <Toile color={NEBULE.vesteSombre} />
      </mesh>
      {/* Fermeture éclair */}
      <mesh position={[0, -0.02, front + 0.004]}>
        <boxGeometry args={[0.018, 0.4, 0.01]} />
        <meshStandardMaterial color={NEBULE.brun} roughness={0.6} />
      </mesh>
      <mesh position={[0.012, 0.14, front + 0.014]}>
        <boxGeometry args={[0.022, 0.05, 0.012]} />
        <meshStandardMaterial color="#B8A79C" roughness={0.35} metalness={0.6} />
      </mesh>
      {/* Poches de poitrine à rabat */}
      {[-0.15, 0.15].map((x) => (
        <group key={x} position={[x, 0.02, front - 0.005]}>
          <mesh>
            <boxGeometry args={[0.13, 0.12, 0.03]} />
            <Toile color={NEBULE.vesteSombre} />
          </mesh>
          <mesh position={[0, 0.055, 0.012]}>
            <boxGeometry args={[0.14, 0.04, 0.03]} />
            <Toile color={NEBULE.veste} />
          </mesh>
        </group>
      ))}
      {/* Sangle de poitrine et boucle lumineuse */}
      <mesh position={[0, 0.1, front + 0.008]}>
        <boxGeometry args={[0.5, 0.035, 0.014]} />
        <Toile color={NEBULE.brun} />
      </mesh>
      <mesh position={[-0.08, 0.1, front + 0.02]}>
        <boxGeometry args={[0.06, 0.05, 0.012]} />
        <Neon color={NEBULE.neon} />
      </mesh>
      {/* Écusson sur la manche gauche du torse */}
      <mesh position={[0.29, 0.05, 0.02]} rotation={[0, Math.PI / 2, 0]}>
        <circleGeometry args={[0.05, 24]} />
        <meshStandardMaterial color={NEBULE.brun} roughness={0.8} />
      </mesh>
    </group>
  )
}

function Jambe({ x, pied }: { x: number; pied: [number, number] }) {
  const haut = V(x, 0.6, 0)
  const bas = V(pied[0], 0.2, pied[1])
  const semelle = useMemo(() => cubeMoelleux(0.21, 0.07, 0.34, 0.5, 24), [])
  const tige = useMemo(() => cubeMoelleux(0.19, 0.13, 0.28, 0.6, 24), [])
  const s = Math.sign(x)
  return (
    <group>
      <Segment a={haut} b={bas} r={0.115}>
        <Toile color={NEBULE.brun} />
      </Segment>
      {/* Poche cargo */}
      <mesh position={[x + s * 0.11, 0.42, 0]} rotation={[0, 0, 0]}>
        <boxGeometry args={[0.03, 0.12, 0.12]} />
        <Toile color="#4A3630" />
      </mesh>
      {/* Genouillère */}
      <mesh position={[pied[0] * 0.5 + x * 0.5, 0.38, 0.1 + pied[1] * 0.4]} scale={[0.075, 0.055, 0.025]}>
        <sphereGeometry args={[1, 20, 14]} />
        <Plastique color="#6A5048" rugosite={0.6} />
      </mesh>
      {/* Bas de pantalon resserré */}
      <mesh position={[pied[0], 0.2, pied[1]]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.1, 0.035, 12, 28]} />
        <Toile color="#2C1F1B" />
      </mesh>
      {/* Basket */}
      <group position={[pied[0], 0, pied[1] + 0.04]}>
        <mesh geometry={semelle} position={[0, 0.035, 0]} castShadow receiveShadow>
          <Plastique color={NEBULE.semelle} rugosite={0.75} />
        </mesh>
        <mesh geometry={tige} position={[0, 0.12, -0.02]} castShadow>
          <Toile color={NEBULE.creme} />
        </mesh>
        <mesh position={[0, 0.1, 0.13]} scale={[0.09, 0.06, 0.06]}>
          <sphereGeometry args={[1, 20, 14]} />
          <Plastique color={NEBULE.semelle} rugosite={0.7} />
        </mesh>
        {[0.02, 0.07, 0.12].map((z) => (
          <mesh key={z} position={[0, 0.188, z - 0.06]} rotation={[0.25, 0, 0]}>
            <boxGeometry args={[0.1, 0.012, 0.016]} />
            <meshStandardMaterial color={NEBULE.brun} roughness={0.7} />
          </mesh>
        ))}
        {/* Bande lumineuse latérale */}
        <mesh position={[s * 0.106, 0.04, 0]}>
          <boxGeometry args={[0.006, 0.014, 0.22]} />
          <Neon />
        </mesh>
        <mesh position={[0, 0.072, 0]}>
          <boxGeometry args={[0.214, 0.012, 0.336]} />
          <meshStandardMaterial color={NEBULE.brun} roughness={0.8} />
        </mesh>
      </group>
    </group>
  )
}

// ————— Guitare —————

const GUITARE = { position: V(-0.06, 0.68, 0.275), angle: 0.42, echelle: 1.22 }
/** Point local de la guitare → repère du personnage. */
function surGuitare(x: number, y: number, z: number) {
  const { position, angle, echelle } = GUITARE
  return V(x * echelle, y * echelle, z * echelle).applyAxisAngle(V(0, 0, 1), angle).add(position)
}

function Guitare() {
  return (
    <group position={GUITARE.position} rotation={[0, 0, GUITARE.angle]} scale={GUITARE.echelle}>
      {/* Caisse : deux lobes fondus */}
      {[[-0.08, 0, 0.17], [0.1, 0.01, 0.13]].map(([x, y, r], i) => (
        <mesh key={i} position={[x, y, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[r, r, 0.07, 48]} />
          <Plastique color={NEBULE.semelle} rugosite={0.35} />
        </mesh>
      ))}
      {/* Plaque de protection */}
      <mesh position={[0.0, -0.04, 0.037]} rotation={[Math.PI / 2, 0, 0]} scale={[1.1, 1, 0.8]}>
        <cylinderGeometry args={[0.12, 0.12, 0.006, 40]} />
        <Plastique color={NEBULE.neon} rugosite={0.3} />
      </mesh>
      {/* Micros et chevalet */}
      {[-0.02, 0.07].map((x) => (
        <mesh key={x} position={[x, 0, 0.042]}>
          <boxGeometry args={[0.035, 0.1, 0.012]} />
          <meshStandardMaterial color={NEBULE.noir} roughness={0.4} />
        </mesh>
      ))}
      <mesh position={[-0.12, 0, 0.042]}>
        <boxGeometry args={[0.03, 0.1, 0.014]} />
        <meshStandardMaterial color="#B8A79C" roughness={0.3} metalness={0.6} />
      </mesh>
      {/* Boutons */}
      {[[-0.16, -0.09], [-0.1, -0.12]].map(([x, y], i) => (
        <mesh key={i} position={[x, y, 0.045]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.016, 0.016, 0.02, 16]} />
          <meshStandardMaterial color={NEBULE.brun} roughness={0.5} />
        </mesh>
      ))}
      {/* Manche */}
      <mesh position={[0.45, 0.012, 0.01]} castShadow>
        <boxGeometry args={[0.6, 0.055, 0.035]} />
        <Plastique color="#6B4A3A" rugosite={0.5} />
      </mesh>
      {[0.25, 0.33, 0.41, 0.49, 0.57, 0.65].map((x) => (
        <mesh key={x} position={[x, 0.012, 0.029]}>
          <boxGeometry args={[0.005, 0.055, 0.004]} />
          <meshStandardMaterial color="#C8B8AE" roughness={0.3} metalness={0.6} />
        </mesh>
      ))}
      {/* Tête de manche et mécaniques */}
      <mesh position={[0.8, 0.03, 0.005]} rotation={[0, 0, 0.12]} castShadow>
        <boxGeometry args={[0.13, 0.09, 0.03]} />
        <Plastique color={NEBULE.semelle} rugosite={0.35} />
      </mesh>
      {[0.76, 0.8, 0.84].map((x) => (
        <mesh key={x} position={[x, 0.085, 0]} rotation={[0, 0, 0]}>
          <cylinderGeometry args={[0.01, 0.01, 0.04, 8]} />
          <meshStandardMaterial color="#B8A79C" roughness={0.3} metalness={0.6} />
        </mesh>
      ))}
      {/* Cordes */}
      {[-0.016, -0.005, 0.005, 0.016].map((y) => (
        <mesh key={y} position={[0.32, y + 0.012, 0.034]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.0018, 0.0018, 0.9, 4]} />
          <meshStandardMaterial color="#E9DDD4" roughness={0.3} metalness={0.7} />
        </mesh>
      ))}
    </group>
  )
}

function Sangle() {
  const geo = useMemo(() => {
    const c = new THREE.CatmullRomCurve3([
      surGuitare(-0.25, 0, -0.01),
      V(-0.3, 0.86, 0.05),
      V(-0.22, 1.08, -0.16),
      V(0.12, 1.12, -0.14),
      V(0.27, 1.02, 0.12),
      surGuitare(0.2, 0.04, -0.01),
    ])
    return new THREE.TubeGeometry(c, 60, 0.016, 8, false)
  }, [])
  return (
    <mesh geometry={geo} castShadow>
      <Toile color={NEBULE.brun} />
    </mesh>
  )
}

// ————— Personnage complet —————

export function Nebule({ pose = 'repos', yeux }: { pose?: PoseRobot; yeux?: YeuxRobot }) {
  const joue = pose === 'joue'
  const epauleD = V(-0.3, 0.98, 0)
  const epauleG = V(0.3, 0.98, 0)
  const mainD = joue ? surGuitare(-0.05, 0.03, 0.06) : V(-0.42, 0.62, 0.06)
  const mainG = joue ? surGuitare(0.48, 0.0, 0.07) : V(0.42, 0.62, 0.06)
  return (
    <group>
      <Jambe x={-0.13} pied={joue ? [-0.18, 0.03] : [-0.14, 0]} />
      <Jambe x={0.13} pied={joue ? [0.18, -0.02] : [0.14, 0]} />
      {/* Ceinture */}
      <mesh position={[0, 0.63, 0]} scale={[1, 1, 0.8]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.235, 0.03, 10, 40]} />
        <meshStandardMaterial color={NEBULE.noir} roughness={0.6} />
      </mesh>
      <Veste />
      {/* Cou */}
      <mesh position={[0, 1.12, 0]}>
        <cylinderGeometry args={[0.07, 0.08, 0.08, 20]} />
        <Plastique color={NEBULE.brun} />
      </mesh>
      <group position={[0, 1.42, 0.01]} rotation={joue ? [0.12, -0.12, 0.08] : [0, 0, 0]}>
        <Tete yeux={yeux ?? (joue ? 'arcs' : 'barres')} />
      </group>
      <Bras epaule={epauleD} cible={mainD} pole={joue ? V(-0.6, -0.7, -0.4) : V(-0.5, 0, -1)} />
      <Bras epaule={epauleG} cible={mainG} pole={joue ? V(0.4, -1, 0.2) : V(0.5, 0, -1)} />
      {joue && (
        <>
          <Guitare />
          <Sangle />
        </>
      )}
    </group>
  )
}
