// Matériaux partagés : pâte à modeler mate et texturée, tissu, yeux brillants, métal doux.
import * as THREE from 'three'
import { texMarbre, texRelief } from './argile'

/** Matière pâte à modeler : grain fin, traces de modelage, marbrures légères, bords veloutés. */
export function Pate({ color, relief = 1, map }: { color: string; relief?: number; map?: THREE.Texture }) {
  return (
    <meshPhysicalMaterial
      color={color}
      map={map ?? texMarbre()}
      bumpMap={texRelief()}
      bumpScale={1.6 * relief}
      roughness={0.78}
      metalness={0}
      sheen={0.4}
      sheenRoughness={0.85}
      sheenColor="#ffffff"
    />
  )
}

/** Tissu / tricot pour les accessoires : plus mat, relief plus marqué. */
export function Tissu({ color, map, double = false }: { color: string; map?: THREE.Texture; double?: boolean }) {
  return (
    <meshPhysicalMaterial
      color={color}
      map={map}
      bumpMap={texRelief()}
      bumpScale={2.4}
      roughness={0.95}
      sheen={0.7}
      sheenRoughness={0.6}
      sheenColor="#ffffff"
      side={double ? THREE.DoubleSide : THREE.FrontSide}
    />
  )
}

/** Plastique laqué (lunettes, petits objets). */
export function Laque({ color }: { color: string }) {
  return <meshPhysicalMaterial color={color} roughness={0.25} clearcoat={0.8} clearcoatRoughness={0.2} />
}

/** Matière satinée pour les instruments (un peu moins mate que les personnages). */
export function Satin({ color }: { color: string }) {
  return <meshStandardMaterial color={color} roughness={0.55} metalness={0} bumpMap={texRelief()} bumpScale={0.5} />
}

/** Métal doux teinté (cymbales, pieds, cordes). */
export function MetalDoux({ color }: { color: string }) {
  return <meshStandardMaterial color={color} roughness={0.38} metalness={0.45} />
}
