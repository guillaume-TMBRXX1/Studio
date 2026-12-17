// Les six robots musiciens (Sonny, le trompettiste, ne monte sur scène que pour la trompette) : un même « squelette » de robot,
// décliné par palette, gabarit, forme de tête, tenue, yeux, antenne et instrument.
import { createContext, Suspense, useContext, useMemo, type ReactNode } from 'react'
import * as THREE from 'three'
import { cubeMoelleux, deformer, texRelief, texRayures } from './argile'
import { Fusion } from './Fusion'
import { BOITE_808, BOUTON_FILTRE, BRAS, LEVRES, LONG_TROMPETTE, CLAVIER as MESURES_CLAVIER, EPAULE_D, EPAULE_G, INSTRUMENT_DU_ROBOT, KIT as MESURES_KIT, MOLETTE_808, pad, PADS, PIED_MICRO, PLATINES, postureDe, touche808, T_BASSE as P_BASSE, T_GUITARE as P_GUITARE, type Porte, type Vec } from './postures'
import { orienterBras, type Orientation, type RefsBras } from './rig'
import { BatterieModele, objetModele, PianoModele, TrompetteModele } from './modeles'

// ————— Définitions —————

export interface Palette {
  neon: string
  neonClair: string
  coque: string // coque de la tête
  creme: string // gants, genouillères claires, semelles
  brun: string // casque, liserés
  noir: string
  veste: string
  vesteSombre: string
  capuche: string
  pantalon: string
  pantalonRaye?: string // seconde couleur si le pantalon est rayé
  manche?: string
}

export type PoseRobot = 'repos' | 'joue'
export type YeuxRobot = 'barres' | 'arcs' | 'lunettes' | 'chevrons'
export type Instrument = 'guitare' | 'basse' | 'clavier' | 'batterie' | 'micro'
export type Tenue = 'blouson' | 'sweat' | 'bomber' | 'gilet' | 'manteau'

export interface DefRobot {
  id: string
  numero: string
  nom: string
  role: string
  c: Palette
  instrument: Instrument
  tenue: Tenue
  yeux: { repos: YeuxRobot; joue: YeuxRobot }
  tete: [number, number, number, number] // largeur, hauteur, profondeur, rondeur
  gabarit: [number, number, number] // échelle x, y, z du personnage
  antenne: { x: number; angle: number; long: number }
  notes: { forme: string; tenue: string; details: string }
}

const SEMELLE = '#F2EAE0'

export const ROBOTS: DefRobot[] = [
  {
    id: 'rico', numero: '01', nom: 'Rico', role: 'Guitare',
    c: {
      neon: '#FF6A3D', neonClair: '#FF9A70', coque: '#E7D6CB', creme: '#E7D6CB', brun: '#3B2A25', noir: '#111111',
      veste: '#BE5230', vesteSombre: '#7E3320', capuche: '#BE5230', pantalon: '#3B2A25',
    },
    instrument: 'guitare', tenue: 'blouson', yeux: { repos: 'barres', joue: 'arcs' },
    tete: [0.76, 0.56, 0.58, 0.34], gabarit: [1, 1, 1], antenne: { x: 0.2, angle: -0.22, long: 1 },
    notes: {
      forme: 'Gabarit standard, tête-écran rectangulaire',
      tenue: 'Blouson à capuche, poches à rabat, sangle de poitrine',
      details: 'Yeux en barres, casque à anneaux néon, guitare électrique crème',
    },
  },
  {
    id: 'bruno', numero: '02', nom: 'Bruno', role: 'Basse',
    c: {
      neon: '#FFC300', neonClair: '#FFD54D', coque: '#D7C7AB', creme: '#D7C7AB', brun: '#424242', noir: '#0E0E0E',
      veste: '#C99A1C', vesteSombre: '#2B2B2B', capuche: '#C99A1C', pantalon: '#2E2E2E', manche: '#2B2B2B',
    },
    instrument: 'basse', tenue: 'sweat', yeux: { repos: 'barres', joue: 'barres' },
    tete: [0.84, 0.58, 0.6, 0.26], gabarit: [1.12, 1.0, 1.1], antenne: { x: -0.24, angle: 0.18, long: 0.85 },
    notes: {
      forme: 'Le plus massif : épaules larges, tête plus carrée',
      tenue: 'Sweat moutarde à grosse capuche, manches noires, poche kangourou',
      details: 'Écusson « X » lumineux, casque jaune, basse jaune',
    },
  },
  {
    id: 'teddy', numero: '03', nom: 'Teddy', role: 'Claviers',
    c: {
      neon: '#B245FF', neonClair: '#CD85FF', coque: '#F2E6FF', creme: '#E9DDF5', brun: '#211D1B', noir: '#0E0B14',
      veste: '#3A2756', vesteSombre: '#241836', capuche: '#CDBEE0', pantalon: '#3A2756', pantalonRaye: '#D9CCEA',
    },
    instrument: 'clavier', tenue: 'bomber', yeux: { repos: 'lunettes', joue: 'lunettes' },
    tete: [0.78, 0.48, 0.56, 0.36], gabarit: [0.95, 0.93, 0.95], antenne: { x: 0, angle: 0, long: 0.7 },
    notes: {
      forme: 'Le plus petit, tête plus plate',
      tenue: 'Bomber violet à col lavande, pantalon rayé',
      details: 'Yeux en lunettes carrées, casque violet, clavier lumineux',
    },
  },
  {
    id: 'tito', numero: '04', nom: 'Tito', role: 'Batterie',
    c: {
      neon: '#FF8A00', neonClair: '#FFB040', coque: '#E6D1BB', creme: '#E6D1BB', brun: '#43312A', noir: '#0D0D0D',
      veste: '#9A6A44', vesteSombre: '#5A3B28', capuche: '#9A6A44', pantalon: '#43312A',
    },
    instrument: 'batterie', tenue: 'gilet', yeux: { repos: 'arcs', joue: 'arcs' },
    tete: [0.76, 0.56, 0.58, 0.4], gabarit: [1.04, 0.97, 1.04], antenne: { x: 0.22, angle: -0.35, long: 1.1 },
    notes: {
      forme: 'Trapu, toujours souriant',
      tenue: 'Veste caramel, bretelles croisées à boucles ambre',
      details: 'Yeux en arcs, batterie à grosse caisse lumineuse',
    },
  },
  {
    id: 'nola', numero: '05', nom: 'Nola', role: 'Chant',
    c: {
      neon: '#00D1C1', neonClair: '#5CEBDF', coque: '#EBE1D5', creme: '#EBE1D5', brun: '#2E3A3A', noir: '#0B0F0F',
      veste: '#E2D5C4', vesteSombre: '#2E3A3A', capuche: '#E2D5C4', pantalon: '#2E3A3A',
    },
    instrument: 'micro', tenue: 'manteau', yeux: { repos: 'chevrons', joue: 'chevrons' },
    tete: [0.72, 0.56, 0.56, 0.44], gabarit: [0.95, 1.09, 0.95], antenne: { x: -0.16, angle: 0.12, long: 0.6 },
    notes: {
      forme: 'Le plus grand et le plus fin, tête plus arrondie',
      tenue: 'Long manteau crème, revers sombres, boutons turquoise',
      details: 'Yeux en chevrons, casque turquoise, micro sur pied',
    },
  },
  {
    id: 'sonny', numero: '06', nom: 'Sonny', role: 'Trompette',
    c: {
      neon: '#E8A33C', neonClair: '#F5C46E', coque: '#E9DCCB', creme: '#E9DCCB', brun: '#4A3A2E', noir: '#0F0D0B',
      veste: '#E6D6BC', vesteSombre: '#4A3A2E', capuche: '#E6D6BC', pantalon: '#1E1C1B',
    },
    instrument: 'guitare', tenue: 'gilet', yeux: { repos: 'lunettes', joue: 'lunettes' },
    tete: [0.76, 0.54, 0.58, 0.42], gabarit: [1.02, 0.98, 1.02], antenne: { x: -0.2, angle: 0.25, long: 0.7 },
    notes: {
      forme: 'Le doyen du groupe, trapu, tête ronde',
      tenue: 'Débardeur crème, pantalon noir',
      details: 'Lunettes noires, trompette dorée ; il remplace Rico sur les boucles de cuivres',
    },
  },
]

const Ctx = createContext<Palette>(ROBOTS[0].c)
const usePal = () => useContext(Ctx)

/**
 * Matières « riches » (vernis, velours : plus belles mais coûteuses) ou « simples » (téléphone).
 * Fourni par la scène selon le niveau de qualité.
 */
export const MatieresRiches = createContext(true)

// ————— Matières —————

function Plastique({ color, rugosite = 0.48 }: { color: string; rugosite?: number }) {
  if (!useContext(MatieresRiches)) return <meshStandardMaterial color={color} roughness={rugosite * 0.85} bumpMap={texRelief()} bumpScale={0.35} />
  return <meshPhysicalMaterial color={color} roughness={rugosite} clearcoat={0.3} clearcoatRoughness={0.4} bumpMap={texRelief()} bumpScale={0.35} />
}
function Toile({ color, map }: { color: string; map?: THREE.Texture }) {
  if (!useContext(MatieresRiches)) return <meshStandardMaterial color={map ? '#ffffff' : color} map={map} roughness={0.95} bumpMap={texRelief()} bumpScale={2.2} />
  return <meshPhysicalMaterial color={map ? '#ffffff' : color} map={map} roughness={0.92} sheen={0.6} sheenRoughness={0.6} sheenColor="#ffe6d8" bumpMap={texRelief()} bumpScale={2.2} />
}
function Neon({ color }: { color?: string }) {
  const c = usePal()
  return <meshBasicMaterial color={color ?? c.neonClair} toneMapped={false} />
}
function Ecran() {
  if (!useContext(MatieresRiches)) return <meshStandardMaterial color="#15110F" roughness={0.12} metalness={0.2} />
  return <meshPhysicalMaterial color="#15110F" roughness={0.12} clearcoat={1} clearcoatRoughness={0.05} />
}
function Metal() {
  return <meshStandardMaterial color="#B8ABA2" roughness={0.35} metalness={0.6} />
}

let texHalo: THREE.Texture | null = null
function halo() {
  if (texHalo) return texHalo
  const cv = document.createElement('canvas')
  cv.width = cv.height = 128
  const g = cv.getContext('2d')!
  const d = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  d.addColorStop(0, 'rgba(255,255,255,0.9)')
  d.addColorStop(0.25, 'rgba(255,255,255,0.35)')
  d.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = d
  g.fillRect(0, 0, 128, 128)
  texHalo = new THREE.CanvasTexture(cv)
  return texHalo
}
function Halo({ position, taille = 0.25, force = 0.8 }: { position: [number, number, number]; taille?: number; force?: number }) {
  const c = usePal()
  return (
    <sprite position={position} scale={[taille, taille, 1]}>
      <spriteMaterial map={halo()} color={c.neon} opacity={force} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} transparent />
    </sprite>
  )
}

