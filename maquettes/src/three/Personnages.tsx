// Les 5 musiciens, modelés en code comme de la pâte à modeler : formes irrégulières, grain,
// joues rosées et un accessoire propre à chacun. Aucun modèle externe.
// Origine de chaque personnage : au sol, sous son centre. Il regarde vers +z.
import { useMemo, type ReactNode } from 'react'
import * as THREE from 'three'
import { PERSOS } from '../theme'
import { Pate, Tissu, Laque } from './materiaux'
import { Visage, type Bouche } from './Visage'
import { deformer, cubeMoelleux, tubeVariable, texRayures, surSurface, lisserCoutures } from './argile'

export type Pose = 'repos' | 'joue'

type V3 = [number, number, number]

/** Couleurs des accessoires. */
export const ACCESSOIRES = {
  bandeau: '#F3E7CF',
  bandeauRayure: '#3F70D6',
  bonnet: '#E2A63A',
  bob: '#2F3B61',
  bobRuban: '#E2A63A',
  lunettes: '#2A1E19',
  noeud: '#8C2F3F',
  echarpe: ['#EE7A5F', '#EE7A5F', '#F6EBD9', '#F6EBD9'],
}

/* ------------------------------------------------------------------ */
/* Pièces communes                                                      */
/* ------------------------------------------------------------------ */

/** Géométrie de moignon : petite gélule un peu bosselée, plus ronde au bout. */
function useMoignon(r: number, long: number, graine: number) {
  return useMemo(() => {
    const g = new THREE.CapsuleGeometry(r, long, 10, 20)
    const pos = g.attributes.position as THREE.BufferAttribute
    for (let i = 0; i < pos.count; i++) {
      // Le bout (y négatif) est un peu plus dodu que l'épaule.
      const y = pos.getY(i)
      const k = 1 + 0.18 * (-y / (long / 2 + r))
      pos.setXYZ(i, pos.getX(i) * k, y, pos.getZ(i) * k)
    }
    g.translate(0, -long / 2, 0)
    return deformer(g, r * 0.08, 6, graine)
  }, [r, long, graine])
}

/** Petit bras en moignon qui pivote depuis l'épaule. angle = écartement (z), avant = bascule vers l'avant (x). */
export function Moignon({
  a, angle = 0, avant = 0, long = 0.2, r = 0.085, color, graine = 0, children,
}: {
  a: V3; angle?: number; avant?: number; long?: number; r?: number; color: string; graine?: number; children?: ReactNode
}) {
  const g = useMoignon(r, long, graine)
  return (
    <group position={a} rotation={[avant, 0, angle]}>
      <mesh geometry={g} castShadow>
        <Pate color={color} />
      </mesh>
      {children && <group position={[0, -long - r * 0.7, 0]}>{children}</group>}
    </group>
  )
}

/** Pied arrondi, légèrement aplati et irrégulier. */
function Pied({ p, color, s = [0.17, 0.08, 0.21], graine = 0 }: { p: V3; color: string; s?: V3; graine?: number }) {
  const g = useMemo(() => deformer(new THREE.SphereGeometry(1, 32, 20), 0.06, 3, graine), [graine])
  return (
    <mesh geometry={g} position={p} scale={s} castShadow receiveShadow>
      <Pate color={color} />
    </mesh>
  )
}

/** Enveloppe commune : écrasement / étirement depuis le sol. */
function Corps({ echelle = [1, 1, 1], rotation = [0, 0, 0], children }: { echelle?: V3; rotation?: V3; children: ReactNode }) {
  return (
    <group scale={echelle} rotation={rotation}>
      {children}
    </group>
  )
}

