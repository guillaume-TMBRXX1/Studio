// Fusion des maillages fixes : regroupe en un seul maillage toutes les pièces d'une partie du robot
// qui partagent la même matière. Un robot passe ainsi d'environ 110 appels de dessin à une vingtaine,
// ce qui compte beaucoup sur téléphone. Chaque partie (corps, tête, bras, instrument) reste un groupe
// distinct, donc animable séparément.
import { useLayoutEffect, useRef, type ReactNode } from 'react'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

/** Empreinte d'une matière : deux matières identiques (hors identifiant) peuvent être fusionnées. */
function empreinte(m: THREE.Material) {
  const json = m.toJSON() as unknown as Record<string, unknown>
  delete json.uuid
  delete json.metadata
  return JSON.stringify(json)
}

/** Copie de la géométrie ne gardant que position, normale et uv, indexée, dans le repère du groupe. */
function preparer(g: THREE.BufferGeometry, matrice: THREE.Matrix4) {
  const copie = new THREE.BufferGeometry()
  copie.setAttribute('position', g.getAttribute('position').clone())
  const n = g.getAttribute('position').count
  copie.setAttribute('normal', g.getAttribute('normal')?.clone() ?? new THREE.BufferAttribute(new Float32Array(n * 3), 3))
  copie.setAttribute('uv', g.getAttribute('uv')?.clone() ?? new THREE.BufferAttribute(new Float32Array(n * 2), 2))
  copie.setIndex(g.index ? g.index.clone() : Array.from({ length: n }, (_, i) => i))
  copie.applyMatrix4(matrice)
  if (!g.getAttribute('normal')) copie.computeVertexNormals()
  return copie
}

export function Fusion({ children, actif = true }: { children: ReactNode; actif?: boolean }) {
  const groupe = useRef<THREE.Group>(null)
  // Pas de tableau de dépendances : on refait la fusion après chaque rendu (pose, yeux… changent les pièces).
  useLayoutEffect(() => {
    const g = groupe.current
    if (!g || !actif) return
    g.updateWorldMatrix(true, true)
    const inverse = g.matrixWorld.clone().invert()
    const lots = new Map<string, { matiere: THREE.Material; morceaux: THREE.BufferGeometry[]; ombre: boolean; recoit: boolean; sources: THREE.Mesh[] }>()
    // Parcours de l'arbre, en sautant les sous-parties animées (userData.horsFusion).
    const parcourir = (o: THREE.Object3D, f: (o: THREE.Object3D) => void) => {
      if (o !== g && o.userData.horsFusion) return
      f(o)
      for (const enfant of o.children) parcourir(enfant, f)
    }
    parcourir(g, (o) => {
      const m = o as THREE.Mesh
      if (!m.isMesh || !o.visible || Array.isArray(m.material)) return
      const mat = m.material as THREE.Material
      if (mat.transparent) return // les pièces transparentes gardent leur tri d'affichage
      const matrice = inverse.clone().multiply(m.matrixWorld)
      if (matrice.determinant() < 0) return // une échelle négative inverserait les faces
      const cle = empreinte(mat)
      let lot = lots.get(cle)
      if (!lot) lots.set(cle, (lot = { matiere: mat, morceaux: [], ombre: false, recoit: false, sources: [] }))
      lot.morceaux.push(preparer(m.geometry, matrice))
      lot.ombre ||= m.castShadow
      lot.recoit ||= m.receiveShadow
      lot.sources.push(m)
    })
    const fusionnes: THREE.Mesh[] = []
    for (const lot of lots.values()) {
      if (lot.sources.length < 2) {
        lot.morceaux.forEach((x) => x.dispose())
        continue
      }
      const geo = mergeGeometries(lot.morceaux)
      lot.morceaux.forEach((x) => x.dispose())
      if (!geo) continue
      const maillage = new THREE.Mesh(geo, lot.matiere)
      maillage.castShadow = lot.ombre
      maillage.receiveShadow = lot.recoit
      maillage.userData.fusion = true
      lot.sources.forEach((s) => (s.visible = false))
      g.add(maillage)
      fusionnes.push(maillage)
    }
    return () => {
      for (const m of fusionnes) {
        g.remove(m)
        m.geometry.dispose()
      }
      for (const lot of lots.values()) lot.sources.forEach((s) => (s.visible = true))
    }
  })
  return <group ref={groupe}>{children}</group>
}