// ————— Outils —————

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
const HAUT = V(0, 1, 0)

function Segment({ a, b, r, children }: { a: THREE.Vector3; b: THREE.Vector3; r: number; children: ReactNode }) {
  const d = b.clone().sub(a)
  const q = new THREE.Quaternion().setFromUnitVectors(HAUT, d.clone().normalize())
  return (
    <mesh position={a.clone().add(b).multiplyScalar(0.5)} quaternion={q} castShadow>
      <capsuleGeometry args={[r, Math.max(0.001, d.length()), 8, 20]} />
      {children}
    </mesh>
  )
}

const VV = (v: Vec) => V(v[0], v[1], v[2])

/** Repère d'un instrument tenu (guitare, basse) : point local → repère du personnage. */
interface Tenu { position: THREE.Vector3; angle: number; echelle: number }
const tenu = (p: Porte): Tenu => ({ position: VV(p.position), angle: p.angle, echelle: p.echelle })
function sur(t: Tenu, x: number, y: number, z: number) {
  return V(x * t.echelle, y * t.echelle, z * t.echelle).applyAxisAngle(V(0, 0, 1), t.angle).add(t.position)
}
const T_GUITARE = tenu(P_GUITARE)
const T_BASSE = tenu(P_BASSE)

// ————— Bras —————

/**
 * Bras articulé : trois pivots emboîtés (épaule, coude, main). Chaque segment est fusionné à part,
 * pour rester animable. La pose de départ vient de `depart` ; le metteur en scène la change ensuite.
 */
function Bras({ epaule, depart, refs, cache = false, children }: { epaule: THREE.Vector3; depart: Orientation; refs?: RefsBras; cache?: boolean; children?: ReactNode }) {
  const c = usePal()
  const manche = c.manche ?? c.veste
  const finAvantBras = BRAS.bas - BRAS.poignet
  return (
    <group position={epaule} quaternion={depart.haut} ref={(o) => void (refs && (refs.haut = o))}>
      {!cache && (
        <Fusion>
          <mesh castShadow>
            <sphereGeometry args={[0.105, 24, 18]} />
            <Toile color={manche} />
          </mesh>
          <Segment a={V(0, 0, 0)} b={V(0, -BRAS.haut, 0)} r={0.088}>
            <Toile color={manche} />
          </Segment>
        </Fusion>
      )}
      <group position={[0, -BRAS.haut, 0]} quaternion={depart.bas} ref={(o) => void (refs && (refs.bas = o))}>
        {!cache && (
          <Fusion>
            <Segment a={V(0, 0, 0)} b={V(0, -finAvantBras, 0)} r={0.082}>
              <Toile color={manche} />
            </Segment>
            <mesh position={[0, -finAvantBras, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.075, 0.026, 12, 28]} />
              <Toile color={c.vesteSombre} />
            </mesh>
          </Fusion>
        )}
        <group position={[0, -BRAS.bas, 0]} quaternion={depart.main} ref={(o) => void (refs && (refs.main = o))}>
          <Fusion>
            {!cache && (
              <mesh scale={[1, 0.85, 1.05]} castShadow>
                <sphereGeometry args={[0.078, 24, 18]} />
                <Plastique color={c.creme} rugosite={0.7} />
              </mesh>
            )}
            {children}
          </Fusion>
        </group>
      </group>
    </group>
  )
}

// ————— Tête —————

function Yeux({ type, front, h }: { type: YeuxRobot; front: number; h: number }) {
  const z = front + 0.04
  if (type === 'barres')
    return (
      <>
        {[-0.11, 0.11].map((x) => (
          <group key={x} position={[x, -0.005, z]}>
            <mesh>
              <capsuleGeometry args={[0.024, h * 0.18, 6, 12]} />
              <Neon />
            </mesh>
            <Halo position={[0, 0, 0.02]} taille={0.3} force={0.55} />
          </group>
        ))}
      </>
    )
  if (type === 'arcs')
    return (
      <>
        {[-0.12, 0.12].map((x) => (
          <group key={x} position={[x, -0.035, z]}>
            <mesh>
              <torusGeometry args={[0.055, 0.017, 10, 28, Math.PI]} />
              <Neon />
            </mesh>
            <Halo position={[0, 0.03, 0.02]} taille={0.3} force={0.5} />
          </group>
        ))}
      </>
    )
  if (type === 'chevrons')
    return (
      <>
        {[-0.12, 0.12].map((x) => (
          <group key={x} position={[x, -0.01, z]}>
            {[-1, 1].map((s) => (
              <mesh key={s} position={[s * 0.028, 0, 0]} rotation={[0, 0, s * 0.85]}>
                <capsuleGeometry args={[0.015, 0.06, 6, 10]} />
                <Neon />
              </mesh>
            ))}
            <Halo position={[0, 0, 0.02]} taille={0.28} force={0.5} />
          </group>
        ))}
      </>
    )
  // Lunettes : deux carrés arrondis lumineux reliés par un pont
  return (
    <>
      {[-0.12, 0.12].map((x) => (
        <group key={x} position={[x, -0.005, z]}>
          {[
            [0, 0.05, 0.11, 0.018],
            [0, -0.05, 0.11, 0.018],
            [-0.05, 0, 0.018, 0.11],
            [0.05, 0, 0.018, 0.11],
          ].map(([px, py, w, hh], i) => (
            <mesh key={i} position={[px, py, 0]}>
              <boxGeometry args={[w, hh, 0.012]} />
              <Neon />
            </mesh>
          ))}
          <Halo position={[0, 0, 0.02]} taille={0.32} force={0.55} />
        </group>
      ))}
      <mesh position={[0, 0.02, z]}>
        <boxGeometry args={[0.13, 0.016, 0.012]} />
        <Neon />
      </mesh>
    </>
  )
}

/**
 * Pièces animées d'un robot, remplies au montage. Le metteur en scène (src/director) les déplace
 * à chaque image sans repasser par React.
 */
/** Modèle importé qui remplace le robot dessiné en code (src/characters/modeles.tsx). */
export interface HabillageRobot {
  /** Personnage (placé dans le groupe du corps). */
  corps: ReactNode
  /** Instrument porté qui remplace la guitare ou la basse dessinée en code. */
  porte?: ReactNode
  /** Avancée de l'instrument porté (le modèle est plus épais que le robot en code) ; les mains suivent. */
  avancePorte?: number
}

export interface RefsRobot {
  /** Tout le personnage sauf les instruments posés au sol : rebond, écrasement, balancement. */
  corps?: THREE.Group | null
  /** Pivot au niveau du cou. */
  tete?: THREE.Group | null
  /** Bras articulés (droite = côté x négatif). */
  brasD?: RefsBras
  brasG?: RefsBras
  /** Pivot de l'instrument porté (guitare, basse) : il peut se lever ou s'abaisser. */
  porte?: THREE.Group | null
  /** Yeux : la hauteur sert aux clignements ; deux expressions (au repos / en train de jouer). */
  paupieres?: THREE.Group | null
  yeuxRepos?: THREE.Group | null
  yeuxJoue?: THREE.Group | null
  /** Instruments posés au sol : ils grandissent quand le musicien change d'instrument. */
  sol?: THREE.Group | null
  /** Platines : disque droit (scratch) et disque gauche. */
  disques?: (THREE.Group | null)[]
  /** Pad de samples : les 16 pads, qui s'allument quand on les frappe. */
  pads?: THREE.Mesh[]
  /** Boîte à rythmes 808 : les 16 touches de pas (lumineuses) et la molette de hauteur. */
  touches808?: THREE.Mesh[]
  molette?: THREE.Group | null
  /** Orgue : pavillons du haut-parleur tournant (ils tournent pendant le jeu). */
  rotor?: THREE.Group | null
}