/** Baguette de batterie (bois clair, olive au bout). */
function Baguette({ inclinaison = 0.4 }: { inclinaison?: number }) {
  return (
    <group rotation={[inclinaison, 0, 0]} position={[0, -0.04, 0.05]}>
      <mesh position={[0, -0.24, 0]} castShadow>
        <cylinderGeometry args={[0.014, 0.021, 0.5, 12]} />
        <meshStandardMaterial color="#E9D6B5" roughness={0.6} />
      </mesh>
      <mesh position={[0, -0.5, 0]}>
        <sphereGeometry args={[0.022, 12, 8]} />
        <meshStandardMaterial color="#E9D6B5" roughness={0.6} />
      </mesh>
    </group>
  )
}

/* ------------------------------------------------------------------ */
/* Batteur : galet large et trapu, terracotta. Accessoire : bandeau.    */
/* ------------------------------------------------------------------ */
const BAT = { sx: 0.92, haut: 0.7, bas: 0.52, sz: 0.76, cy: 0.6 }

/** Point du galet (avant bruit) pour une latitude yu ∈ [-1, 1] et un angle a, poussé de `ecart` vers l'extérieur. */
function pointGalet(yu: number, a: number, ecart: number): THREE.Vector3 {
  const s = Math.sqrt(Math.max(0, 1 - yu * yu))
  const ux = Math.cos(a) * s, uz = Math.sin(a) * s
  const haut = yu < 0 ? BAT.bas : BAT.haut
  const p = new THREE.Vector3(ux * BAT.sx * (1 - 0.04 * yu), yu * haut, uz * BAT.sz + (yu > 0 ? 0.06 * yu * yu : 0))
  const n = new THREE.Vector3(ux / BAT.sx, yu / haut, uz / BAT.sz).normalize()
  return p.addScaledVector(n, ecart)
}

