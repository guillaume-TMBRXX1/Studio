// Modèles 3D importés (Tripo, GLB riggé au squelette Mixamo) à la place des robots construits en code.
// Le robot en code reste monté mais invisible : le metteur en scène continue d'animer ses pivots (corps,
// tête, bras), et chaque image ces pivots sont recopiés sur le squelette du modèle (voir Habilleur).
// Les mains du modèle visent les mêmes points que celles du robot en code (manche, cordes…) : ses bras sont
// plus courts, le coude est donc recalculé avec ses propres longueurs.
// `?modeles=code` dans l'adresse remet les robots en code (pour comparer).
import { useMemo } from 'react'
import * as THREE from 'three'
import { useGLTF } from '@react-three/drei'
import { clone as clonerSquelette } from 'three/examples/jsm/utils/SkeletonUtils.js'
import { BRAS, EPAULE_D, EPAULE_G } from './postures'
import type { RefsBras } from './rig'

export interface FichiersModele {
  /** Personnage riggé (squelette Mixamo). */
  corps: string
  /** Instrument porté (guitare, basse) : remplace celui dessiné en code. */
  porte?: string
}

/** Robots qui ont déjà leur modèle importé. Les autres restent construits en code. */
const MODELES: Record<string, FichiersModele> = {
  nebule: { corps: '/models/robots/nebule.glb', porte: '/models/instruments/guitare.glb' },
}

const ACTIFS = typeof location === 'undefined' || new URLSearchParams(location.search).get('modeles') !== 'code'

export function modeleDe(id: string): FichiersModele | null {
  return ACTIFS ? MODELES[id] ?? null : null
}

/** Lance le téléchargement des modèles dès le chargement de la scène. */
export function prechargerModeles() {
  if (!ACTIFS) return
  for (const m of Object.values(MODELES)) {
    useGLTF.preload(m.corps)
    if (m.porte) useGLTF.preload(m.porte)
  }
}

/** Ombres, et pas d'élimination hors champ (la boîte englobante d'un maillage animé est celle du repos). */
function preparer(racine: THREE.Object3D) {
  racine.traverse((o) => {
    const m = o as THREE.Mesh
    if (!m.isMesh) return
    m.castShadow = true
    m.receiveShadow = true
    m.frustumCulled = false
  })
}

// ————— Instrument porté —————

/**
 * Repère de la guitare dessinée en code : corps centré sur l'origine, manche vers +x, cordes vers +z.
 * Le modèle importé est recalé sur la même longueur (du bas du corps au bout de la tête).
 */
const GUITARE_CODE = { debut: -0.25, fin: 0.865, manche: 0.012 }

export function InstrumentModele({ url }: { url: string }) {
  const { scene } = useGLTF(url)
  const { objet, echelle, position } = useMemo(() => {
    const objet = scene.clone(true)
    preparer(objet)
    const boite = new THREE.Box3().setFromObject(objet)
    const taille = boite.getSize(new THREE.Vector3())
    const k = (GUITARE_CODE.fin - GUITARE_CODE.debut) / taille.x
    const centre = boite.getCenter(new THREE.Vector3())
    const position: [number, number, number] = [GUITARE_CODE.debut - boite.min.x * k, GUITARE_CODE.manche - centre.y * k, -centre.z * k]
    return { objet, echelle: k, position }
  }, [scene])
  return <primitive object={objet} scale={echelle} position={position} />
}

// ————— Personnage —————

/** Os d'un bras du modèle et leurs mesures au repos (dans le repère du modèle). */
interface BrasModele {
  haut: THREE.Bone
  bas: THREE.Bone
  /** Orientation au repos du parent de l'épaule (il ne bouge pas). */
  parentRepos: THREE.Quaternion
  hautRepos: THREE.Quaternion
  basRepos: THREE.Quaternion
  epaule: THREE.Vector3
  l1: number
  l2: number
  /** Repères de repos des deux segments (direction + normale du plan du coude). */
  baseHaut: THREE.Quaternion
  baseBas: THREE.Quaternion
}