function Tete({ def, yeux, refs }: { def: DefRobot; yeux: YeuxRobot | { repos: YeuxRobot; joue: YeuxRobot }; refs?: RefsRobot }) {
  const c = def.c
  const [l, h, p, r] = def.tete
  const coque = useMemo(() => cubeMoelleux(l, h, p, r, 48), [l, h, p, r])
  const ecran = useMemo(() => cubeMoelleux(l * 0.79, h * 0.68, 0.08, 0.6, 32), [l, h])
  const front = p / 2
  const xc = l / 2 + 0.02
  const { x: ax, angle, long } = def.antenne
  return (
    <group>
      <mesh geometry={coque} castShadow receiveShadow>
        <Plastique color={c.coque} />
      </mesh>
      <mesh geometry={ecran} position={[0, -0.005, front - 0.02]} scale={[1.05, 1.08, 1]}>
        <Plastique color={c.brun} rugosite={0.6} />
      </mesh>
      <mesh geometry={ecran} position={[0, -0.005, front - 0.005]}>
        <Ecran />
      </mesh>
      {/* Yeux exclus de la fusion : ils clignent et changent d'expression. */}
      <group ref={(o) => void (refs && (refs.paupieres = o))} position={[0, -0.015, 0]} userData={{ horsFusion: true }}>
        <group position={[0, 0.015, 0]}>
          {typeof yeux === 'string' ? (
            <Yeux type={yeux} front={front} h={h} />
          ) : (
            <>
              <group ref={(o) => void (refs && (refs.yeuxRepos = o))}>
                <Yeux type={yeux.repos} front={front} h={h} />
              </group>
              <group ref={(o) => void (refs && (refs.yeuxJoue = o))} visible={false}>
                <Yeux type={yeux.joue} front={front} h={h} />
              </group>
            </>
          )}
        </group>
      </group>
      {[[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([sx, sy], i) => (
        <mesh key={i} position={[sx * (l / 2 - 0.05), sy * (h / 2 - 0.08), front - 0.035]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.014, 0.014, 0.02, 12]} />
          <Metal />
        </mesh>
      ))}
      {/* Trappe arrière vissée */}
      <mesh position={[0, 0, -front + 0.005]}>
        <boxGeometry args={[l * 0.47, h * 0.43, 0.02]} />
        <Plastique color={c.coque} rugosite={0.65} />
      </mesh>
      {[[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([sx, sy], i) => (
        <mesh key={'t' + i} position={[sx * l * 0.2, sy * h * 0.16, -front - 0.007]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.012, 0.012, 0.01, 10]} />
          <Metal />
        </mesh>
      ))}
      <mesh position={[0, -0.03, -front - 0.007]}>
        <boxGeometry args={[0.12, 0.016, 0.01]} />
        <Neon />
      </mesh>
      {[-0.06, 0, 0.06].map((z) => (
        <mesh key={z} position={[-l * 0.16, h / 2 + 0.001, z - 0.05]}>
          <boxGeometry args={[0.16, 0.012, 0.022]} />
          <meshStandardMaterial color={c.brun} roughness={0.7} />
        </mesh>
      ))}
      {/* Casque audio */}
      {[-1, 1].map((s) => (
        <group key={s} position={[s * xc, -0.01, 0]} rotation={[0, 0, (s * Math.PI) / 2]}>
          <mesh castShadow>
            <cylinderGeometry args={[0.15, 0.15, 0.09, 40]} />
            <Plastique color={c.brun} rugosite={0.55} />
          </mesh>
          <mesh position={[0, -s * 0.05, 0]}>
            <cylinderGeometry args={[0.12, 0.13, 0.03, 40]} />
            <Plastique color={c.coque} />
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
      <mesh position={[0, 0.02, 0]} scale={[1, (h / 2 + 0.06) / (xc + 0.01), 1]} castShadow>
        <torusGeometry args={[xc + 0.01, 0.032, 14, 60, Math.PI]} />
        <Plastique color={c.brun} rugosite={0.55} />
      </mesh>
      <mesh position={[0, h / 2 + 0.075, 0]} rotation={[0, 0, Math.PI / 2]}>
        <capsuleGeometry args={[0.04, 0.22, 8, 16]} />
        <Toile color={c.vesteSombre} />
      </mesh>
      {/* Antenne */}
      <group position={[ax, h / 2 - 0.01, -0.08]} rotation={[0, 0, angle]}>
        <mesh position={[0, 0.02, 0]}>
          <cylinderGeometry args={[0.04, 0.05, 0.05, 20]} />
          <Plastique color={c.brun} />
        </mesh>
        <mesh position={[0, 0.04 + 0.1 * long, 0]}>
          <cylinderGeometry args={[0.011, 0.011, 0.2 * long, 10]} />
          <Metal />
        </mesh>
        <mesh position={[0, 0.1 + 0.2 * long, 0]}>
          <capsuleGeometry args={[0.022, 0.12, 6, 12]} />
          <Neon />
        </mesh>
        <Halo position={[0, 0.1 + 0.2 * long, 0]} taille={0.42} force={0.6} />
      </group>
    </group>
  )
}

// ————— Tenues —————

function Torse({ tenue }: { tenue: Tenue }) {
  const c = usePal()
  const tronc = useMemo(() => {
    const g = cubeMoelleux(0.58, 0.48, 0.42, 0.45, 48)
    deformer(g, 0.01, 7, 3)
    return g
  }, [])
  const front = 0.205
  return (
    <group position={[0, 0.86, 0]}>
      <mesh geometry={tronc} castShadow receiveShadow>
        <Toile color={c.veste} />
      </mesh>
      <mesh position={[0, -0.22, 0]} scale={[1.05, 1, 0.78]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.25, 0.04, 12, 40]} />
        <Toile color={c.vesteSombre} />
      </mesh>
      {/* Col / capuche */}
      <mesh position={[0, 0.22, -0.02]} rotation={[Math.PI / 2 + 0.15, 0, 0]} scale={tenue === 'sweat' ? [1.25, 1.2, 1.4] : [1.1, 1, 1]}>
        <torusGeometry args={[0.17, 0.075, 16, 40]} />
        <Toile color={c.capuche} />
      </mesh>
      {tenue !== 'bomber' && (
        <>
          <mesh position={[0, 0.12, -0.2]} scale={tenue === 'sweat' ? [0.32, 0.22, 0.15] : [0.25, 0.17, 0.11]} castShadow>
            <sphereGeometry args={[1, 32, 24]} />
            <Toile color={c.capuche} />
          </mesh>
          <mesh position={[0, 0.1, tenue === 'sweat' ? -0.235 : -0.215]} scale={[0.17, 0.1, 0.07]}>
            <sphereGeometry args={[1, 24, 16]} />
            <Toile color={c.vesteSombre} />
          </mesh>
        </>
      )}

      {tenue === 'blouson' && (
        <>
          <Zip front={front} />
          {[-0.15, 0.15].map((x) => (
            <group key={x} position={[x, 0.02, front - 0.005]}>
              <mesh>
                <boxGeometry args={[0.13, 0.12, 0.03]} />
                <Toile color={c.vesteSombre} />
              </mesh>
              <mesh position={[0, 0.055, 0.012]}>
                <boxGeometry args={[0.14, 0.04, 0.03]} />
                <Toile color={c.veste} />
              </mesh>
            </group>
          ))}
          <mesh position={[0, 0.1, front + 0.008]}>
            <boxGeometry args={[0.5, 0.035, 0.014]} />
            <Toile color={c.brun} />
          </mesh>
          <mesh position={[-0.08, 0.1, front + 0.02]}>
            <boxGeometry args={[0.06, 0.05, 0.012]} />
            <Neon color={c.neon} />
          </mesh>
        </>
      )}

      {tenue === 'sweat' && (
        <>
          {/* Cordons de capuche */}
          {[-0.06, 0.06].map((x) => (
            <mesh key={x} position={[x, 0.08, front + 0.01]}>
              <capsuleGeometry args={[0.01, 0.12, 4, 8]} />
              <Toile color={c.vesteSombre} />
            </mesh>
          ))}
          {/* Poche kangourou */}
          <mesh position={[0, -0.12, front - 0.004]}>
            <boxGeometry args={[0.34, 0.13, 0.03]} />
            <Toile color={c.vesteSombre} />
          </mesh>
          {/* Écusson X lumineux */}
          <group position={[0.14, 0.04, front + 0.006]}>
            <mesh>
              <boxGeometry args={[0.1, 0.08, 0.014]} />
              <meshStandardMaterial color={c.noir} roughness={0.6} />
            </mesh>
            {[-1, 1].map((s) => (
              <mesh key={s} position={[0, 0, 0.009]} rotation={[0, 0, s * 0.68]}>
                <boxGeometry args={[0.085, 0.012, 0.006]} />
                <Neon />
              </mesh>
            ))}
            <Halo position={[0, 0, 0.02]} taille={0.2} force={0.45} />
          </group>
        </>
      )}

      {tenue === 'bomber' && (
        <>
          <Zip front={front} />
          {/* Bandes lavande sur les côtés et poche de manche */}
          {[-1, 1].map((s) => (
            <mesh key={s} position={[s * 0.2, 0, front - 0.03]} rotation={[0, s * 0.5, 0]}>
              <boxGeometry args={[0.05, 0.42, 0.03]} />
              <Toile color={c.capuche} />
            </mesh>
          ))}
          <mesh position={[0.12, 0.08, front + 0.006]}>
            <boxGeometry args={[0.1, 0.012, 0.01]} />
            <Neon />
          </mesh>
          <mesh position={[0.12, 0.055, front + 0.006]}>
            <boxGeometry args={[0.07, 0.012, 0.01]} />
            <Neon />
          </mesh>
        </>
      )}

      {tenue === 'gilet' && (
        <>
          <Zip front={front} />
          {/* Bretelles croisées */}
          {[-1, 1].map((s) => (
            <mesh key={s} position={[0, 0, front + 0.01]} rotation={[0, 0, s * 0.62]}>
              <boxGeometry args={[0.62, 0.045, 0.014]} />
              <Toile color={c.brun} />
            </mesh>
          ))}
          <mesh position={[0, 0, front + 0.022]}>
            <cylinderGeometry args={[0.035, 0.035, 0.012, 20]} />
            <Neon color={c.neon} />
          </mesh>
          <Halo position={[0, 0, front + 0.04]} taille={0.16} force={0.45} />
          {[-0.17, 0.17].map((x) => (
            <mesh key={x} position={[x, -0.12, front - 0.005]}>
              <boxGeometry args={[0.12, 0.1, 0.03]} />
              <Toile color={c.vesteSombre} />
            </mesh>
          ))}
        </>
      )}

      {tenue === 'manteau' && (
        <>
          {/* Revers turquoise et rangée de boutons */}
          {[-1, 1].map((s) => (
            <mesh key={s} position={[s * 0.07, 0.1, front + 0.006]} rotation={[0, 0, s * -0.35]}>
              <boxGeometry args={[0.07, 0.22, 0.016]} />
              <Toile color={c.vesteSombre} />
            </mesh>
          ))}
          {[0.0, -0.1, -0.2].map((y) => (
            <mesh key={y} position={[0.04, y, front + 0.008]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.014, 0.014, 0.012, 12]} />
              <Neon />
            </mesh>
          ))}
          {/* Motif d'onde sonore brodé */}
          {[0.03, 0.06, 0.02, 0.05, 0.035].map((hh, i) => (
            <mesh key={'o' + i} position={[-0.17 + i * 0.022, -0.1, front + 0.004]}>
              <boxGeometry args={[0.012, hh, 0.008]} />
              <Neon />
            </mesh>
          ))}
          {/* Pans du manteau jusqu'aux genoux */}
          <mesh position={[0, -0.36, 0]} castShadow>
            <cylinderGeometry args={[0.27, 0.31, 0.32, 40, 1, true]} />
            <meshPhysicalMaterial color={c.veste} roughness={0.92} sheen={0.6} bumpMap={texRelief()} bumpScale={2.2} side={THREE.DoubleSide} />
          </mesh>
          <mesh position={[0, -0.52, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.31, 0.014, 8, 48]} />
            <Toile color={c.veste} />
          </mesh>
          <mesh position={[0, -0.36, 0.3]}>
            <boxGeometry args={[0.012, 0.32, 0.012]} />
            <meshStandardMaterial color={c.brun} roughness={0.7} />
          </mesh>
        </>
      )}
    </group>
  )
}

function Zip({ front }: { front: number }) {
  const c = usePal()
  return (
    <>
      <mesh position={[0, -0.02, front + 0.004]}>
        <boxGeometry args={[0.018, 0.4, 0.01]} />
        <meshStandardMaterial color={c.brun} roughness={0.6} />
      </mesh>
      <mesh position={[0.012, 0.14, front + 0.014]}>
        <boxGeometry args={[0.022, 0.05, 0.012]} />
        <Metal />
      </mesh>
    </>
  )
}

function Jambe({ x, pied }: { x: number; pied: [number, number] }) {
  const c = usePal()
  const semelle = useMemo(() => cubeMoelleux(0.21, 0.07, 0.34, 0.5, 24), [])
  const tige = useMemo(() => cubeMoelleux(0.19, 0.13, 0.28, 0.6, 24), [])
  const rayures = useMemo(() => (c.pantalonRaye ? texRayures([c.pantalon, c.pantalonRaye], 10) : undefined), [c])
  const s = Math.sign(x)
  return (
    <group>
      <Segment a={V(x, 0.6, 0)} b={V(pied[0], 0.2, pied[1])} r={0.115}>
        <Toile color={c.pantalon} map={rayures} />
      </Segment>
      <mesh position={[x + s * 0.11, 0.42, 0]}>
        <boxGeometry args={[0.03, 0.12, 0.12]} />
        <Toile color={c.pantalon} />
      </mesh>
      <mesh position={[pied[0] * 0.5 + x * 0.5, 0.38, 0.1 + pied[1] * 0.4]} scale={[0.075, 0.055, 0.025]}>
        <sphereGeometry args={[1, 20, 14]} />
        <Plastique color={c.brun} rugosite={0.6} />
      </mesh>
      <mesh position={[pied[0], 0.2, pied[1]]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.1, 0.035, 12, 28]} />
        <Toile color={c.noir} />
      </mesh>
      <group position={[pied[0], 0, pied[1] + 0.04]}>
        <mesh geometry={semelle} position={[0, 0.035, 0]} castShadow receiveShadow>
          <Plastique color={SEMELLE} rugosite={0.75} />
        </mesh>
        <mesh geometry={tige} position={[0, 0.12, -0.02]} castShadow>
          <Toile color={c.creme} />
        </mesh>
        <mesh position={[0, 0.1, 0.13]} scale={[0.09, 0.06, 0.06]}>
          <sphereGeometry args={[1, 20, 14]} />
          <Plastique color={SEMELLE} rugosite={0.7} />
        </mesh>
        {[0.02, 0.07, 0.12].map((z) => (
          <mesh key={z} position={[0, 0.188, z - 0.06]} rotation={[0.25, 0, 0]}>
            <boxGeometry args={[0.1, 0.012, 0.016]} />
            <meshStandardMaterial color={c.brun} roughness={0.7} />
          </mesh>
        ))}
        <mesh position={[s * 0.106, 0.04, 0]}>
          <boxGeometry args={[0.006, 0.014, 0.22]} />
          <Neon />
        </mesh>
        <mesh position={[0, 0.072, 0]}>
          <boxGeometry args={[0.214, 0.012, 0.336]} />
          <meshStandardMaterial color={c.brun} roughness={0.8} />
        </mesh>
      </group>
    </group>
  )
}

