// Cadrage : traduit chaque prise du réalisateur (realisateur.ts) en position de caméra, pour un
// cadre vertical 9:16. Une « vue » = point visé, angles (lacet autour de la scène, tangage vers le
// bas), distance et ouverture. Chaque prise va d'une vue de départ à une vue d'arrivée, en douceur.
// Fonctions pures (trigonométrie de three.js, sans rendu) : testables hors de la scène.
import * as THREE from 'three'
import donnees from '../data/realisation.json'
import type { Instrument } from '../audio/catalogue'
import { PLACES, ROBOT_PAR_INSTRUMENT, repere, type V3 } from '../scene/config'
import { priseA, type Prise, type Tournage } from './realisateur'

export interface Vue {
  cible: THREE.Vector3
  /** Angle autour de la scène (radians, 0 = face au groupe). */
  lacet: number
  /** Angle vers le bas (radians, 0 = à hauteur du point visé). */
  tangage: number
  distance: number
  /** Ouverture verticale (degrés). */
  fov: number
}

interface ReglagesType {
  nom: string
  fov: number
  tangage: [number, number]
  lacet: [number, number]
  remplissage: [[number, number], [number, number]]
  basSujet?: number
  ouverture?: number
  course?: number
  decalage?: number
}

const TYPES = donnees.types as unknown as Record<string, ReglagesType>
const BOITES = donnees.boites as unknown as Record<string, { min: V3; max: V3 }>
export const FORMAT = donnees.format[0] / donnees.format[1]
const DEG = Math.PI / 180
const DISTANCE_MIN = 1.8
const HAUTEUR_MIN = 0.35

/** Les coins de la boîte de chaque musicien, dans le monde. `bas` : on ignore ce qui est plus bas (gros plans). */
export function pointsSujets(sujets: Instrument[], bas = 0): THREE.Vector3[] {
  const points: THREE.Vector3[] = []
  for (const inst of sujets) {
    const id = ROBOT_PAR_INSTRUMENT[inst]
    const { min, max } = BOITES[id]
    for (let i = 0; i < 8; i++) {
      const local: V3 = [i & 1 ? max[0] : min[0], i & 2 ? max[1] : Math.max(min[1], bas), i & 4 ? max[2] : min[2]]
      points.push(new THREE.Vector3(...repere(id, local)))
    }
  }
  return points
}

/** Place une caméra selon une vue (sans toucher à son cadre). */
export function placer(cam: THREE.PerspectiveCamera, v: Vue) {
  const c = Math.cos(v.tangage)
  cam.position.set(v.cible.x + Math.sin(v.lacet) * c * v.distance, v.cible.y + Math.sin(v.tangage) * v.distance, v.cible.z + Math.cos(v.lacet) * c * v.distance)
  cam.position.y = Math.max(HAUTEUR_MIN, cam.position.y)
  cam.fov = v.fov
  cam.lookAt(v.cible)
  cam.updateMatrixWorld()
  cam.updateProjectionMatrix()
}

const camCalcul = new THREE.PerspectiveCamera()

/**
 * Cherche la vue qui fait tenir les points dans le cadre, avec les angles donnés : les sujets
 * occupent la part `remplissage` (largeur, hauteur) du cadre et sont centrés.
 */
export function cadrer(points: THREE.Vector3[], lacet: number, tangage: number, fov: number, aspect: number, remplissage: [number, number], decalage = 0): Vue {
  const boite = new THREE.Box3().setFromPoints(points)
  const v: Vue = { cible: boite.getCenter(new THREE.Vector3()), lacet, tangage, distance: 6, fov }
  camCalcul.aspect = aspect
  camCalcul.near = 0.05
  camCalcul.far = 500
  const p = new THREE.Vector3()
  const droite = new THREE.Vector3()
  const haut = new THREE.Vector3()
  for (let i = 0; i < 10; i++) {
    placer(camCalcul, v)
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity
    for (const q of points) {
      p.copy(q).project(camCalcul)
      x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x)
      y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y)
    }
    // Recentrage : on déplace le point visé dans le plan de l'image.
    const demiH = v.distance * Math.tan((fov * DEG) / 2)
    droite.set(1, 0, 0).applyQuaternion(camCalcul.quaternion)
    haut.set(0, 1, 0).applyQuaternion(camCalcul.quaternion)
    v.cible.addScaledVector(droite, ((x0 + x1) / 2) * demiH * aspect * 0.9).addScaledVector(haut, ((y0 + y1) / 2 - decalage) * demiH * 0.9)
    // Taille apparente ≈ 1 / distance : on corrige la distance d'autant.
    const k = Math.max((x1 - x0) / 2 / remplissage[0], (y1 - y0) / 2 / remplissage[1])
    v.distance = Math.max(DISTANCE_MIN, v.distance * k)
  }
  return v
}