/** Géométrie du bandeau : une bande bombée posée sur le haut du galet. */
function bandeauGalet() {
  const nA = 128, nV = 12, y0 = 0.5, y1 = 0.76
  const pos: number[] = [], uv: number[] = [], idx: number[] = []
  for (let i = 0; i <= nV; i++) {
    const v = i / nV
    const yu = y0 + (y1 - y0) * v
    const ep = 0.022 + 0.03 * Math.sqrt(Math.sin(Math.PI * v))
    for (let j = 0; j <= nA; j++) {
      const p = pointGalet(yu, (j / nA) * Math.PI * 2, ep)
      pos.push(p.x, p.y, p.z)
      uv.push(j / nA, v)
    }
  }
  for (let i = 0; i < nV; i++) for (let j = 0; j < nA; j++) {
    const a = i * (nA + 1) + j, b = a + nA + 1
    idx.push(a, b, a + 1, b, b + 1, a + 1)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex(idx)
  g.computeVertexNormals()
  lisserCoutures(g)
  const noeud = pointGalet((y0 + y1) / 2, 0.15, 0.07)
  return { bande: g, noeud: noeud.toArray() as V3 }
}

export function Batteur({ pose = 'repos', bouche, baguettes = false }: { pose?: Pose; bouche?: Bouche; baguettes?: boolean }) {
  const c = PERSOS.batteur
  const geo = useMemo(() => {
    const g = new THREE.SphereGeometry(1, 96, 64)
    const pos = g.attributes.position as THREE.BufferAttribute
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i)
      // Dessous aplati, dessus bombé et un peu décalé vers l'avant : un vrai galet.
      const yy = y < 0 ? y * BAT.bas : y * BAT.haut
      const avance = y > 0 ? 0.06 * y * y : 0
      pos.setXYZ(i, x * BAT.sx * (1 - 0.04 * y), yy, z * BAT.sz + avance)
    }
    g.computeVertexNormals()
    lisserCoutures(g)
    return deformer(g, 0.028, 2.2, 1)
  }, [])
  const xf = { position: [0, BAT.cy, 0] as V3 }
  const joue = pose === 'joue'

  // Bandeau : bande calculée sur la surface même du galet, nouée sur le côté droit.
  const rayures = useMemo(
    () => texRayures([ACCESSOIRES.bandeau, ACCESSOIRES.bandeau, ACCESSOIRES.bandeauRayure, ACCESSOIRES.bandeau, ACCESSOIRES.bandeau, ACCESSOIRES.bandeau, ACCESSOIRES.bandeauRayure, ACCESSOIRES.bandeau], 8),
    [],
  )
  const { bande, noeud } = useMemo(() => bandeauGalet(), [])
  return (
    <Corps echelle={joue ? [1.06, 0.92, 1.04] : [1, 1, 1]} rotation={joue ? [0.06, 0, -0.05] : [0, 0, 0]}>
      <mesh geometry={geo} position={xf.position} castShadow receiveShadow>
        <Pate color={c} />
      </mesh>
      <Visage
        geo={geo}
        xf={xf}
        y={BAT.cy + 0.2}
        ecart={0.2}
        r={0.058}
        dyBouche={0.13}
        bouche={bouche ?? (joue ? 'ouvert' : 'sourire')}
      />

      {/* Bandeau rayé */}
      <group position={[0, BAT.cy, 0]}>
        <mesh geometry={bande} castShadow>
          <Tissu color="#ffffff" map={rayures} />
        </mesh>
        {/* Nœud sur le côté droit, deux pans qui retombent */}
        <group position={noeud}>
          <mesh scale={[0.06, 0.075, 0.065]}>
            <sphereGeometry args={[1, 16, 12]} />
            <Tissu color={ACCESSOIRES.bandeau} />
          </mesh>
          <mesh position={[0.06, -0.12, 0.0]} rotation={[0.2, 0, 0.45]} scale={[1, 1, 0.45]} castShadow>
            <capsuleGeometry args={[0.042, 0.16, 6, 12]} />
            <Tissu color={ACCESSOIRES.bandeau} />
          </mesh>
          <mesh position={[0.04, -0.09, -0.07]} rotation={[-0.3, 0, 0.75]} scale={[1, 1, 0.45]} castShadow>
            <capsuleGeometry args={[0.038, 0.13, 6, 12]} />
            <Tissu color={ACCESSOIRES.bandeau} />
          </mesh>
        </group>
      </group>

      {joue ? (
        <>
          <Moignon a={[-0.84, 0.66, 0.12]} angle={-2.3} avant={-0.4} color={c} r={0.1} long={0.2} graine={11}>
            {baguettes && <Baguette inclinaison={-0.4} />}
          </Moignon>
          <Moignon a={[0.84, 0.62, 0.16]} angle={0.5} avant={-1.1} color={c} r={0.1} long={0.2} graine={12}>
            {baguettes && <Baguette inclinaison={0.9} />}
          </Moignon>
        </>
      ) : (
        <>
          <Moignon a={[-0.86, 0.6, 0.05]} angle={-0.35} color={c} r={0.1} long={0.18} graine={11}>
            {baguettes && <Baguette />}
          </Moignon>
          <Moignon a={[0.86, 0.6, 0.05]} angle={0.35} color={c} r={0.1} long={0.18} graine={12}>
            {baguettes && <Baguette />}
          </Moignon>
        </>
      )}
      <Pied p={[-0.34, 0.07, 0.24]} color={c} s={[0.22, 0.09, 0.25]} graine={13} />
      <Pied p={[0.34, 0.07, 0.24]} color={c} s={[0.22, 0.09, 0.25]} graine={14} />
    </Corps>
  )
}

/* ------------------------------------------------------------------ */
/* Bassiste : grande goutte allongée, vert sauge. Accessoire : bonnet.  */
/* ------------------------------------------------------------------ */
const H_GOUTTE = 2.0
const R_GOUTTE = 0.8
const BASE_GOUTTE = 0.1
const T_BONNET = 0.73
/** Rayon de la goutte à la hauteur relative t (0 = bas, 1 = pointe). */
const rayonGoutte = (t: number) => R_GOUTTE * 2 * Math.sqrt(Math.max(0, t * (1 - t))) * (1 - 0.66 * t)

