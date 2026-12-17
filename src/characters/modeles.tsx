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
import { BRAS, CLAVIER, DESSUS_TOUCHES, EPAULE_D, EPAULE_G, KIT_MODELE } from './postures'
import type { RefsBras } from './rig'

export interface FichiersModele {
  /** Personnage riggé (squelette Mixamo). */
  corps: string
  /** Instrument porté (guitare, basse) : remplace celui dessiné en code. */
  porte?: string
}

declare const __EMPREINTES_MODELES__: Record<string, string>
/** Adresse d'un modèle suivie de l'empreinte de son contenu : un modèle remplacé n'est pas repris du cache. */
const v = (url: string) => (__EMPREINTES_MODELES__[url] ? `${url}?v=${__EMPREINTES_MODELES__[url]}` : url)

/** Robots qui ont déjà leur modèle importé. Les autres restent construits en code. */
const MODELES: Record<string, FichiersModele> = {
  rico: { corps: v('/models/robots/rico.glb'), porte: v('/models/instruments/guitare.glb') },
  sonny: { corps: v('/models/robots/sonny.glb') },
  teddy: { corps: v('/models/robots/teddy.glb') },
  bruno: { corps: v('/models/robots/bruno.glb') },
  tito: { corps: v('/models/robots/tito.glb') },
  nola: { corps: v('/models/robots/nola.glb') },
}

const ACTIFS = typeof location === 'undefined' || new URLSearchParams(location.search).get('modeles') !== 'code'

/** Objets tenus en main importés, à la place de ceux dessinés en code. */
const OBJETS = {
  trompette: v('/models/instruments/trompette.glb'),
  batterie: v('/models/instruments/batterie.glb'),
  piano: v('/models/instruments/piano.glb'),
}

export function objetModele(nom: keyof typeof OBJETS): string | null {
  return ACTIFS ? OBJETS[nom] : null
}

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
  for (const url of Object.values(OBJETS)) useGLTF.preload(url)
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

/** Parcourt les sommets d'un objet (maillages animés compris, dans leur pose actuelle) dans le repère de `racine`. */
function sommets(racine: THREE.Object3D, f: (v: THREE.Vector3) => void) {
  racine.updateMatrixWorld(true)
  const inverse = racine.matrixWorld.clone().invert()
  const v = new THREE.Vector3()
  racine.traverse((o) => {
    const m = o as THREE.Mesh
    if (!m.isMesh) return
    const p = m.geometry.attributes.position
    const mat = new THREE.Matrix4().multiplyMatrices(inverse, m.matrixWorld)
    for (let i = 0; i < p.count; i++) {
      if ((m as THREE.SkinnedMesh).isSkinnedMesh) (m as THREE.SkinnedMesh).getVertexPosition(i, v)
      else v.fromBufferAttribute(p, i)
      f(v.applyMatrix4(mat))
    }
  })
}

/**
 * Repère de la guitare dessinée en code : corps centré sur l'origine, manche vers +x (à y = 0,012), cordes
 * vers +z. Le modèle importé est recalé sur la même longueur (du bas du corps au bout de la tête), et son manche
 * à la hauteur de celui dessiné en code : c'est là que la main gauche va le chercher.
 */
const GUITARE_CODE = { debut: -0.25, fin: 0.865, manche: 0.012 }

export interface Instrument {
  objet: THREE.Object3D
  echelle: number
  position: [number, number, number]
  /** Dos de l'instrument (z le plus en arrière), dans le repère de l'instrument dessiné en code. */
  dos: number
}

export function useInstrumentModele(url: string): Instrument {
  const { scene } = useGLTF(url)
  return useMemo(() => {
    const objet = scene.clone(true)
    preparer(objet)
    const boite = new THREE.Box3().setFromObject(objet)
    const taille = boite.getSize(new THREE.Vector3())
    const k = (GUITARE_CODE.fin - GUITARE_CODE.debut) / taille.x
    // Manche : tranches (le long de x) nettement moins hautes que le corps et la tête.
    const n = 40
    const tranches = Array.from({ length: n }, () => ({ bas: Infinity, haut: -Infinity }))
    sommets(objet, (v) => {
      const t = tranches[Math.min(n - 1, Math.max(0, Math.floor(((v.x - boite.min.x) / taille.x) * n)))]
      t.bas = Math.min(t.bas, v.y)
      t.haut = Math.max(t.haut, v.y)
    })
    const pleines = tranches.filter((t) => t.haut > t.bas)
    const hMax = Math.max(...pleines.map((t) => t.haut - t.bas))
    const manche = pleines.filter((t) => t.haut - t.bas < hMax * 0.3).map((t) => (t.haut + t.bas) / 2).sort((a, b) => a - b)
    const yManche = manche.length ? manche[Math.floor(manche.length / 2)] : boite.getCenter(new THREE.Vector3()).y
    const centreZ = (boite.min.z + boite.max.z) / 2
    return {
      objet,
      echelle: k,
      position: [GUITARE_CODE.debut - boite.min.x * k, GUITARE_CODE.manche - yManche * k, -centreZ * k],
      dos: (boite.min.z - centreZ) * k,
    }
  }, [scene])
}

