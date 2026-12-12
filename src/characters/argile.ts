// Outils « pâte à modeler » : texture de grain, déformations organiques, pose d'éléments sur une surface.
import * as THREE from 'three'

/* ------------------------------------------------------------------ */
/* Textures procédurales (générées une seule fois, sans fichier).       */
/* ------------------------------------------------------------------ */

/** Petit générateur pseudo-aléatoire reproductible. */
function alea(graine: number) {
  let s = graine >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 4294967296
  }
}

/** Dessine des taches répétables (raccord sans couture sur les bords). */
function taches(ctx: CanvasRenderingContext2D, T: number, n: number, rMin: number, rMax: number, couleurs: string[], r: () => number) {
  for (let i = 0; i < n; i++) {
    const x = r() * T, y = r() * T
    const rad = rMin + r() * (rMax - rMin)
    ctx.fillStyle = couleurs[Math.floor(r() * couleurs.length)]
    for (const dx of [-T, 0, T]) for (const dy of [-T, 0, T]) {
      ctx.beginPath()
      ctx.ellipse(x + dx, y + dy, rad, rad * (0.6 + r() * 0.5), r() * Math.PI, 0, Math.PI * 2)
      ctx.fill()
    }
  }
}

/** Applique un flou à tout le canevas en une seule passe (avec raccord sur les bords). */
function flouter(c: HTMLCanvasElement, px: number) {
  const T = c.width
  const tmp = document.createElement('canvas')
  tmp.width = tmp.height = T
  const t = tmp.getContext('2d')!
  t.filter = `blur(${px}px)`
  for (const dx of [-T, 0, T]) for (const dy of [-T, 0, T]) t.drawImage(c, dx, dy)
  const ctx = c.getContext('2d')!
  ctx.clearRect(0, 0, T, T)
  ctx.drawImage(tmp, 0, 0)
}

/** Petites traces courbes, comme des empreintes de doigts dans la pâte. */
function traces(ctx: CanvasRenderingContext2D, T: number, n: number, couleur: string, r: () => number) {
  ctx.strokeStyle = couleur
  ctx.lineCap = 'round'
  for (let i = 0; i < n; i++) {
    const x = r() * T, y = r() * T, rad = 8 + r() * 26, a0 = r() * Math.PI * 2
    ctx.lineWidth = 0.6 + r() * 1.4
    for (const dx of [-T, 0, T]) for (const dy of [-T, 0, T]) {
      ctx.beginPath()
      ctx.arc(x + dx, y + dy, rad, a0, a0 + 0.6 + r() * 1.2)
      ctx.stroke()
    }
  }
}

let cacheRelief: THREE.Texture | null = null
let cacheMarbre: THREE.Texture | null = null

/** Carte de relief : grain fin + traces de modelage. */
export function texRelief(): THREE.Texture {
  if (cacheRelief) return cacheRelief
  const T = 512
  const c = document.createElement('canvas')
  c.width = c.height = T
  const ctx = c.getContext('2d')!
  const r = alea(7)
  ctx.fillStyle = '#808080'
  ctx.fillRect(0, 0, T, T)
  taches(ctx, T, 2600, 1, 3.2, ['rgba(255,255,255,0.10)', 'rgba(0,0,0,0.10)'], r)
  taches(ctx, T, 160, 6, 18, ['rgba(255,255,255,0.05)', 'rgba(0,0,0,0.05)'], r)
  traces(ctx, T, 90, 'rgba(0,0,0,0.12)', r)
  flouter(c, 1.2)
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(2, 2)
  cacheRelief = t
  return t
}

/** Carte de couleur : légères marbrures claires/foncées, multipliées à la couleur. */
export function texMarbre(): THREE.Texture {
  if (cacheMarbre) return cacheMarbre
  const T = 512
  const c = document.createElement('canvas')
  c.width = c.height = T
  const ctx = c.getContext('2d')!
  const r = alea(21)
  ctx.fillStyle = '#f4f4f4'
  ctx.fillRect(0, 0, T, T)
  taches(ctx, T, 90, 14, 46, ['rgba(255,255,255,0.4)', 'rgba(222,222,222,0.22)'], r)
  flouter(c, 10)
  taches(ctx, T, 1400, 0.6, 1.6, ['rgba(255,255,255,0.45)', 'rgba(170,170,170,0.18)'], r)
  flouter(c, 0.6)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(2, 2)
  cacheMarbre = t
  return t
}

