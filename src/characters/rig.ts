// Articulation des bras : épaule → coude → main, résolue par cinématique inverse à deux segments.
// On donne où doit aller la main (et, pour une baguette, où elle pointe) ; le coude se place tout seul.
// Utilisé au montage (pose de départ) et à chaque image par le metteur en scène, sans passer par React.
import * as THREE from 'three'
import { BRAS } from './postures'

/** Pivots d'un bras : épaule (segment haut), coude (avant-bras), main (et ce qu'elle tient). */
export interface RefsBras {
  haut: THREE.Group | null
  bas: THREE.Group | null
  main: THREE.Group | null
}

const BAS = new THREE.Vector3(0, -1, 0)
const AXE_MAIN = new THREE.Vector3(0, 0, 1)
// Vecteurs et quaternions de travail (aucune allocation par image).
const dir = new THREE.Vector3()
const perp = new THREE.Vector3()
const coude = new THREE.Vector3()
const main = new THREE.Vector3()
const d1 = new THREE.Vector3()
const d2 = new THREE.Vector3()
const local = new THREE.Vector3()
const qInv = new THREE.Quaternion()
const qMonde = new THREE.Quaternion()

export interface Orientation { haut: THREE.Quaternion; bas: THREE.Quaternion; main: THREE.Quaternion }

/**
 * Calcule l'orientation des trois pivots d'un bras.
 * `epaule`, `cible`, `pole` et `pointe` sont dans le repère du corps. `pointe` : direction de ce que tient
 * la main (baguette) ; sinon la main prolonge l'avant-bras.
 */
export function orienterBras(epaule: THREE.Vector3, cible: THREE.Vector3, pole: THREE.Vector3, pointe: THREE.Vector3 | null, sortie: Orientation) {
  const l1 = BRAS.haut, l2 = BRAS.bas
  dir.copy(cible).sub(epaule)
  const d = Math.max(0.05, Math.min(dir.length(), l1 + l2 - 0.002))
  dir.normalize()
  // Position du coude : dans le plan (épaule, main, pôle), à la jonction des deux segments.
  const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d)
  const h = Math.sqrt(Math.max(0, l1 * l1 - a * a))
  perp.copy(pole).addScaledVector(dir, -pole.dot(dir))
  if (perp.lengthSq() < 1e-8) perp.set(0, 0, -1)
  perp.normalize()
  coude.copy(epaule).addScaledVector(dir, a).addScaledVector(perp, h)
  main.copy(epaule).addScaledVector(dir, d)
  // Segment haut : son axe −y vise le coude.
  d1.copy(coude).sub(epaule).normalize()
  sortie.haut.setFromUnitVectors(BAS, d1)
  // Avant-bras : son axe −y (dans le repère du segment haut) vise la main.
  d2.copy(main).sub(coude).normalize()
  qInv.copy(sortie.haut).invert()
  local.copy(d2).applyQuaternion(qInv)
  sortie.bas.setFromUnitVectors(BAS, local)
  // Main : son axe z suit la baguette, ou l'avant-bras. Repère local = (haut × bas)⁻¹ × orientation voulue.
  qMonde.setFromUnitVectors(AXE_MAIN, pointe ? d1.copy(pointe).normalize() : d2)
  sortie.main.copy(sortie.bas).invert().multiply(qInv).multiply(qMonde)
  return sortie
}

const travail: Orientation = { haut: new THREE.Quaternion(), bas: new THREE.Quaternion(), main: new THREE.Quaternion() }

/** Applique directement l'articulation à un bras monté. */
export function poserBras(b: RefsBras, epaule: THREE.Vector3, cible: THREE.Vector3, pole: THREE.Vector3, pointe: THREE.Vector3 | null) {
  if (!b.haut || !b.bas || !b.main) return
  orienterBras(epaule, cible, pole, pointe, travail)
  b.haut.quaternion.copy(travail.haut)
  b.bas.quaternion.copy(travail.bas)
  b.main.quaternion.copy(travail.main)
}