/**
 * Trompette importée, recalée sur celle dessinée en code (repère de la main droite) : axe +z, embouchure à
 * z = -0,155 et y = 0,03, pavillon à z = 0,34. Le modèle est couché le long de x (embouchure côté -x,
 * pistons vers +y) : un quart de tour autour de y l'aligne sur +z.
 */
/** Batterie importée : posée au sol, déjà inversée gauche-droite et tournée vers le public (+z) ; voir KIT_MODELE. */
export function BatterieModele({ url }: { url: string }) {
  const { scene } = useGLTF(url)
  const objet = useMemo(() => {
    const o = scene.clone(true)
    preparer(o)
    return o
  }, [scene])
  return (
    <group userData={{ horsFusion: true }}>
      <primitive object={objet} scale={KIT_MODELE.echelle} position={[KIT_MODELE.x, 0, KIT_MODELE.z]} />
    </group>
  )
}

/**
 * Piano importé (clavier sur pieds). Mesures du modèle : dessus des touches blanches à 0,573, touches de z = 0 à
 * z = 0,23 (côté +z). Un demi-tour tourne les touches vers le musicien ; l'agrandissement met les touches à la
 * hauteur de celles en code et le milieu des touches sous les mains (CLAVIER.z - 0,03).
 */
const PIANO_MODELE = { touches: 0.573, milieuTouches: 0.12 }
export function PianoModele({ url }: { url: string }) {
  const { scene } = useGLTF(url)
  const objet = useMemo(() => {
    const o = scene.clone(true)
    preparer(o)
    return o
  }, [scene])
  const k = DESSUS_TOUCHES / PIANO_MODELE.touches
  return (
    <group userData={{ horsFusion: true }}>
      <primitive object={objet} scale={k} rotation={[0, Math.PI, 0]} position={[0, 0, CLAVIER.z - 0.03 + PIANO_MODELE.milieuTouches * k]} />
    </group>
  )
}

const TROMPETTE_CODE = { embouchure: -0.155, pavillon: 0.34, branche: 0.03 }
/** Agrandie autour de l'embouchure : à côté des grosses mains des figurines, la taille du robot paraît petite. */
const AGRANDI_TROMPETTE = 1.6