/** Texture de rayures (écharpe, bandeau). */
export function texRayures(couleurs: string[], n = 8, vertical = false): THREE.Texture {
  const T = 256
  const c = document.createElement('canvas')
  c.width = c.height = T
  const ctx = c.getContext('2d')!
  const pas = T / n
  for (let i = 0; i < n; i++) {
    ctx.fillStyle = couleurs[i % couleurs.length]
    if (vertical) ctx.fillRect(i * pas, 0, pas, T)
    else ctx.fillRect(0, i * pas, T, pas)
  }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  return t
}

/* ------------------------------------------------------------------ */
/* Déformation organique : la forme n'est plus parfaitement géométrique. */
/* ------------------------------------------------------------------ */

/** Bruit lisse 3D, simple et reproductible (somme de sinus décalés). */
export function bruit(x: number, y: number, z: number, graine = 0) {
  const g = graine * 1.618
  return (
    Math.sin(x * 1.7 + g + Math.sin(y * 2.3 + g * 0.7)) * 0.5 +
    Math.sin(y * 2.1 - g * 1.3 + Math.sin(z * 1.9)) * 0.3 +
    Math.sin(z * 2.6 + g * 0.4 + Math.sin(x * 1.3 - g)) * 0.2
  )
}

/**
 * Pousse chaque sommet le long de sa normale selon un bruit lisse.
 * Les sommets confondus (coutures) bougent ensemble : pas de fissure.
 */
export function deformer(g: THREE.BufferGeometry, amplitude: number, frequence = 3, graine = 0) {
  g.computeVertexNormals()
  const pos = g.attributes.position as THREE.BufferAttribute
  const nor = g.attributes.normal as THREE.BufferAttribute
  // Normales moyennées par position (évite les fissures sur les coutures).
  const cle = (i: number) => `${pos.getX(i).toFixed(4)},${pos.getY(i).toFixed(4)},${pos.getZ(i).toFixed(4)}`
  const somme = new Map<string, THREE.Vector3>()
  for (let i = 0; i < pos.count; i++) {
    const k = cle(i)
    const v = somme.get(k) ?? new THREE.Vector3()
    v.x += nor.getX(i); v.y += nor.getY(i); v.z += nor.getZ(i)
    somme.set(k, v)
  }
  const nouv: number[] = []
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i)
    const n = somme.get(cle(i))!.clone().normalize()
    const d = bruit(x * frequence, y * frequence, z * frequence, graine) * amplitude
    nouv.push(x + n.x * d, y + n.y * d, z + n.z * d)
  }
  for (let i = 0; i < pos.count; i++) pos.setXYZ(i, nouv[i * 3], nouv[i * 3 + 1], nouv[i * 3 + 2])
  pos.needsUpdate = true
  g.computeVertexNormals()
  lisserCoutures(g)
  return g
}

/** Moyenne les normales des sommets superposés (rend les coutures invisibles). */
export function lisserCoutures(g: THREE.BufferGeometry) {
  const pos = g.attributes.position as THREE.BufferAttribute
  const nor = g.attributes.normal as THREE.BufferAttribute
  const cle = (i: number) => `${pos.getX(i).toFixed(4)},${pos.getY(i).toFixed(4)},${pos.getZ(i).toFixed(4)}`
  const somme = new Map<string, THREE.Vector3>()
  for (let i = 0; i < pos.count; i++) {
    const k = cle(i)
    const v = somme.get(k) ?? new THREE.Vector3()
    v.x += nor.getX(i); v.y += nor.getY(i); v.z += nor.getZ(i)
    somme.set(k, v)
  }
  for (let i = 0; i < pos.count; i++) {
    const n = somme.get(cle(i))!.clone().normalize()
    nor.setXYZ(i, n.x, n.y, n.z)
  }
  nor.needsUpdate = true
}