/** Bonnet côtelé qui épouse la pointe de la goutte. */
function Bonnet() {
  const geo = useMemo(() => {
    const pts: THREE.Vector2[] = []
    const n = 40
    for (let i = 0; i <= n; i++) {
      const t = T_BONNET + (1 - T_BONNET) * (i / n)
      // Le bonnet est un peu plus ample que la goutte, avec un sommet arrondi.
      const r = (rayonGoutte(t) + 0.045) * (t > 0.97 ? Math.sqrt((1 - t) / 0.03) : 1)
      pts.push(new THREE.Vector2(Math.max(r, 0.0001), t * H_GOUTTE + (t - T_BONNET) * 0.12))
    }
    const g = new THREE.LatheGeometry(pts, 96)
    // Côtes du tricot.
    const pos = g.attributes.position as THREE.BufferAttribute
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i)
      const a = Math.atan2(z, x)
      const k = 1 + 0.035 * Math.cos(a * 22)
      pos.setXYZ(i, x * k, pos.getY(i), z * k)
    }
    g.computeVertexNormals()
    lisserCoutures(g)
    return g
  }, [])
  const yRebord = T_BONNET * H_GOUTTE
  const rRebord = rayonGoutte(T_BONNET) + 0.05
  const pompon = useMemo(() => deformer(new THREE.SphereGeometry(0.15, 40, 30), 0.03, 12, 5), [])
  const yHaut = H_GOUTTE + (1 - T_BONNET) * 0.12
  return (
    <group position={[0, BASE_GOUTTE, 0]}>
      <mesh geometry={geo} castShadow>
        <Tissu color={ACCESSOIRES.bonnet} />
      </mesh>
      {/* Rebord retourné */}
      <mesh position={[0, yRebord + 0.03, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <torusGeometry args={[rRebord, 0.075, 16, 96]} />
        <Tissu color={ACCESSOIRES.bonnet} />
      </mesh>
      {/* Pompon qui retombe un peu sur le côté */}
      <mesh geometry={pompon} position={[0.07, yHaut + 0.06, 0]} castShadow>
        <Tissu color="#F3E4C4" />
      </mesh>
    </group>
  )
}

export function Bassiste({ pose = 'repos', bouche, bonnet = true }: { pose?: Pose; bouche?: Bouche; bonnet?: boolean }) {
  const c = PERSOS.bassiste
  const geo = useMemo(() => {
    const pts: THREE.Vector2[] = []
    const n = 90
    for (let i = 0; i <= n; i++) {
      const t = i / n
      pts.push(new THREE.Vector2(Math.max(rayonGoutte(t), 0.0001), t * H_GOUTTE))
    }
    const g = new THREE.LatheGeometry(pts, 80)
    lisserCoutures(g)
    return deformer(g, 0.022, 2.6, 2)
  }, [])
  const xf = { position: [0, BASE_GOUTTE, 0] as V3 }
  const joue = pose === 'joue'
  const ey = BASE_GOUTTE + 0.62 * H_GOUTTE
  const r = rayonGoutte(0.5)
  return (
    <Corps echelle={joue ? [0.95, 1.06, 0.95] : [1, 1, 1]} rotation={joue ? [0.1, 0, 0.09] : [0, 0, 0]}>
      <mesh geometry={geo} position={xf.position} castShadow receiveShadow>
        <Pate color={c} />
      </mesh>
      <Visage
        geo={geo}
        xf={xf}
        y={ey}
        ecart={0.125}
        r={0.05}
        dyBouche={0.115}
        bouche={bouche ?? 'sourire'}
        sourcils={0.12}
        couleurSourcils="#3f5534"
      />
      {bonnet && <Bonnet />}
      {joue ? (
        <>
          <Moignon a={[-r - 0.08, 0.98, 0.12]} angle={-0.2} avant={-1.2} color={c} r={0.085} long={0.22} graine={21} />
          <Moignon a={[r + 0.08, 1.0, 0.1]} angle={0.9} avant={-0.9} color={c} r={0.085} long={0.22} graine={22} />
        </>
      ) : (
        <>
          <Moignon a={[-r - 0.05, 0.95, 0]} angle={-0.3} color={c} r={0.085} long={0.2} graine={21} />
          <Moignon a={[r + 0.05, 0.95, 0]} angle={0.3} color={c} r={0.085} long={0.2} graine={22} />
        </>
      )}
      <Pied p={[-0.2, 0.06, 0.22]} color={c} s={[0.15, 0.07, 0.18]} graine={23} />
      <Pied p={[0.2, 0.06, 0.22]} color={c} s={[0.15, 0.07, 0.18]} graine={24} />
    </Corps>
  )
}

/* ------------------------------------------------------------------ */
/* Guitariste : cube moelleux, blanc cassé. Accessoire : bob.           */
/* ------------------------------------------------------------------ */
const GUI = { l: 1.12, h: 1.0, p: 0.94, cy: 0.64 }

function Bob() {
  const calotte = useMemo(() => {
    const pts = [
      new THREE.Vector2(0.5, -0.02),
      new THREE.Vector2(0.49, 0.08),
      new THREE.Vector2(0.46, 0.18),
      new THREE.Vector2(0.41, 0.25),
      new THREE.Vector2(0.3, 0.295),
      new THREE.Vector2(0.15, 0.31),
      new THREE.Vector2(0.0001, 0.312),
    ]
    const g = new THREE.LatheGeometry(new THREE.SplineCurve(pts).getPoints(30), 80)
    return deformer(g, 0.008, 8, 31)
  }, [])
  const bord = useMemo(() => {
    // Bord tombant : profil fermé tourné autour de l'axe.
    const pts = [
      new THREE.Vector2(0.48, 0.02),
      new THREE.Vector2(0.62, -0.01),
      new THREE.Vector2(0.76, -0.06),
      new THREE.Vector2(0.8, -0.085),
      new THREE.Vector2(0.78, -0.1),
      new THREE.Vector2(0.62, -0.05),
      new THREE.Vector2(0.48, -0.02),
      new THREE.Vector2(0.48, 0.02),
    ]
    const g = new THREE.LatheGeometry(pts, 96)
    g.computeVertexNormals()
    return deformer(g, 0.008, 7, 32)
  }, [])
  return (
    <group position={[0, GUI.cy + GUI.h / 2 + 0.01, -0.02]} rotation={[-0.06, 0, -0.08]}>
      <mesh geometry={calotte} castShadow>
        <Tissu color={ACCESSOIRES.bob} double />
      </mesh>
      <mesh geometry={bord} castShadow>
        <Tissu color={ACCESSOIRES.bob} double />
      </mesh>
      {/* Ruban */}
      <mesh position={[0, 0.05, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.493, 0.03, 10, 80]} />
        <Tissu color={ACCESSOIRES.bobRuban} />
      </mesh>
    </group>
  )
}

export function Guitariste({ pose = 'repos', bouche, chapeau = true }: { pose?: Pose; bouche?: Bouche; chapeau?: boolean }) {
  const c = PERSOS.guitariste
  const geo = useMemo(() => deformer(cubeMoelleux(GUI.l, GUI.h, GUI.p, 0.4, 80), 0.018, 2.4, 3), [])
  const xf = { position: [0, GUI.cy, 0] as V3 }
  const joue = pose === 'joue'
  return (
    <Corps echelle={joue ? [1.04, 0.95, 1.04] : [1, 1, 1]} rotation={joue ? [0, 0.08, -0.09] : [0, 0, 0]}>
      <mesh geometry={geo} position={xf.position} castShadow receiveShadow>
        <Pate color={c} />
      </mesh>
      <Visage
        geo={geo}
        xf={xf}
        y={GUI.cy + 0.08}
        ecart={0.18}
        r={0.056}
        dyBouche={0.13}
        bouche={bouche ?? (joue ? 'ouvert' : 'sourire')}
        sourcils={joue ? -0.2 : 0}
        couleurSourcils="#6d6253"
      />
      {chapeau && <Bob />}
      {joue ? (
        <>
          <Moignon a={[-0.6, 0.62, 0.15]} angle={-0.5} avant={-1.15} color={c} r={0.095} long={0.2} graine={41} />
          <Moignon a={[0.6, 0.7, 0.12]} angle={1.25} avant={-0.6} color={c} r={0.095} long={0.2} graine={42} />
        </>
      ) : (
        <>
          <Moignon a={[-0.6, 0.58, 0]} angle={-0.35} color={c} r={0.095} long={0.18} graine={41} />
          <Moignon a={[0.6, 0.58, 0]} angle={0.35} color={c} r={0.095} long={0.18} graine={42} />
        </>
      )}
      <Pied p={[-0.27, 0.07, 0.12]} color={c} s={[0.19, 0.09, 0.23]} graine={43} />
      <Pied p={[0.27, 0.07, 0.12]} color={c} s={[0.19, 0.09, 0.23]} graine={44} />
    </Corps>
  )
}

/* ------------------------------------------------------------------ */
/* Pianiste : arche (U inversé), orange abricot.                        */
/* Accessoires : lunettes rondes et nœud papillon.                      */
/* ------------------------------------------------------------------ */
const ARCHE = new THREE.CatmullRomCurve3([
  new THREE.Vector3(-0.5, 0.11, 0),
  new THREE.Vector3(-0.53, 0.6, 0),
  new THREE.Vector3(-0.45, 1.06, 0),
  new THREE.Vector3(0, 1.36, 0),
  new THREE.Vector3(0.45, 1.06, 0),
  new THREE.Vector3(0.53, 0.6, 0),
  new THREE.Vector3(0.5, 0.11, 0),
])
const rayonArche = (u: number) => 0.235 + 0.085 * Math.sin(Math.PI * u)

function Lunettes({ geo, y, ecart }: { geo: THREE.BufferGeometry; y: number; ecart: number }) {
  const pts = useMemo(() => [surSurface(geo, -ecart, y, {}, 0.8), surSurface(geo, ecart, y, {}, 0.8)], [geo, y, ecart])
  const rv = 0.088
  return (
    <group>
      {pts.map((s, i) => (
        <group key={i} position={s.p} quaternion={s.q}>
          <mesh position={[0, 0, 0.045]}>
            <torusGeometry args={[rv, 0.013, 12, 40]} />
            <Laque color={ACCESSOIRES.lunettes} />
          </mesh>
        </group>
      ))}
      {/* Pont entre les verres */}
      <mesh position={[0, y + 0.02, (pts[0].p.z + pts[1].p.z) / 2 + 0.06]} rotation={[0, 0, 0]}>
        <torusGeometry args={[ecart - rv, 0.011, 8, 20, Math.PI]} />
        <Laque color={ACCESSOIRES.lunettes} />
      </mesh>
    </group>
  )
}

function NoeudPapillon({ geo, y }: { geo: THREE.BufferGeometry; y: number }) {
  const s = useMemo(() => surSurface(geo, 0, y, {}, 0.5), [geo, y])
  return (
    <group position={s.p} quaternion={s.q}>
      <group position={[0, 0, 0.03]}>
        {[-1, 1].map((cote) => (
          <mesh key={cote} position={[cote * 0.075, 0, 0]} rotation={[0, 0, (cote * Math.PI) / 2]} scale={[1, 1, 0.55]} castShadow>
            <coneGeometry args={[0.068, 0.13, 24]} />
            <Tissu color={ACCESSOIRES.noeud} />
          </mesh>
        ))}
        <mesh scale={[1, 1, 0.8]}>
          <sphereGeometry args={[0.035, 16, 12]} />
          <Tissu color={ACCESSOIRES.noeud} />
        </mesh>
      </group>
    </group>
  )
}

export function Pianiste({ pose = 'repos', bouche, lunettes = true }: { pose?: Pose; bouche?: Bouche; lunettes?: boolean }) {
  const c = PERSOS.pianiste
  const geo = useMemo(() => deformer(tubeVariable(ARCHE, rayonArche, 140, 48), 0.014, 3, 4), [])
  const joue = pose === 'joue'
  const ey = 1.43
  return (
    <Corps echelle={joue ? [1.05, 0.93, 1.02] : [1, 1, 1]} rotation={joue ? [0.08, 0, 0.05] : [0, 0, 0]}>
      <mesh geometry={geo} castShadow receiveShadow>
        <Pate color={c} />
      </mesh>
      {/* Pieds en forme de petits chaussons qui ferment les jambes */}
      <Pied p={[-0.5, 0.075, 0.09]} color={c} s={[0.25, 0.085, 0.32]} graine={51} />
      <Pied p={[0.5, 0.075, 0.09]} color={c} s={[0.25, 0.085, 0.32]} graine={52} />
      <Visage
        geo={geo}
        y={ey}
        ecart={0.125}
        r={0.046}
        dyBouche={0.115}
        bouche={bouche ?? (joue ? 'ouvert' : 'sourire')}
        joues="#ec7468"
      />
      {lunettes && <Lunettes geo={geo} y={ey} ecart={0.125} />}
      <NoeudPapillon geo={geo} y={1.17} />
      {joue ? (
        <>
          <Moignon a={[-0.72, 0.98, 0.1]} angle={-0.15} avant={-1.45} color={c} r={0.085} long={0.32} graine={53} />
          <Moignon a={[0.72, 1.0, 0.1]} angle={0.15} avant={-1.35} color={c} r={0.085} long={0.32} graine={54} />
        </>
      ) : (
        <>
          <Moignon a={[-0.76, 0.86, 0]} angle={-0.3} color={c} r={0.085} long={0.2} graine={53} />
          <Moignon a={[0.76, 0.86, 0]} angle={0.3} color={c} r={0.085} long={0.2} graine={54} />
        </>
      )}
    </Corps>
  )
}

/* ------------------------------------------------------------------ */
/* Chanteur : silhouette fine et haute à tête ronde, bleu ciel.         */
/* Accessoires : écharpe rayée et petite mèche.                         */
/* ------------------------------------------------------------------ */
const CHA = { yTete: 1.9, rTete: 0.37 }

function Echarpe() {
  const rayAnneau = useMemo(() => {
    const t = texRayures(ACCESSOIRES.echarpe, 4, true)
    t.repeat.set(10, 1)
    return t
  }, [])
  const rayPan = useMemo(() => {
    const t = texRayures(ACCESSOIRES.echarpe, 4, false)
    t.repeat.set(1, 2.2)
    return t
  }, [])
  const anneau = useMemo(() => deformer(new THREE.TorusGeometry(0.175, 0.085, 20, 64), 0.012, 9, 61), [])
  return (
    <group position={[0, 1.6, 0]}>
      <mesh geometry={anneau} rotation={[Math.PI / 2 + 0.12, 0, 0.06]} castShadow>
        <Tissu color="#ffffff" map={rayAnneau} />
      </mesh>
      {/* Deux pans qui retombent devant */}
      <mesh position={[-0.09, -0.24, 0.2]} rotation={[-0.22, 0, 0.12]} castShadow>
        <boxGeometry args={[0.13, 0.4, 0.045, 1, 8, 1]} />
        <Tissu color="#ffffff" map={rayPan} />
      </mesh>
      <mesh position={[0.03, -0.17, 0.215]} rotation={[-0.25, 0, -0.08]} castShadow>
        <boxGeometry args={[0.12, 0.28, 0.04, 1, 6, 1]} />
        <Tissu color="#ffffff" map={rayPan} />
      </mesh>
      {/* Franges */}
      {[-0.13, -0.09, -0.05].map((x, i) => (
        <mesh key={i} position={[x + 0.04, -0.47, 0.25]} rotation={[-0.22, 0, 0.12]}>
          <capsuleGeometry args={[0.01, 0.06, 4, 6]} />
          <Tissu color={ACCESSOIRES.echarpe[0]} />
        </mesh>
      ))}
    </group>
  )
}

export function Chanteur({ pose = 'repos', bouche, echarpe = true }: { pose?: Pose; bouche?: Bouche; echarpe?: boolean }) {
  const c = PERSOS.chanteur
  const corps = useMemo(() => {
    const pts = new THREE.SplineCurve([
      new THREE.Vector2(0.0001, 0.36),
      new THREE.Vector2(0.15, 0.39),
      new THREE.Vector2(0.23, 0.55),
      new THREE.Vector2(0.235, 0.9),
      new THREE.Vector2(0.2, 1.28),
      new THREE.Vector2(0.14, 1.55),
      new THREE.Vector2(0.12, 1.7),
      new THREE.Vector2(0.0001, 1.74),
    ]).getPoints(60)
    const g = new THREE.LatheGeometry(pts, 64)
    lisserCoutures(g)
    return deformer(g, 0.014, 3, 6)
  }, [])
  const tete = useMemo(() => {
    const g = new THREE.SphereGeometry(CHA.rTete, 72, 54)
    g.scale(1, 0.96, 0.98)
    return deformer(g, 0.012, 5, 7)
  }, [])
  const joue = pose === 'joue'
  return (
    <Corps echelle={joue ? [0.95, 1.06, 0.95] : [1, 1, 1]} rotation={joue ? [0, 0, 0.03] : [0, 0, 0]}>
      {/* Jambes fines */}
      {[-0.1, 0.1].map((x) => (
        <mesh key={x} position={[x, 0.24, 0]} castShadow>
          <capsuleGeometry args={[0.068, 0.34, 8, 16]} />
          <Pate color={c} />
        </mesh>
      ))}
      <Pied p={[-0.11, 0.05, 0.06]} color={c} s={[0.1, 0.06, 0.15]} graine={71} />
      <Pied p={[0.11, 0.05, 0.06]} color={c} s={[0.1, 0.06, 0.15]} graine={72} />
      <mesh geometry={corps} castShadow receiveShadow>
        <Pate color={c} />
      </mesh>
      {/* Tête ronde, relevée vers le micro quand il chante */}
      <group position={[0, CHA.yTete, 0]} rotation={joue ? [-0.42, 0, 0] : [0, 0, 0]}>
        <mesh geometry={tete} castShadow receiveShadow>
          <Pate color={c} />
        </mesh>
        <Visage
          geo={tete}
          y={0.04}
          ecart={0.125}
          r={0.047}
          dyBouche={0.12}
          bouche={bouche ?? (joue ? 'o' : 'sourire')}
          sourcils={joue ? 0.25 : 0.1}
          couleurSourcils="#3d5a78"
        />
        {/* Petite mèche enroulée sur le dessus */}
        <mesh position={[0.02, CHA.rTete * 0.93, 0]} rotation={[0, 0.3, 0.4]} castShadow>
          <torusGeometry args={[0.06, 0.024, 10, 24, Math.PI * 1.4]} />
          <Pate color={c} />
        </mesh>
      </group>
      {echarpe && <Echarpe />}
      {joue ? (
        <>
          <Moignon a={[-0.25, 1.4, 0.02]} angle={-0.55} avant={-0.2} color={c} r={0.065} long={0.3} graine={73} />
          <Moignon a={[0.25, 1.42, 0.05]} angle={2.55} avant={-0.45} color={c} r={0.065} long={0.28} graine={74} />
        </>
      ) : (
        <>
          <Moignon a={[-0.25, 1.35, 0]} angle={-0.25} color={c} r={0.065} long={0.3} graine={73} />
          <Moignon a={[0.25, 1.35, 0]} angle={0.25} color={c} r={0.065} long={0.3} graine={74} />
        </>
      )}
    </Corps>
  )
}