// ————— Instruments —————

/** Guitare ou basse, dessinée dans son propre repère (le pivot « porte » la place sur le musicien). */
function Cordes({ basse }: { basse: boolean }) {
  const c = usePal()
  const corps = basse ? c.neon : SEMELLE
  const plaque = basse ? c.noir : c.neon
  const long = basse ? 0.78 : 0.6
  const fin = 0.15 + long
  return (
    <group>
      {[[-0.08, 0, basse ? 0.18 : 0.17], [0.1, 0.01, basse ? 0.14 : 0.13]].map(([x, y, r], i) => (
        <mesh key={i} position={[x, y, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[r, r, 0.07, 48]} />
          <Plastique color={corps} rugosite={0.35} />
        </mesh>
      ))}
      <mesh position={[0, -0.04, 0.037]} rotation={[Math.PI / 2, 0, 0]} scale={[1.1, 1, 0.8]}>
        <cylinderGeometry args={[0.12, 0.12, 0.006, 40]} />
        <Plastique color={plaque} rugosite={0.3} />
      </mesh>
      {(basse ? [0.03] : [-0.02, 0.07]).map((x) => (
        <mesh key={x} position={[x, 0, 0.042]}>
          <boxGeometry args={[0.035, 0.1, 0.012]} />
          <meshStandardMaterial color={basse ? SEMELLE : c.noir} roughness={0.4} />
        </mesh>
      ))}
      <mesh position={[-0.12, 0, 0.042]}>
        <boxGeometry args={[0.03, 0.1, 0.014]} />
        <Metal />
      </mesh>
      {[[-0.16, -0.09], [-0.1, -0.12]].map(([x, y], i) => (
        <mesh key={i} position={[x, y, 0.045]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.016, 0.016, 0.02, 16]} />
          <meshStandardMaterial color={c.brun} roughness={0.5} />
        </mesh>
      ))}
      <mesh position={[0.15 + long / 2, 0.012, 0.01]} castShadow>
        <boxGeometry args={[long, basse ? 0.06 : 0.055, 0.035]} />
        <Plastique color={basse ? c.noir : '#6B4A3A'} rugosite={0.5} />
      </mesh>
      {Array.from({ length: basse ? 8 : 6 }, (_, i) => 0.25 + (i * (long - 0.12)) / (basse ? 8 : 6)).map((x) => (
        <mesh key={x} position={[x, 0.012, 0.029]}>
          <boxGeometry args={[0.005, 0.055, 0.004]} />
          <Metal />
        </mesh>
      ))}
      <mesh position={[fin + 0.05, 0.03, 0.005]} rotation={[0, 0, 0.12]} castShadow>
        <boxGeometry args={[0.13, 0.09, 0.03]} />
        <Plastique color={corps} rugosite={0.35} />
      </mesh>
      {[0.01, 0.05, 0.09].map((x) => (
        <mesh key={x} position={[fin + x, 0.085, 0]}>
          <cylinderGeometry args={[0.01, 0.01, 0.04, 8]} />
          <Metal />
        </mesh>
      ))}
      {(basse ? [-0.014, 0, 0.014] : [-0.016, -0.005, 0.005, 0.016]).map((y) => (
        <mesh key={y} position={[0.32 + (long - 0.6) / 2, y + 0.012, 0.034]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[basse ? 0.0028 : 0.0018, basse ? 0.0028 : 0.0018, 0.9 + (long - 0.6), 4]} />
          <Metal />
        </mesh>
      ))}
    </group>
  )
}

function Sangle({ t }: { t: Tenu }) {
  const c = usePal()
  const geo = useMemo(() => {
    const k = new THREE.CatmullRomCurve3([
      sur(t, -0.25, 0, -0.01),
      V(-0.3, 0.86, 0.05),
      V(-0.22, 1.08, -0.16),
      V(0.12, 1.12, -0.14),
      V(0.27, 1.02, 0.12),
      sur(t, 0.2, 0.04, -0.01),
    ])
    return new THREE.TubeGeometry(k, 60, 0.016, 8, false)
  }, [t])
  return (
    <mesh geometry={geo} castShadow>
      <Toile color={c.brun} />
    </mesh>
  )
}

const CLAVIER = MESURES_CLAVIER

/**
 * Clavier de Teddy, selon le son joué : piano de scène (pied en X), piano électrique façon Rhodes
 * (caisse noire, couvercle métal, pieds droits) ou clavinet (caisse en bois, interrupteurs colorés).
 * Les touches restent au même endroit : les gestes sont les mêmes.
 */
function Clavier({ variante = 'piano', refs }: { variante?: string; refs?: RefsRobot }) {
  const c = usePal()
  const { y, z, largeur } = CLAVIER
  const n = 22
  const rhodes = variante === 'rhodes'
  const clavinet = variante === 'clavinet'
  const orgue = variante === 'orgue'
  const synthe = variante === 'synthe'
  if (refs && !orgue) refs.rotor = undefined
  const caisse = rhodes ? '#2A211D' : clavinet ? '#8E5530' : orgue ? BOIS_ORGUE : synthe ? NOIR_SYNTHE : c.brun
  const hCaisse = rhodes ? 0.09 : synthe ? 0.07 : 0.06
  // Tourné d'un demi-tour : les touches côté musicien, le panneau de commandes côté public.
  return (
    <group position={[0, y, z]} rotation={[0, Math.PI, 0]}>
      <mesh position={[0, -hCaisse / 2, 0]} castShadow>
        <boxGeometry args={[largeur + 0.08, hCaisse, 0.3]} />
        <Plastique color={caisse} rugosite={clavinet ? 0.55 : 0.4} />
      </mesh>
      <mesh position={[0, -hCaisse / 2, 0.152]}>
        <boxGeometry args={[largeur + 0.06, 0.012, 0.004]} />
        <Neon />
      </mesh>
      <Halo position={[0, -0.03, 0.17]} taille={0.5} force={0.3} />
      {rhodes && (
        <>
          {/* Couvercle métal arrondi et joues noires */}
          <mesh position={[0, 0.03, -0.09]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.04, 0.04, largeur + 0.07, 24, 1, false, 0, Math.PI]} />
            <Metal />
          </mesh>
          {[-1, 1].map((s) => (
            <mesh key={s} position={[(s * (largeur + 0.07)) / 2, 0.0, 0]}>
              <boxGeometry args={[0.03, 0.07, 0.3]} />
              <Plastique color="#1A1512" rugosite={0.5} />
            </mesh>
          ))}
          <mesh position={[0, 0.074, -0.09]}>
            <boxGeometry args={[0.16, 0.004, 0.012]} />
            <Neon />
          </mesh>
        </>
      )}
      {clavinet && (
        <>
          {/* Panneau noir, rangée d'interrupteurs colorés, joues en bois */}
          <mesh position={[0, 0.012, -0.1]}>
            <boxGeometry args={[largeur + 0.04, 0.03, 0.08]} />
            <Plastique color={c.noir} rugosite={0.4} />
          </mesh>
          {['#E8473A', '#F2B233', '#E8473A', '#F2B233', '#3FA7D6', '#3FA7D6', '#F2EAE0', '#F2EAE0'].map((coul, i) => (
            <mesh key={i} position={[-0.32 + i * 0.04, 0.032, -0.1]}>
              <boxGeometry args={[0.024, 0.014, 0.036]} />
              <Plastique color={coul} rugosite={0.35} />
            </mesh>
          ))}
          {[-1, 1].map((s) => (
            <mesh key={s} position={[(s * (largeur + 0.07)) / 2, 0.01, 0]}>
              <boxGeometry args={[0.03, 0.05, 0.3]} />
              <Plastique color="#6E3F22" rugosite={0.6} />
            </mesh>
          ))}
        </>
      )}
      {orgue && <MeubleOrgue refs={refs} />}
      {synthe && <PanneauSynthe refs={refs} />}
      {!rhodes && !clavinet && !orgue && !synthe && (
        <>
          {/* Panneau de commandes */}
          <mesh position={[0, 0.012, -0.1]}>
            <boxGeometry args={[largeur + 0.04, 0.03, 0.08]} />
            <Plastique color={c.noir} rugosite={0.4} />
          </mesh>
          {[-0.3, -0.24, -0.18].map((x) => (
            <mesh key={x} position={[x, 0.032, -0.1]}>
              <cylinderGeometry args={[0.016, 0.016, 0.02, 14]} />
              <Plastique color={c.coque} />
            </mesh>
          ))}
          {[0.05, 0.03, 0.06, 0.02, 0.045, 0.035].map((hh, i) => (
            <mesh key={'o' + i} position={[0.1 + i * 0.03, 0.03, -0.1]}>
              <boxGeometry args={[0.012, hh * 0.4, 0.04]} />
              <Neon />
            </mesh>
          ))}
        </>
      )}
      {Array.from({ length: n }, (_, i) => (
        <mesh key={i} position={[-largeur / 2 + (i + 0.5) * (largeur / n), 0.008, 0.04]}>
          <boxGeometry args={[largeur / n - 0.004, 0.022, 0.16]} />
          <meshStandardMaterial color={c.coque} roughness={0.4} />
        </mesh>
      ))}
      {Array.from({ length: n - 1 }, (_, i) => i)
        .filter((i) => [0, 1, 3, 4, 5].includes(i % 7))
        .map((i) => (
          <mesh key={'n' + i} position={[-largeur / 2 + (i + 1) * (largeur / n), 0.026, 0.0]}>
            <boxGeometry args={[largeur / n / 1.8, 0.022, 0.095]} />
            <meshStandardMaterial color={c.noir} roughness={0.35} />
          </mesh>
        ))}
      {orgue ? null : rhodes || clavinet ? (
        // Quatre pieds droits
        [-1, 1].flatMap((s) =>
          [-1, 1].map((k) => (
            <mesh key={`${s}${k}`} position={[s * 0.4, -(y + hCaisse) / 2, k * 0.1]}>
              <cylinderGeometry args={[0.016, 0.012, y - hCaisse, 10]} />
              {rhodes ? <Metal /> : <Plastique color={c.noir} rugosite={0.5} />}
            </mesh>
          )),
        )
      ) : (
        // Pied en X
        [-1, 1].map((s) => (
          <group key={s} position={[s * 0.32, -0.36, 0]}>
            {[-1, 1].map((k) => (
              <mesh key={k} rotation={[0, 0, k * 0.55]}>
                <cylinderGeometry args={[0.014, 0.014, 0.76, 10]} />
                <Metal />
              </mesh>
            ))}
          </group>
        ))
      )}
    </group>
  )
}