export function TrompetteModele({ url }: { url: string }) {
  const { scene } = useGLTF(url)
  const { objet, k, position } = useMemo(() => {
    const objet = scene.clone(true)
    preparer(objet)
    const boite = new THREE.Box3().setFromObject(objet)
    const taille = boite.getSize(new THREE.Vector3())
    const k = ((TROMPETTE_CODE.pavillon - TROMPETTE_CODE.embouchure) / taille.x) * AGRANDI_TROMPETTE
    // Embouchure : centre des sommets du bout côté -x.
    let y = 0, z = 0, n = 0
    sommets(objet, (v) => {
      if (v.x > boite.min.x + taille.x * 0.04) return
      y += v.y
      z += v.z
      n++
    })
    y /= Math.max(1, n)
    z /= Math.max(1, n)
    // Après le quart de tour, un point (x, y, z) du modèle va en (-z, y, x) ; l'embouchure tombe à sa place.
    const position: [number, number, number] = [k * z, TROMPETTE_CODE.branche - k * y, TROMPETTE_CODE.embouchure - k * boite.min.x]
    return { objet, k, position }
  }, [scene])
  return (
    <group userData={{ horsFusion: true }}>
      <primitive object={objet} scale={k} rotation={[0, -Math.PI / 2, 0]} position={position} />
    </group>
  )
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

/** Main du modèle : orientation de repos et repère (direction des doigts, paume). */
interface MainModele {
  os: THREE.Bone
  repos: THREE.Quaternion
  base: THREE.Quaternion
  /** Longueur de la paume (poignet → base du majeur), repère du modèle. */
  paume: number
}

interface Squelette {
  objet: THREE.Object3D
  echelle: number
  brasD: BrasModele
  brasG: BrasModele
  mainD: MainModele | null
  mainG: MainModele | null
  /** Avant du ventre (z le plus en avant du torse à hauteur d'instrument), repère du corps. */
  devant: number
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

/**
 * Allongement des bras du modèle (avant-bras et main décalés le long de l'os) : ses bras courts n'atteignent pas
 * un instrument porté devant son ventre. Avec 1,25, la portée est celle du robot en code.
 */
const ALLONGE_BRAS = 1.25

function mesurer(racine: THREE.Object3D): Omit<Squelette, 'objet'> {
  racine.updateMatrixWorld(true)
  const pos = (o: THREE.Object3D) => o.getWorldPosition(new THREE.Vector3())
  const rot = (o: THREE.Object3D) => o.getWorldQuaternion(new THREE.Quaternion())
  for (const cote of ['Left', 'Right']) {
    os(racine, cote + 'ForeArm')?.position.multiplyScalar(ALLONGE_BRAS)
    os(racine, cote + 'Hand')?.position.multiplyScalar(ALLONGE_BRAS)
  }
  racine.updateMatrixWorld(true)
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
  const mainDe = (cote: 'Left' | 'Right'): MainModele | null => {
    const m = os(racine, cote + 'Hand')
    const majeur = os(racine, cote + 'HandMiddle1')
    const index = os(racine, cote + 'HandIndex1')
    const auriculaire = os(racine, cote + 'HandPinky1')
    if (!m || !majeur || !index || !auriculaire) return null
    const poignet = pos(m)
    const doigts = pos(majeur).sub(poignet)
    // Paume : perpendiculaire aux doigts et à la largeur de la main, tournée vers le corps au repos.
    const paume = new THREE.Vector3().crossVectors(doigts, pos(index).sub(pos(auriculaire))).normalize()
    if (paume.x * poignet.x > 0) paume.negate()
    // Doigts repliés vers la paume (une fois pour toutes : rien d'autre ne les anime).
    const axe = new THREE.Vector3().crossVectors(doigts, paume).normalize()
    const angles = cote === 'Left' ? [0.45, 0.6, 0.4] : [0.55, 0.8, 0.5]
    for (const doigt of ['Index', 'Middle', 'Ring', 'Pinky']) {
      for (let j = 1; j <= 3; j++) {
        const o = os(racine, cote + 'Hand' + doigt + j)
        if (!o) continue
        const w = rot(o)
        const r = new THREE.Quaternion().setFromAxisAngle(axe, angles[j - 1])
        o.quaternion.multiply(w.clone().invert().multiply(r).multiply(w))
      }
    }
    return { os: m, repos: rot(m), base: base(doigts, paume, new THREE.Quaternion()), paume: doigts.length() }
  }
  const brasD = bras('Right')
  const brasG = bras('Left')
  const tete = os(racine, 'Head') ?? null
  // Mise à l'échelle : les épaules du modèle à la hauteur de celles du robot en code.
  const echelle = EPAULE_D[1] / ((brasD.epaule.y + brasG.epaule.y) / 2)
  // Avant du ventre, là où se trouve l'instrument porté (hors bras : près de l'axe du corps).
  let devant = -Infinity
  const demiTorse = Math.abs(brasD.epaule.x - brasG.epaule.x) * 0.38
  sommets(racine, (v) => {
    const y = v.y * echelle
    if (y > 0.45 && y < 0.95 && Math.abs(v.x - (brasD.epaule.x + brasG.epaule.x) / 2) < demiTorse) devant = Math.max(devant, v.z * echelle)
  })
  const mainD = mainDe('Right')
  const mainG = mainDe('Left')
  return {
    echelle, brasD, brasG, tete, mainD, mainG, devant,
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
function recopierBras(src: RefsBras, epauleCode: readonly number[], b: BrasModele, k: number, main: MainModele | null, prise: Prise | null) {
  if (!src.haut || !src.bas) return
  // Coude et main du robot en code (repère du corps), ramenés dans le repère du modèle (÷ k).
  qH.copy(src.haut.quaternion)
  qB.copy(qH).multiply(src.bas.quaternion)
  coudeCode.set(epauleCode[0], epauleCode[1], epauleCode[2]).addScaledVector(v1.copy(BAS).applyQuaternion(qH), BRAS.haut)
  mainCode.copy(coudeCode).addScaledVector(v1.copy(BAS).applyQuaternion(qB), BRAS.bas)
  // Décalage de la prise le long du manche relevé (le geste du robot en code est conservé, juste déplacé).
  if (prise) mainCode.addScaledVector(haut, prise.decalage)
  coudeCode.multiplyScalar(1 / k)
  mainCode.multiplyScalar(1 / k)
  // Le point visé est le milieu des doigts : le poignet se place en retrait, dans l'axe voulu pour la main.
  if (prise && main) mainCode.addScaledVector(prise.doigts, -main.paume * prise.recul)
  else mainCode.addScaledVector(v1.copy(BAS).applyQuaternion(qB), (-BRAS.poignet * 0.6) / k)

  const { l1, l2 } = b
  dir.copy(mainCode).sub(b.epaule)
  const d = Math.max(0.01, Math.min(dir.length(), (l1 + l2) * 0.999))
  dir.normalize()
  // Côté vers lequel pointe le coude : celui de la prise, sinon celui du robot en code.
  if (prise?.coude) perp.copy(prise.coude)
  else perp.copy(coudeCode).sub(b.epaule)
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
  // Main : orientée selon la prise (doigts, paume) ; sinon elle garde sa pose de repos au bout de l'avant-bras.
  if (main) {
    if (prise) base(prise.doigts, prise.paume, qT).multiply(qInv.copy(main.base).invert()).multiply(main.repos)
    else qT.copy(bB).multiply(qInv.copy(b.basRepos).invert()).multiply(main.repos)
    main.os.quaternion.copy(qInv.copy(bB).invert()).multiply(qT)
  }
}

/** Orientation voulue d'une main (repère du modèle) : direction des doigts, côté de la paume, recul du poignet. */
interface Prise {
  doigts: THREE.Vector3
  paume: THREE.Vector3
  recul: number
  /** Déplacement du point visé vers le haut de l'instrument (repère du corps). */
  decalage: number
  /** Direction imposée au coude (sinon celle du robot en code). */
  coude?: THREE.Vector3
}
// Main droite : le geste du robot en code gratte au-dessus des cordes ; sur le modèle, la main descend sur les cordes.
const priseD: Prise = { doigts: new THREE.Vector3(), paume: new THREE.Vector3(), recul: 1.2, decalage: -0.085 }
const priseG: Prise = { doigts: new THREE.Vector3(), paume: new THREE.Vector3(), recul: 1.5, decalage: 0 }
const DERRIERE = new THREE.Vector3(0, 0, -1)
const haut = new THREE.Vector3()
const long = new THREE.Vector3()

/**
 * Prises sur une guitare ou une basse (son repère suit l'inclinaison du manche) : main gauche sous le manche,
 * doigts vers le haut et paume vers l'instrument ; main droite au-dessus des cordes, doigts vers le bas.
 */
function prisesPorte(porte: THREE.Object3D) {
  const a = porte.rotation.z
  haut.set(-Math.sin(a), Math.cos(a), 0)
  long.set(Math.cos(a), Math.sin(a), 0)
  priseG.doigts.copy(haut).addScaledVector(long, 0.2).normalize()
  priseG.paume.copy(DERRIERE)
  priseD.doigts.copy(haut).negate().addScaledVector(long, 0.25).normalize()
  priseD.paume.copy(DERRIERE)
}

export interface Habillage {
  objet: THREE.Object3D
  echelle: number
  /** Avant du ventre (repère du corps) : un instrument porté doit rester devant. */
  devant: number
  /** À appeler après le metteur en scène, à chaque image. */
  recopier: (refs: { tete?: THREE.Group | null; brasD?: RefsBras; brasG?: RefsBras; porte?: THREE.Group | null }) => void
}

/** Charge le personnage, le mesure et prépare la recopie des gestes. */
export function useHabillage(url: string): Habillage {
  const { scene } = useGLTF(url)
  return useMemo(() => {
    const objet = clonerSquelette(scene)
    preparer(objet)
    const s: Squelette = { objet, ...mesurer(objet) }
    const recopier: Habillage['recopier'] = (refs) => {
      const porte = refs.porte ?? null
      if (porte) prisesPorte(porte)
      if (refs.brasD) recopierBras(refs.brasD, EPAULE_D, s.brasD, s.echelle, s.mainD, porte && priseD)
      if (refs.brasG) recopierBras(refs.brasG, EPAULE_G, s.brasG, s.echelle, s.mainG, porte && priseG)
      // Tête : pivot du cou du robot en code (et son inclinaison de jeu, sur le groupe intérieur).
      if (s.tete && refs.tete) {
        qT.copy(refs.tete.quaternion)
        const interieur = refs.tete.children[0]
        if (interieur) qT.multiply(interieur.quaternion)
        qT.multiply(s.teteRepos)
        s.tete.quaternion.copy(qInv.copy(s.couRepos).invert()).multiply(qT)
      }
    }
    return { objet, echelle: s.echelle, devant: s.devant, recopier }
  }, [scene])
}