/** Transforme une sphère en « cube moelleux » (super-ellipsoïde). */
export function cubeMoelleux(l: number, h: number, p: number, rondeur = 0.42, segments = 64) {
  const g = new THREE.SphereGeometry(1, segments, segments / 2 + 8)
  const pos = g.attributes.position as THREE.BufferAttribute
  const f = (v: number) => Math.sign(v) * Math.pow(Math.abs(v), rondeur)
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i)
    // Légèrement plus large en haut qu'en bas, comme une guimauve tassée.
    const evase = 1 + 0.05 * y
    pos.setXYZ(i, f(x) * (l / 2) * evase, f(y) * (h / 2), f(z) * (p / 2) * evase)
  }
  g.computeVertexNormals()
  lisserCoutures(g)
  return g
}

/**
 * Tube dont l'épaisseur varie le long de la courbe (arche du pianiste).
 * rayon(u) donne le rayon pour u ∈ [0, 1].
 */
export function tubeVariable(courbe: THREE.Curve<THREE.Vector3>, rayon: (u: number) => number, nU = 120, nV = 40) {
  const cadres = courbe.computeFrenetFrames(nU, false)
  const pos: number[] = [], uv: number[] = [], idx: number[] = []
  for (let i = 0; i <= nU; i++) {
    const u = i / nU
    const c = courbe.getPointAt(u)
    const N = cadres.normals[i], B = cadres.binormals[i]
    const r = rayon(u)
    for (let j = 0; j <= nV; j++) {
      const a = (j / nV) * Math.PI * 2
      const cx = -Math.cos(a), sy = Math.sin(a)
      pos.push(c.x + r * (cx * N.x + sy * B.x), c.y + r * (cx * N.y + sy * B.y), c.z + r * (cx * N.z + sy * B.z))
      uv.push(u * 3, j / nV)
    }
  }
  for (let i = 0; i < nU; i++) for (let j = 0; j < nV; j++) {
    const a = i * (nV + 1) + j, b = a + nV + 1
    idx.push(a, b, a + 1, b, b + 1, a + 1)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex(idx)
  g.computeVertexNormals()
  lisserCoutures(g)
  return g
}

/* ------------------------------------------------------------------ */
/* Pose d'un élément (œil, joue…) exactement sur la surface du corps.   */
/* ------------------------------------------------------------------ */

export interface PointSurface {
  p: THREE.Vector3
  q: THREE.Quaternion
}

const AVANT = new THREE.Vector3(0, 0, 1)

/**
 * Lance un rayon depuis l'avant (vers -z) sur la géométrie transformée,
 * et renvoie le point touché + une orientation qui suit la surface.
 * `redresse` (0..1) ramène l'orientation vers l'avant pour garder un regard face caméra.
 */
export function surSurface(
  g: THREE.BufferGeometry,
  x: number,
  y: number,
  xf: { position?: [number, number, number]; scale?: [number, number, number]; rotation?: [number, number, number] } = {},
  redresse = 0.45,
): PointSurface {
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }))
  if (xf.position) m.position.set(...xf.position)
  if (xf.scale) m.scale.set(...xf.scale)
  if (xf.rotation) m.rotation.set(...xf.rotation)
  m.updateMatrixWorld(true)
  const rc = new THREE.Raycaster(new THREE.Vector3(x, y, 20), new THREE.Vector3(0, 0, -1))
  const hit = rc.intersectObject(m)[0]
  if (!hit || !hit.face) return { p: new THREE.Vector3(x, y, 0), q: new THREE.Quaternion() }
  const n = hit.face.normal.clone().transformDirection(m.matrixWorld)
  n.lerp(AVANT, redresse).normalize()
  return { p: hit.point.clone(), q: new THREE.Quaternion().setFromUnitVectors(AVANT, n) }
}