/** Caisse du synthé (house). */
const NOIR_SYNTHE = '#1D1B24'
/** Rangée de potentiomètres du synthé, et la couleur de leur repère. */
const POTARDS = [-0.3, -0.25, -0.2, -0.15, -0.1, 0.12, 0.17, 0.22, 0.27, 0.32]

/**
 * Synthé de Teddy (house) : panneau de potentiomètres incliné vers le public, petit écran, barres lumineuses,
 * et sur un module à gauche du musicien le gros bouton du filtre (animé : `refs.molette`), avec deux molettes.
 * Repère : celui du clavier (tourné d'un demi-tour, touches côté musicien, x inversé).
 */
function PanneauSynthe({ refs }: { refs?: RefsRobot }) {
  const c = usePal()
  const { y, z, largeur } = CLAVIER
  // Bouton du filtre : position du musicien ramenée dans le repère (tourné) du clavier.
  const bx = -BOUTON_FILTRE[0]
  const bz = z - BOUTON_FILTRE[2]
  const by = BOUTON_FILTRE[1] - y
  return (
    <group>
      {/* Panneau incliné, côté public */}
      <mesh position={[0, 0.02, -0.105]} rotation={[0.35, 0, 0]}>
        <boxGeometry args={[largeur + 0.04, 0.035, 0.09]} />
        <Plastique color={NOIR_SYNTHE} rugosite={0.35} />
      </mesh>
      {POTARDS.map((x) => (
        <group key={x} position={[x, 0.045, -0.1]}>
          <mesh>
            <cylinderGeometry args={[0.012, 0.014, 0.018, 12]} />
            <Plastique color={c.coque} rugosite={0.3} />
          </mesh>
          <mesh position={[0, 0.0095, 0.007]}>
            <boxGeometry args={[0.003, 0.002, 0.01]} />
            <Neon />
          </mesh>
        </group>
      ))}
      {/* Petit écran et barres lumineuses (comme un égaliseur) */}
      <mesh position={[0.01, 0.042, -0.105]} rotation={[0.35, 0, 0]}>
        <boxGeometry args={[0.13, 0.004, 0.045]} />
        <Neon />
      </mesh>
      {[0.03, 0.05, 0.04, 0.06, 0.035].map((hh, i) => (
        <mesh key={'b' + i} position={[-0.38 + i * 0.016, 0.04 + hh * 0.25, -0.12]}>
          <boxGeometry args={[0.008, hh * 0.5, 0.008]} />
          <Neon />
        </mesh>
      ))}
      {/* Module du filtre, à gauche du musicien */}
      <mesh position={[bx, -0.035, bz - 0.02]} castShadow>
        <boxGeometry args={[0.12, 0.07, 0.3]} />
        <Plastique color={NOIR_SYNTHE} rugosite={0.35} />
      </mesh>
      <mesh position={[bx, 0.001, bz - 0.02]}>
        <boxGeometry args={[0.1, 0.002, 0.27]} />
        <Plastique color="#2B2833" rugosite={0.5} />
      </mesh>
      <group position={[bx, by - 0.012, bz]} ref={(o) => void (refs && (refs.molette = o))} userData={{ horsFusion: true }}>
        <mesh>
          <cylinderGeometry args={[0.032, 0.036, 0.03, 20]} />
          <Plastique color={c.coque} rugosite={0.3} />
        </mesh>
        <mesh position={[0, 0.016, 0.02]}>
          <boxGeometry args={[0.006, 0.003, 0.024]} />
          <Neon />
        </mesh>
      </group>
      <mesh position={[bx, 0.002, bz]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.042, 0.048, 28]} />
        <Neon />
      </mesh>
      {/* Molettes de hauteur et de modulation */}
      {[-0.022, 0.022].map((dx) => (
        <mesh key={dx} position={[bx + dx, 0.008, bz - 0.11]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.03, 0.03, 0.016, 18]} />
          <Plastique color={c.noir} rugosite={0.45} />
        </mesh>
      ))}
    </group>
  )
}

/** Bois sombre de l'orgue et de son haut-parleur tournant. */
const BOIS_ORGUE = '#5A3520'
/** Couleurs des tirettes de l'orgue (brunes, blanches, noires, comme sur les orgues à roues phoniques). */
const TIRETTES = ['#7A4A2A', '#7A4A2A', '#F2EAE0', '#F2EAE0', '#1E1A18', '#F2EAE0', '#1E1A18', '#1E1A18', '#F2EAE0']

/**
 * Orgue de Teddy (soul) : meuble en bois jusqu'au sol, second clavier en gradin, rangée de tirettes, et
 * à côté le haut-parleur tournant, dont les deux pavillons tournent sur le dessus pendant le jeu.
 * Repère : celui du clavier (tourné d'un demi-tour, touches côté musicien).
 */
function MeubleOrgue({ refs }: { refs?: RefsRobot }) {
  const c = usePal()
  const { y, largeur } = CLAVIER
  const n = 22
  return (
    <group>
      {/* Meuble jusqu'au sol */}
      <mesh position={[0, -y / 2 - 0.03, -0.04]} castShadow>
        <boxGeometry args={[largeur + 0.1, y - 0.06, 0.26]} />
        <Plastique color={BOIS_ORGUE} rugosite={0.55} />
      </mesh>
      {/* Second clavier, en gradin */}
      <mesh position={[0, 0.03, -0.1]}>
        <boxGeometry args={[largeur + 0.04, 0.04, 0.1]} />
        <Plastique color={BOIS_ORGUE} rugosite={0.5} />
      </mesh>
      {Array.from({ length: n }, (_, i) => (
        <mesh key={i} position={[-largeur / 2 + (i + 0.5) * (largeur / n), 0.056, -0.075]}>
          <boxGeometry args={[largeur / n - 0.004, 0.014, 0.06]} />
          <meshStandardMaterial color={c.coque} roughness={0.4} />
        </mesh>
      ))}
      {/* Tirettes, sur le pupitre */}
      <mesh position={[0, 0.1, -0.15]}>
        <boxGeometry args={[largeur + 0.04, 0.1, 0.03]} />
        <Plastique color={BOIS_ORGUE} rugosite={0.5} />
      </mesh>
      {TIRETTES.map((coul, i) => (
        <mesh key={i} position={[-0.16 + i * 0.04, 0.1 + 0.012 * Math.sin(i * 1.7), -0.13]}>
          <boxGeometry args={[0.022, 0.05, 0.02]} />
          <Plastique color={coul} rugosite={0.35} />
        </mesh>
      ))}
      <mesh position={[0, 0.152, -0.15]}>
        <boxGeometry args={[largeur + 0.02, 0.006, 0.012]} />
        <Neon />
      </mesh>
      {/* Haut-parleur tournant, à côté */}
      <group position={[largeur / 2 + 0.26, -y, -0.02]}>
        <mesh position={[0, 0.42, 0]} castShadow>
          <boxGeometry args={[0.3, 0.84, 0.28]} />
          <Plastique color={BOIS_ORGUE} rugosite={0.55} />
        </mesh>
        {/* Grilles (côté public) */}
        {[0.24, 0.62].map((h) => (
          <mesh key={h} position={[0, h, -0.142]}>
            <boxGeometry args={[0.22, 0.2, 0.004]} />
            <Plastique color="#2A1E17" rugosite={0.8} />
          </mesh>
        ))}
        <mesh position={[0, 0.84, -0.142]}>
          <boxGeometry args={[0.28, 0.008, 0.004]} />
          <Neon />
        </mesh>
        <Halo position={[0, 0.5, -0.17]} taille={0.45} force={0.3} />
        {/* Pavillons tournants */}
        <group position={[0, 0.86, 0]} ref={(o) => void (refs && (refs.rotor = o))} userData={{ horsFusion: true }}>
          <mesh position={[0, 0.03, 0]}>
            <cylinderGeometry args={[0.035, 0.045, 0.06, 16]} />
            <Metal />
          </mesh>
          {[-1, 1].map((s) => (
            <mesh key={s} position={[s * 0.08, 0.05, 0]} rotation={[0, 0, (s * Math.PI) / 2]}>
              <cylinderGeometry args={[0.012, 0.05, 0.12, 16, 1, true]} />
              <meshStandardMaterial color="#D8D2CA" roughness={0.3} metalness={0.7} side={THREE.DoubleSide} />
            </mesh>
          ))}
        </group>
      </group>
    </group>
  )
}

/** Couleur laiton de la trompette. */
const LAITON = '#E3B04B'