interface Squelette {
  objet: THREE.Object3D
  echelle: number
  brasD: BrasModele
  brasG: BrasModele
  tete: THREE.Bone | null
  teteRepos: THREE.Quaternion
  couRepos: THREE.Quaternion
}

const os = (racine: THREE.Object3D, nom: string) =>
  (racine.getObjectByName('mixamorig' + nom) ?? racine.getObjectByName('mixamorig:' + nom)) as THREE.Bone | undefined

const AVANT = new THREE.Vector3(0, 0, 1)
const m4 = new THREE.Matrix4()
const v1 = new THREE.Vector3()
const v2 = new THREE.Vector3()
const v3 = new THREE.Vector3()

/** Repère orthonormé (direction du segment, normale du plan du coude) sous forme de quaternion. */
function base(dir: THREE.Vector3, normale: THREE.Vector3, sortie: THREE.Quaternion) {
  v1.copy(dir).normalize()
  v3.copy(normale).addScaledVector(v1, -normale.dot(v1)).normalize()
  v2.crossVectors(v3, v1)
  m4.makeBasis(v1, v2, v3)
  return sortie.setFromRotationMatrix(m4)
}

function mesurer(racine: THREE.Object3D): Omit<Squelette, 'objet'> {
  racine.updateMatrixWorld(true)
  const pos = (o: THREE.Object3D) => o.getWorldPosition(new THREE.Vector3())
  const rot = (o: THREE.Object3D) => o.getWorldQuaternion(new THREE.Quaternion())
  const bras = (cote: 'Left' | 'Right'): BrasModele => {
    const haut = os(racine, cote + 'Arm')!
    const bas = os(racine, cote + 'ForeArm')!
    const main = os(racine, cote + 'Hand')!
    const [e, c, m] = [pos(haut), pos(bas), pos(main)]
    const dirHaut = c.clone().sub(e)
    const dirBas = m.clone().sub(c)
    // Au repos, le coude plie vers l'avant : la normale du plan du coude est (haut × avant).
    const normale = new THREE.Vector3().crossVectors(dirHaut, AVANT).normalize()
    return {
      haut, bas,
      parentRepos: rot(haut.parent!),
      hautRepos: rot(haut),
      basRepos: rot(bas),
      epaule: e,
      l1: dirHaut.length(),
      l2: dirBas.length(),
      baseHaut: base(dirHaut, normale, new THREE.Quaternion()),
      baseBas: base(dirBas, normale, new THREE.Quaternion()),
    }
  }
  const brasD = bras('Right')
  const brasG = bras('Left')
  const tete = os(racine, 'Head') ?? null
  // Mise à l'échelle : les épaules du modèle à la hauteur de celles du robot en code.
  const echelle = EPAULE_D[1] / ((brasD.epaule.y + brasG.epaule.y) / 2)
  return {
    echelle, brasD, brasG, tete,
    teteRepos: tete ? rot(tete) : new THREE.Quaternion(),
    couRepos: tete?.parent ? rot(tete.parent) : new THREE.Quaternion(),
  }
}

// Travail (aucune allocation par image).
const qH = new THREE.Quaternion()
const qB = new THREE.Quaternion()
const qT = new THREE.Quaternion()
const qInv = new THREE.Quaternion()
const coudeCode = new THREE.Vector3()
const mainCode = new THREE.Vector3()
const dir = new THREE.Vector3()
const perp = new THREE.Vector3()
const coude = new THREE.Vector3()
const segHaut = new THREE.Vector3()
const segBas = new THREE.Vector3()
const pli = new THREE.Vector3()
const normale = new THREE.Vector3()
const bH = new THREE.Quaternion()
const bB = new THREE.Quaternion()
const BAS = new THREE.Vector3(0, -1, 0)

/**
 * Recopie un bras du robot en code sur le modèle : même point visé par la main, coude dans le même plan,
 * recalculé avec les longueurs du modèle (cinématique inverse à deux segments).
 */