/** Vues de départ et d'arrivée d'une prise. */
export function vuesPrise(prise: Prise, aspect = FORMAT): [Vue, Vue] {
  const r = TYPES[prise.final ? 'final' : prise.type]
  const points = pointsSujets(prise.sujets, r.basSujet ?? 0)
  // Gros plan et zoom : face au musicien (dans le sens où il regarde) ; sinon face au groupe.
  const face = prise.vedette ? PLACES[ROBOT_PAR_INSTRUMENT[prise.vedette]].ry : 0
  // Travelling : plus le groupe est large, plus on le serre (le cadre montre environ quatre mètres de scène).
  const largeurGroupe = new THREE.Box3().setFromPoints(points).getSize(new THREE.Vector3()).x
  const remplissage = (i: 0 | 1): [number, number] =>
    prise.type === 'travelling' ? [Math.min(r.remplissage[i][0], Math.max(1, largeurGroupe / 4)), r.remplissage[i][1]] : r.remplissage[i]
  const vue = (i: 0 | 1) => cadrer(points, face + prise.sens * r.lacet[i] * DEG, r.tangage[i] * DEG, r.fov, aspect, remplissage(i), r.decalage ?? 0)
  let v0 = vue(0)
  let v1 = vue(1)
  if (prise.type === 'zoom') {
    // Zoom lent : la caméra ne bouge pas, seule l'ouverture se resserre.
    v1 = v0
    v0 = { ...v1, cible: v1.cible.clone(), fov: (2 * Math.atan(Math.tan((v1.fov * DEG) / 2) * (r.ouverture ?? 1.8))) / DEG }
  }
  if (prise.type === 'travelling') {
    // Travelling latéral : la caméra glisse parallèlement au groupe, d'un bord à l'autre.
    const course = Math.max(0.5, largeurGroupe * (r.course ?? 0.3))
    const droite = new THREE.Vector3(Math.cos(v0.lacet), 0, -Math.sin(v0.lacet))
    v0 = { ...v0, cible: v0.cible.clone().addScaledVector(droite, -prise.sens * course) }
    v1 = { ...v0, cible: v1.cible.clone().addScaledVector(droite, prise.sens * course), distance: v1.distance }
  }
  return [v0, v1]
}

/** Mélange de deux vues (t entre 0 et 1). */
export function melangerVues(a: Vue, b: Vue, t: number): Vue {
  const l = (x: number, y: number) => x + (y - x) * t
  return { cible: a.cible.clone().lerp(b.cible, t), lacet: l(a.lacet, b.lacet), tangage: l(a.tangage, b.tangage), distance: l(a.distance, b.distance), fov: l(a.fov, b.fov) }
}

const douceur = (t: number) => 0.5 - 0.5 * Math.cos(Math.PI * t)
const cache = new WeakMap<Prise, { aspect: number; vues: [Vue, Vue] }>()
function vuesEnCache(prise: Prise, aspect: number) {
  let c = cache.get(prise)
  if (!c || c.aspect !== aspect) cache.set(prise, (c = { aspect, vues: vuesPrise(prise, aspect) }))
  return c.vues
}

/**
 * La vue de la caméra à la position `mesures` du morceau (décimale), avec une légère respiration
 * « caméra à l'épaule » qui donne le côté filmé en direct. `respiration` = false pour les tests.
 */
export function vueA(t: Tournage, mesures: number, aspect = FORMAT, respiration = true): { vue: Vue; index: number } {
  const { prise, index, progression } = priseA(t, mesures)
  const [v0, v1] = vuesEnCache(prise, aspect)
  // Plan final : le recul ralentit jusqu'à l'arrêt ; sinon accélération et freinage doux.
  const e = prise.final ? 1 - Math.pow(1 - progression, 2) : douceur(progression)
  let vue = melangerVues(v0, v1, e)
  if (prise.transition === 'glisse' && index > 0) {
    const g = (mesures - prise.debut) / donnees.glisse
    if (g < 1) vue = melangerVues(vuesEnCache(t.prises[index - 1], aspect)[1], vue, douceur(Math.max(0, g)))
  }
  if (respiration) {
    const s = mesures * 2.4
    const r = donnees.respiration
    vue.lacet += r.lacet * DEG * (Math.sin(s * 0.53) * 0.7 + Math.sin(s * 1.31 + 1) * 0.3)
    vue.tangage += r.tangage * DEG * (Math.sin(s * 0.71 + 2) * 0.7 + Math.sin(s * 1.7) * 0.3)
    vue.cible.y += r.metres * Math.sin(s * 0.9 + 0.5)
  }
  return { vue, index }
}