/**
 * Trompette de Rico (soul), tenue par la main droite : axe +z de la main, de l'embouchure (derrière la
 * main, à LONG_TROMPETTE) au pavillon (devant). Pistons sous les doigts, sur le dessus.
 */
function Trompette() {
  const laiton = <meshStandardMaterial color={LAITON} roughness={0.22} metalness={0.85} />
  const l = LONG_TROMPETTE
  return (
    <group position={[0, 0.03, 0]}>
      {/* Embouchure et branche principale */}
      <mesh position={[0, 0, -l + 0.01]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.012, 0.006, 0.03, 12]} />
        {laiton}
      </mesh>
      <mesh position={[0, 0, (0.2 - l) / 2]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.008, 0.008, 0.2 + l, 10]} />
        {laiton}
      </mesh>
      {/* Coulisse du dessous */}
      <mesh position={[0, -0.04, 0.05]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.008, 0.008, 0.2, 10]} />
        {laiton}
      </mesh>
      <mesh position={[0, -0.02, 0.15]}>
        <cylinderGeometry args={[0.008, 0.008, 0.04, 10]} />
        {laiton}
      </mesh>
      {/* Trois pistons */}
      {[-0.025, 0, 0.025].map((zz) => (
        <group key={zz} position={[0, -0.015, zz]}>
          <mesh>
            <cylinderGeometry args={[0.011, 0.011, 0.06, 12]} />
            {laiton}
          </mesh>
          <mesh position={[0, 0.036, 0]}>
            <cylinderGeometry args={[0.012, 0.012, 0.008, 12]} />
            <meshStandardMaterial color="#F2EAE0" roughness={0.4} />
          </mesh>
        </group>
      ))}
      {/* Pavillon */}
      <mesh position={[0, 0, 0.27]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.065, 0.01, 0.14, 24, 1, true]} />
        <meshStandardMaterial color={LAITON} roughness={0.22} metalness={0.85} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, 0, 0.34]}>
        <torusGeometry args={[0.064, 0.005, 8, 32]} />
        <Neon />
      </mesh>
      <Halo position={[0, 0, 0.33]} taille={0.24} force={0.4} />
    </group>
  )
}

/** Trompette importée (Tripo) si elle existe ; celle dessinée en code pendant son téléchargement. */
/** Piano acoustique : modèle importé ; les autres claviers (Rhodes, clavinet, orgue, synthé) restent en code. */
function ClavierAuChoix({ variante, refs }: { variante?: string; refs?: RefsRobot }) {
  const url = !variante || variante === 'piano' ? objetModele('piano') : null
  if (!url) return <Clavier variante={variante} refs={refs} />
  if (refs) refs.rotor = undefined
  return (
    <Suspense fallback={<Clavier variante={variante} refs={refs} />}>
      <PianoModele url={url} />
    </Suspense>
  )
}

function BatterieAuChoix() {
  const url = objetModele('batterie')
  if (!url) return <Batterie />
  return (
    <Suspense fallback={<Batterie />}>
      <BatterieModele url={url} />
    </Suspense>
  )
}

function TrompetteAuChoix() {
  const url = objetModele('trompette')
  if (!url) return <Trompette />
  return (
    <Suspense fallback={<Trompette />}>
      <TrompetteModele url={url} />
    </Suspense>
  )
}

/**
 * Platines de Tito (boom bap) : deux platines sur une table, table de mixage au milieu.
 * Les disques sont hors fusion : ils tournent, et le droit va et vient sous la main (scratch).
 */
function Platines({ refs }: { refs?: RefsRobot }) {
  const c = usePal()
  const { table, dessus, z, ecart, rayon } = PLATINES
  if (refs) refs.disques = [null, null]
  return (
    <group>
      <mesh position={[0, table - 0.02, z]} castShadow>
        <boxGeometry args={[1.02, 0.04, 0.42]} />
        <Plastique color={c.noir} rugosite={0.5} />
      </mesh>
      <mesh position={[0, table - 0.02, z + 0.212]}>
        <boxGeometry args={[1.0, 0.01, 0.004]} />
        <Neon />
      </mesh>
      <Halo position={[0, table - 0.06, z + 0.24]} taille={0.8} force={0.35} />
      {/* Pieds de la table */}
      {[-1, 1].flatMap((s) =>
        [-1, 1].map((k) => (
          <mesh key={`${s}${k}`} position={[s * 0.46, (table - 0.04) / 2, z + k * 0.17]}>
            <cylinderGeometry args={[0.014, 0.014, table - 0.04, 10]} />
            <Metal />
          </mesh>
        )),
      )}
      {[-1, 1].map((s) => (
        <group key={s} position={[s * ecart, table, z]}>
          {/* Socle */}
          <mesh position={[0, 0.03, 0]} castShadow>
            <boxGeometry args={[0.36, 0.06, 0.32]} />
            <Plastique color={c.vesteSombre} rugosite={0.35} />
          </mesh>
          <mesh position={[0, 0.07, 0]}>
            <cylinderGeometry args={[rayon + 0.008, rayon + 0.008, 0.012, 40]} />
            <Metal />
          </mesh>
          {/* Disque (tourne) : sillons sombres, étiquette lumineuse, repère pour voir le scratch */}
          <group position={[0, dessus - table - 0.003, 0]} ref={(o) => void (refs?.disques && (refs.disques[s < 0 ? 0 : 1] = o))} userData={{ horsFusion: true }}>
            <mesh>
              <cylinderGeometry args={[rayon, rayon, 0.006, 48]} />
              <meshStandardMaterial color="#141212" roughness={0.25} />
            </mesh>
            <mesh position={[0, 0.0035, 0]}>
              <cylinderGeometry args={[0.042, 0.042, 0.002, 28]} />
              <Neon />
            </mesh>
            <mesh position={[0.07, 0.0035, 0]}>
              <boxGeometry args={[0.05, 0.002, 0.008]} />
              <meshBasicMaterial color={c.neonClair} toneMapped={false} />
            </mesh>
          </group>
          {/* Bras de lecture, côté public */}
          <mesh position={[0.135, 0.09, 0.04]} rotation={[0, 0.35, 0]}>
            <boxGeometry args={[0.012, 0.012, 0.18]} />
            <Metal />
          </mesh>
          <mesh position={[0.14, 0.075, 0.12]}>
            <cylinderGeometry args={[0.022, 0.022, 0.03, 16]} />
            <Metal />
          </mesh>
        </group>
      ))}
      {/* Table de mixage : boutons, deux faders, vumètres, crossfader côté musicien */}
      <group position={[0, table, z]}>
        <mesh position={[0, 0.04, 0]} castShadow>
          <boxGeometry args={[0.18, 0.08, 0.32]} />
          <Plastique color={c.noir} rugosite={0.4} />
        </mesh>
        {[0.1, 0.05, 0].flatMap((zz) =>
          [-0.04, 0.04].map((x) => (
            <mesh key={`${zz}${x}`} position={[x, 0.088, zz]}>
              <cylinderGeometry args={[0.014, 0.014, 0.016, 14]} />
              <Plastique color={c.coque} />
            </mesh>
          )),
        )}
        {[-0.04, 0.04].map((x) => (
          <mesh key={x} position={[x, 0.082, -0.05]}>
            <boxGeometry args={[0.012, 0.004, 0.06]} />
            <Neon />
          </mesh>
        ))}
        <mesh position={[0, 0.082, -0.11]}>
          <boxGeometry args={[0.12, 0.004, 0.01]} />
          <meshStandardMaterial color="#2a2a2a" roughness={0.6} />
        </mesh>
      </group>
    </group>
  )
}

/** Pad de samples de Tito (lo-fi) : 16 pads lumineux sur un pied, petit écran côté public. */
function Pads({ refs }: { refs?: RefsRobot }) {
  const c = usePal()
  const { dessus, z } = PADS
  if (refs) refs.pads = []
  const pied = dessus - 0.06
  return (
    <group>
      <mesh position={[0, dessus - 0.035, z + 0.06]} castShadow>
        <boxGeometry args={[0.44, 0.06, 0.56]} />
        <Plastique color="#2A2522" rugosite={0.45} />
      </mesh>
      <mesh position={[0, dessus - 0.035, z + 0.342]}>
        <boxGeometry args={[0.42, 0.012, 0.004]} />
        <Neon />
      </mesh>
      <Halo position={[0, dessus - 0.05, z + 0.36]} taille={0.55} force={0.4} />
      {/* Écran et boutons, côté public */}
      <mesh position={[0.07, dessus - 0.003, z + 0.25]}>
        <boxGeometry args={[0.18, 0.004, 0.08]} />
        <Ecran />
      </mesh>
      {[-0.13, -0.08].map((x) => (
        <mesh key={x} position={[x, dessus, z + 0.25]}>
          <cylinderGeometry args={[0.014, 0.014, 0.014, 14]} />
          <Plastique color={c.noir} />
        </mesh>
      ))}
      {/* Pads : chacun sa matière, pour s'allumer seul */}
      {Array.from({ length: 16 }, (_, i) => {
        const [x, , zz] = pad(i % 4, Math.floor(i / 4))
        return (
          <mesh key={i} position={[x, dessus - 0.004, zz]} userData={{ horsFusion: true }} ref={(m) => void (m && refs?.pads && (refs.pads[i] = m))}>
            <boxGeometry args={[0.072, 0.012, 0.072]} />
            <meshBasicMaterial color={c.neon} toneMapped={false} />
          </mesh>
        )
      })}
      {/* Pied : colonne et trois branches */}
      <mesh position={[0, pied / 2, z + 0.05]}>
        <cylinderGeometry args={[0.018, 0.018, pied, 10]} />
        <Metal />
      </mesh>
      {[0, 2.1, 4.2].map((a) => (
        <mesh key={a} position={[Math.sin(a) * 0.12, 0.02, z + 0.05 + Math.cos(a) * 0.12]} rotation={[0, a, 0]}>
          <boxGeometry args={[0.02, 0.02, 0.26]} />
          <Metal />
        </mesh>
      ))}
    </group>
  )
}

/** Couleurs des touches de pas, par groupes de quatre (comme sur les boîtes à rythmes des années 80). */
const COULEURS_PAS = ['#FF4A3D', '#FF9A2E', '#FFD84A', '#F4EEDC']

/**
 * Boîte à rythmes de Bruno (rap, basse 808) : un long boîtier sur pied, 16 touches de pas lumineuses
 * côté musicien, une rangée de potentiomètres et la grosse molette de hauteur côté public.
 */