function recopierBras(src: RefsBras, epauleCode: readonly number[], b: BrasModele, k: number) {
  if (!src.haut || !src.bas) return
  // Coude et main du robot en code (repère du corps), ramenés dans le repère du modèle (÷ k).
  qH.copy(src.haut.quaternion)
  qB.copy(qH).multiply(src.bas.quaternion)
  coudeCode.set(epauleCode[0], epauleCode[1], epauleCode[2]).addScaledVector(v1.copy(BAS).applyQuaternion(qH), BRAS.haut)
  // Le poignet du modèle vise un peu avant le centre de la main du robot en code.
  mainCode.copy(coudeCode).addScaledVector(v1.copy(BAS).applyQuaternion(qB), BRAS.bas - BRAS.poignet * 0.6)
  coudeCode.multiplyScalar(1 / k)
  mainCode.multiplyScalar(1 / k)

  const { l1, l2 } = b
  dir.copy(mainCode).sub(b.epaule)
  const d = Math.max(0.01, Math.min(dir.length(), (l1 + l2) * 0.999))
  dir.normalize()
  // Côté vers lequel pointe le coude : celui du robot en code.
  perp.copy(coudeCode).sub(b.epaule)
  perp.addScaledVector(dir, -perp.dot(dir))
  if (perp.lengthSq() < 1e-8) perp.set(0, 0, -1).addScaledVector(dir, -dir.z)
  perp.normalize()
  const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d)
  const h = Math.sqrt(Math.max(0, l1 * l1 - a * a))
  coude.copy(b.epaule).addScaledVector(dir, a).addScaledVector(perp, h)
  segHaut.copy(coude).sub(b.epaule)
  segBas.copy(b.epaule).addScaledVector(dir, d).sub(coude)
  // Normale du plan du coude : avant-bras replié par rapport au bras ; bras tendu : côté opposé au coude.
  pli.copy(segBas).addScaledVector(segHaut, -segBas.dot(segHaut) / segHaut.lengthSq())
  if (pli.lengthSq() < 1e-8) pli.copy(perp).negate()
  normale.crossVectors(segHaut, pli)

  // Orientation = rotation du repère de repos vers le nouveau repère, appliquée à l'os au repos.
  base(segHaut, normale, bH).multiply(qInv.copy(b.baseHaut).invert()).multiply(b.hautRepos)
  base(segBas, normale, bB).multiply(qInv.copy(b.baseBas).invert()).multiply(b.basRepos)
  b.haut.quaternion.copy(qInv.copy(b.parentRepos).invert()).multiply(bH)
  b.bas.quaternion.copy(qInv.copy(bH).invert()).multiply(bB)
}

export interface Habillage {
  objet: THREE.Object3D
  echelle: number
  /** À appeler après le metteur en scène, à chaque image. */
  recopier: (refs: { tete?: THREE.Group | null; brasD?: RefsBras; brasG?: RefsBras }) => void
}

/** Charge le personnage, le mesure et prépare la recopie des gestes. */
export function useHabillage(url: string): Habillage {
  const { scene } = useGLTF(url)
  return useMemo(() => {
    const objet = clonerSquelette(scene)
    preparer(objet)
    const s: Squelette = { objet, ...mesurer(objet) }
    const recopier: Habillage['recopier'] = (refs) => {
      if (refs.brasD) recopierBras(refs.brasD, EPAULE_D, s.brasD, s.echelle)
      if (refs.brasG) recopierBras(refs.brasG, EPAULE_G, s.brasG, s.echelle)
      // Tête : pivot du cou du robot en code (et son inclinaison de jeu, sur le groupe intérieur).
      if (s.tete && refs.tete) {
        qT.copy(refs.tete.quaternion)
        const interieur = refs.tete.children[0]
        if (interieur) qT.multiply(interieur.quaternion)
        qT.multiply(s.teteRepos)
        s.tete.quaternion.copy(qInv.copy(s.couRepos).invert()).multiply(qT)
      }
    }
    return { objet, echelle: s.echelle, recopier }
  }, [scene])
}