function Boite808({ refs }: { refs?: RefsRobot }) {
  const c = usePal()
  const { dessus, z } = BOITE_808
  if (refs) refs.touches808 = []
  const pied = dessus - 0.06
  const [mx, my, mz] = MOLETTE_808
  return (
    <group>
      {/* Boîtier : dessus gris clair, flancs sombres */}
      <mesh position={[0, dessus - 0.04, z]} castShadow>
        <boxGeometry args={[0.7, 0.07, 0.34]} />
        <Plastique color="#2A2522" rugosite={0.45} />
      </mesh>
      <mesh position={[0, dessus - 0.004, z]}>
        <boxGeometry args={[0.68, 0.004, 0.32]} />
        <Plastique color="#B9B3AA" rugosite={0.5} />
      </mesh>
      <mesh position={[0, dessus - 0.04, z + 0.172]}>
        <boxGeometry args={[0.68, 0.012, 0.004]} />
        <Neon />
      </mesh>
      <Halo position={[0, dessus - 0.05, z + 0.19]} taille={0.65} force={0.4} />
      {/* Bande sombre sous les touches de pas */}
      <mesh position={[0, dessus - 0.001, touche808(0)[2]]}>
        <boxGeometry args={[0.62, 0.003, 0.06]} />
        <Plastique color="#3A3430" rugosite={0.5} />
      </mesh>
      {/* Potentiomètres (un par son), côté public */}
      {Array.from({ length: 8 }, (_, i) => (
        <mesh key={i} position={[0.27 - i * 0.05, dessus + 0.01, z + 0.1]}>
          <cylinderGeometry args={[0.013, 0.015, 0.022, 14]} />
          <Plastique color={c.noir} />
        </mesh>
      ))}
      {/* Petit écran */}
      <mesh position={[0.15, dessus, z + 0.02]}>
        <boxGeometry args={[0.16, 0.004, 0.06]} />
        <Ecran />
      </mesh>
      {/* Molette de hauteur (glissés de la 808) : elle tourne sous la main */}
      <group position={[mx, my - 0.02, mz]} ref={(o) => void (refs && (refs.molette = o))} userData={{ horsFusion: true }}>
        <mesh>
          <cylinderGeometry args={[0.04, 0.044, 0.035, 24]} />
          <meshStandardMaterial color="#D8D2CA" roughness={0.25} metalness={0.8} />
        </mesh>
        <mesh position={[0, 0.019, 0.026]}>
          <boxGeometry args={[0.008, 0.004, 0.022]} />
          <meshBasicMaterial color={c.neon} toneMapped={false} />
        </mesh>
      </group>
      {/* Touches de pas : chacune sa matière, pour s'allumer seule */}
      {Array.from({ length: 16 }, (_, i) => {
        const [x, , zz] = touche808(i)
        return (
          <mesh key={i} position={[x, dessus + 0.004, zz]} userData={{ horsFusion: true }} ref={(m) => void (m && refs?.touches808 && (refs.touches808[i] = m))}>
            <boxGeometry args={[0.027, 0.012, 0.036]} />
            <meshBasicMaterial color={COULEURS_PAS[Math.floor(i / 4)]} toneMapped={false} />
          </mesh>
        )
      })}
      {/* Pied : colonne et trois branches */}
      <mesh position={[0, pied / 2, z]}>
        <cylinderGeometry args={[0.02, 0.02, pied, 10]} />
        <Metal />
      </mesh>
      {[0, 2.1, 4.2].map((a) => (
        <mesh key={a} position={[Math.sin(a) * 0.13, 0.02, z + Math.cos(a) * 0.13]} rotation={[0, a, 0]}>
          <boxGeometry args={[0.02, 0.02, 0.28]} />
          <Metal />
        </mesh>
      ))}
    </group>
  )
}

/**
 * Harmonica (blues) : posé contre la bouche sur un support en fil de métal qui passe autour du cou (comme les
 * bluesmen qui jouent aussi de la guitare) ; boîte chromée, peigne noir percé de trous vers la bouche, liseré néon.
 * Repère : centré sur les lèvres, z vers le public.
 */
function Harmonica() {
  const c = usePal()
  return (
    <group position={[0, -0.005, 0.03]}>
      {/* Support : deux tiges qui repartent vers le cou (sous la tête), reliées par la pince */}
      {[-1, 1].map((k) => (
        <mesh key={k} position={[k * 0.095, -0.03, -0.12]} rotation={[Math.PI / 2 + 0.3, 0, 0]}>
          <cylinderGeometry args={[0.005, 0.005, 0.24, 6]} />
          <Metal />
        </mesh>
      ))}
      <mesh position={[0, -0.002, -0.004]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.005, 0.005, 0.2, 6]} />
        <Metal />
      </mesh>
      <mesh castShadow>
        <boxGeometry args={[0.17, 0.042, 0.046]} />
        <Metal />
      </mesh>
      <mesh position={[0, 0, -0.024]}>
        <boxGeometry args={[0.164, 0.018, 0.004]} />
        <Plastique color={c.noir} rugosite={0.4} />
      </mesh>
      {Array.from({ length: 10 }, (_, i) => (
        <mesh key={i} position={[-0.0702 + i * 0.0156, 0, 0.0235]}>
          <boxGeometry args={[0.008, 0.01, 0.002]} />
          <meshBasicMaterial color="#120F10" />
        </mesh>
      ))}
      <mesh position={[0, -0.022, 0]}>
        <boxGeometry args={[0.172, 0.003, 0.048]} />
        <Neon />
      </mesh>
      <Halo position={[0, 0, 0.02]} taille={0.2} force={0.35} />
    </group>
  )
}

/** Micro tenu à la main (rap) : il suit l'axe de la main ; capsule ronde à grille, bague néon. */
function MicroMain() {
  const c = usePal()
  return (
    <group>
      <mesh position={[0, 0, 0.1]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[0.03, 0.02, 0.2, 16]} />
        <Plastique color={c.noir} rugosite={0.4} />
      </mesh>
      <mesh position={[0, 0, 0.19]}>
        <torusGeometry args={[0.033, 0.008, 8, 24]} />
        <Neon />
      </mesh>
      <mesh position={[0, 0, 0.235]}>
        <sphereGeometry args={[0.052, 24, 18]} />
        <meshStandardMaterial color="#5A5F60" roughness={0.45} metalness={0.6} />
      </mesh>
      <Halo position={[0, 0, 0.235]} taille={0.22} force={0.45} />
    </group>
  )
}

const KIT = { grosse: VV(MESURES_KIT.grosse), caisseClaire: VV(MESURES_KIT.caisseClaire), tom: VV(MESURES_KIT.tom), basse: VV(MESURES_KIT.basse) }

function Fut({ position, r, h, axe = 'y' }: { position: THREE.Vector3; r: number; h: number; axe?: 'y' | 'z' }) {
  const c = usePal()
  return (
    <group position={position} rotation={axe === 'z' ? [Math.PI / 2, 0, 0] : [0.2, 0, 0]}>
      <mesh castShadow>
        <cylinderGeometry args={[r, r, h, 40]} />
        <Plastique color={c.vesteSombre} rugosite={0.35} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[0, (s * h) / 2, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[r, 0.012, 8, 40]} />
          <Metal />
        </mesh>
      ))}
      <mesh position={[0, h / 2 + 0.001, 0]}>
        <cylinderGeometry args={[r * 0.97, r * 0.97, 0.004, 40]} />
        <meshStandardMaterial color={c.coque} roughness={0.6} />
      </mesh>
    </group>
  )
}

function Batterie() {
  const c = usePal()
  return (
    <group>
      {/* Grosse caisse, face avant lumineuse */}
      <group position={KIT.grosse} rotation={[Math.PI / 2, 0, 0]}>
        <mesh castShadow>
          <cylinderGeometry args={[0.27, 0.27, 0.3, 48]} />
          <Plastique color={c.vesteSombre} rugosite={0.35} />
        </mesh>
        {[-1, 1].map((s) => (
          <mesh key={s} position={[0, (s * 0.3) / 2, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.27, 0.016, 8, 48]} />
            <Metal />
          </mesh>
        ))}
        <mesh position={[0, 0.152, 0]}>
          <cylinderGeometry args={[0.26, 0.26, 0.004, 48]} />
          <meshStandardMaterial color={c.noir} roughness={0.5} />
        </mesh>
        <mesh position={[0, 0.156, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.2, 0.012, 8, 48]} />
          <Neon />
        </mesh>
        {[0.04, 0.09, 0.14, 0.07, 0.11, 0.05, 0.03].map((hh, i) => (
          <mesh key={i} position={[-0.09 + i * 0.03, 0.158, 0]}>
            <boxGeometry args={[0.014, 0.004, hh]} />
            <Neon />
          </mesh>
        ))}
      </group>
      <Halo position={[KIT.grosse.x, KIT.grosse.y, KIT.grosse.z + 0.2]} taille={0.7} force={0.4} />
      <Fut position={KIT.caisseClaire} r={0.14} h={0.1} />
      <Fut position={KIT.tom} r={0.11} h={0.12} />
      <Fut position={KIT.basse} r={0.15} h={0.2} />
      {/* Pieds */}
      {[KIT.caisseClaire, KIT.basse].map((p, i) => (
        <mesh key={i} position={[p.x, p.y / 2, p.z]}>
          <cylinderGeometry args={[0.01, 0.01, p.y, 8]} />
          <Metal />
        </mesh>
      ))}
      {/* Cymbales teintées */}
      {[[...MESURES_KIT.cymbaleD, 0.17], [...MESURES_KIT.cymbaleG, 0.19]].map(([x, y, z, r], i) => (
        <group key={i}>
          <mesh position={[x, y, z]} rotation={[0.25, 0, i ? -0.15 : 0.15]} castShadow>
            <cylinderGeometry args={[r, r * 0.2, 0.02, 40]} />
            <meshStandardMaterial color={c.neon} roughness={0.3} metalness={0.7} emissive={c.neon} emissiveIntensity={0.15} />
          </mesh>
          <mesh position={[x, y / 2, z]}>
            <cylinderGeometry args={[0.01, 0.01, y, 8]} />
            <Metal />
          </mesh>
        </group>
      ))}
    </group>
  )
}

/** Baguette tenue dans l'axe z de la main (la main est orientée vers le point de frappe). */
function Baguette() {
  return (
    <group>
      <mesh position={[0, 0, 0.14]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[0.012, 0.008, 0.36, 10]} />
        <meshStandardMaterial color="#E9D6B8" roughness={0.6} />
      </mesh>
    </group>
  )
}

const MICRO = V(PIED_MICRO.x, PIED_MICRO.hauteur, PIED_MICRO.z) // pied posé devant, micro à hauteur du bas de l'écran

/** Pied de micro ; `vintage` : grosse capsule chromée à grille (micro des années 50 à 70). */
function PiedMicro({ vintage = false }: { vintage?: boolean }) {
  const c = usePal()
  return (
    <group>
      <mesh position={[MICRO.x, 0.015, MICRO.z]} castShadow>
        <cylinderGeometry args={[0.14, 0.16, 0.03, 40]} />
        <Plastique color={c.noir} rugosite={0.4} />
      </mesh>
      <mesh position={[MICRO.x, 0.03, MICRO.z]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.15, 0.008, 8, 48]} />
        <Neon />
      </mesh>
      <mesh position={[MICRO.x, 0.55, MICRO.z]}>
        <cylinderGeometry args={[0.014, 0.014, 1.08, 10]} />
        <Metal />
      </mesh>
      {vintage ? (
        <group position={[MICRO.x, MICRO.y, MICRO.z]} rotation={[-0.3, 0, 0]}>
          <mesh position={[0, 0.03, 0]}>
            <cylinderGeometry args={[0.012, 0.016, 0.06, 12]} />
            <Metal />
          </mesh>
          <mesh position={[0, 0.14, 0]} scale={[1, 1, 0.72]}>
            <capsuleGeometry args={[0.065, 0.075, 10, 24]} />
            <meshStandardMaterial color="#D8D2CA" roughness={0.18} metalness={0.85} />
          </mesh>
          {/* Grille : barreaux verticaux sur la face avant */}
          {[-0.04, -0.02, 0, 0.02, 0.04].map((x) => (
            <mesh key={x} position={[x, 0.14, 0.047]}>
              <boxGeometry args={[0.006, 0.14, 0.006]} />
              <meshStandardMaterial color="#5A5F60" roughness={0.4} metalness={0.7} />
            </mesh>
          ))}
          <mesh position={[0, 0.06, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.03, 0.006, 8, 24]} />
            <Neon />
          </mesh>
          <Halo position={[0, 0.14, 0.07]} taille={0.3} force={0.5} />
        </group>
      ) : (
      <group position={[MICRO.x, MICRO.y, MICRO.z]} rotation={[-0.55, 0, 0]}>
        <mesh position={[0, 0.06, 0]}>
          <cylinderGeometry args={[0.02, 0.026, 0.14, 16]} />
          <Plastique color={c.noir} rugosite={0.4} />
        </mesh>
        <mesh position={[0, 0.13, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.028, 0.007, 8, 24]} />
          <Neon />
        </mesh>
        <mesh position={[0, 0.17, 0]}>
          <sphereGeometry args={[0.045, 24, 18]} />
          <meshStandardMaterial color="#5A5F60" roughness={0.45} metalness={0.6} />
        </mesh>
        <Halo position={[0, 0.13, 0]} taille={0.22} force={0.5} />
      </group>
      )}
    </group>
  )
}

// ————— Robot complet —————

/**
 * Un robot complet. `materiel` : instrument tenu quand il change avec le style (src/director/materiel.ts) :
 * platines ou pad de samples pour le batteur, boîte à rythmes 808 pour le bassiste, Rhodes ou clavinet pour le
 * clavier, micro vintage ou micro à la main pour le chant.
 */
export function Robot({ def, pose = 'repos', yeux, refs, materiel, habillage }: { def: DefRobot; pose?: PoseRobot; yeux?: YeuxRobot; refs?: RefsRobot; materiel?: string; habillage?: HabillageRobot }) {
  // Modèle importé : le corps, la tête et les bras dessinés en code ne sont plus affichés, mais leurs pivots
  // restent (le metteur en scène les anime, et le modèle les recopie).
  const cache = !!habillage
  const joue = pose === 'joue'
  const inst = def.instrument
  const posture = postureDe(INSTRUMENT_DU_ROBOT[inst], materiel)
  const kit = inst === 'batterie' && (!materiel || materiel === 'kit')
  const microMain = inst === 'micro' && materiel === 'micro-main'
  const harmonica = inst === 'micro' && materiel === 'harmonica'
  const trompette = inst === 'guitare' && materiel === 'trompette'
  const eD = VV(EPAULE_D)
  const eG = VV(EPAULE_G)
  // La basse n'est pas portée quand Bruno joue sur la boîte à rythmes 808.
  const porte = inst === 'guitare' && !trompette ? T_GUITARE : inst === 'basse' && materiel !== 'boite-808' ? T_BASSE : null
  // Pose de départ des bras (le metteur en scène la remplace à chaque image quand le robot est animé).
  const depart = useMemo(() => {
    const vers = (v: Vec) => (joue && posture.ancrage === 'porte' && porte ? sur(porte, v[0], v[1], v[2]) : VV(v))
    const mainD = joue ? vers(posture.mainD) : V(-0.42, 0.62, 0.06)
    const mainG = joue ? vers(posture.mainG) : V(0.42, 0.62, 0.06)
    const poleD = joue ? VV(posture.poleD) : V(-0.5, 0, -1)
    const poleG = joue ? VV(posture.poleG) : V(0.5, 0, -1)
    // Baguettes : pointées vers le fût qu'elles vont frapper.
    const pointeD = joue && kit ? V(0, -0.25, 0.25) : joue && microMain ? V(0.1, 1, 0.25) : joue && trompette ? V(0, -0.7, 0.7) : null
    const pointeG = joue && kit ? V(0, -0.25, 0.25) : null
    const o = () => ({ haut: new THREE.Quaternion(), bas: new THREE.Quaternion(), main: new THREE.Quaternion() })
    return {
      d: orienterBras(eD, mainD, poleD, pointeD, o()),
      g: orienterBras(eG, mainG, poleG, pointeG, o()),
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [joue, inst, materiel])
  if (refs) {
    // Pièces animées propres à un instrument : retirées quand le musicien en change.
    if (materiel !== 'platines') refs.disques = undefined
    if (materiel !== 'pads') refs.pads = undefined
    if (materiel !== 'boite-808') refs.touches808 = undefined
    if (materiel !== 'boite-808' && materiel !== 'synthe') refs.molette = undefined
    refs.brasD ??= { haut: null, bas: null, main: null }
    refs.brasG ??= { haut: null, bas: null, main: null }
  }
  const teteRot: Vec = joue ? posture.tete : [0, 0, 0]
  const objetD: ReactNode = joue && kit ? <Baguette /> : joue && microMain ? <MicroMain /> : joue && trompette ? <TrompetteAuChoix /> : null
  const objetG: ReactNode = joue && kit ? <Baguette /> : null
  const ecart = joue ? 0.04 : 0
  const [, hTete] = def.tete
  // Les deux expressions sont montées quand la pose est « joue » et que les refs sont demandées (animation).
  const yeuxTete = yeux ?? (refs && joue ? def.yeux : def.yeux[pose])
  const pose3 = (o: THREE.Group | null, cle: 'corps' | 'tete' | 'porte') => void (refs && (refs[cle] = o))
  return (
    <Ctx.Provider value={def.c}>
      <group scale={def.gabarit}>
        <group ref={(o) => pose3(o, 'corps')}>
          {habillage?.corps}
          {/* Corps (jambes, ceinture, torse, cou) */}
          {!cache && <Fusion>
            <Jambe x={-0.13} pied={[-0.14 - ecart, joue ? 0.03 : 0]} />
            <Jambe x={0.13} pied={[0.14 + ecart, joue ? -0.02 : 0]} />
            <mesh position={[0, 0.63, 0]} scale={[1, 1, 0.8]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.235, 0.03, 10, 40]} />
              <meshStandardMaterial color={def.c.noir} roughness={0.6} />
            </mesh>
            <Torse tenue={def.tenue} />
            <mesh position={[0, 1.12, 0]}>
              <cylinderGeometry args={[0.07, 0.08, 0.08, 20]} />
              <Plastique color={def.c.brun} />
            </mesh>
          </Fusion>}
          {/* Tête : pivot au cou */}
          <group ref={(o) => pose3(o, 'tete')} position={[0, 1.14, 0]}>
            <group position={[0, 0.02 + hTete / 2, 0.01]} rotation={teteRot}>
              {!cache && (
                <Fusion>
                  <Tete def={def} yeux={yeuxTete} refs={refs} />
                </Fusion>
              )}
              {/* Harmonica sur son support, devant la bouche : il suit la tête. */}
              {joue && harmonica && (
                <group position={[LEVRES[0], LEVRES[1] - 1.14 - 0.02 - hTete / 2, LEVRES[2] - 0.01]}>
                  <Harmonica />
                </group>
              )}
            </group>
          </group>
          {/* Bras articulés : épaule, coude, main */}
          <Bras epaule={eD} depart={depart.d} refs={refs?.brasD} cache={cache}>
            {objetD}
          </Bras>
          <Bras epaule={eG} depart={depart.g} refs={refs?.brasG} cache={cache}>
            {objetG}
          </Bras>
          {/* Guitare et basse sont portées : elles suivent le corps, et leur manche peut se lever */}
          {joue && porte && (
            <>
              <group ref={(o) => pose3(o, 'porte')} position={[porte.position.x, porte.position.y, porte.position.z + (habillage?.avancePorte ?? 0)]} rotation={[0, 0, porte.angle]}>
                <group scale={porte.echelle}>
                  {habillage?.porte ?? (
                    <Fusion>
                      <Cordes basse={inst === 'basse'} />
                    </Fusion>
                  )}
                </group>
              </group>
              {!cache && (
                <Fusion>
                  <Sangle t={porte} />
                </Fusion>
              )}
            </>
          )}
        </group>
        {/* Instruments posés au sol : ils ne bougent pas avec le musicien */}
        <group ref={(o) => void (refs && (refs.sol = o))}>
          <Fusion key={materiel}>
            {joue && inst === 'clavier' && <ClavierAuChoix variante={materiel} refs={refs} />}
            {joue && kit && <BatterieAuChoix />}
            {joue && inst === 'batterie' && materiel === 'platines' && <Platines refs={refs} />}
            {joue && inst === 'batterie' && materiel === 'pads' && <Pads refs={refs} />}
            {joue && inst === 'basse' && materiel === 'boite-808' && <Boite808 refs={refs} />}
            {joue && inst === 'micro' && !microMain && !harmonica && <PiedMicro vintage={materiel === 'micro-vintage'} />}
          </Fusion>
        </group>
      </group>
    </Ctx.Provider>
  )
}

/** Pied de micro seul (studio vide), dans la couleur de néon du studio. */
export function MicroSeul({ neon }: { neon: string }) {
  return (
    <Ctx.Provider value={{ ...ROBOTS[4].c, neon, neonClair: neon }}>
      <group position={[-0.02, 0, -0.5]}>
        <PiedMicro />
      </group>
    </Ctx.Provider>
  )
}
