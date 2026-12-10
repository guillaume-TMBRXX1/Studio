// Matériaux partagés : pâte à modeler mate, yeux brillants, métal doux.

/** Matière mate type pâte à modeler, avec un léger velours sur les bords. */
export function Pate({ color }: { color: string }) {
  return (
    <meshPhysicalMaterial
      color={color}
      roughness={0.82}
      metalness={0}
      sheen={0.35}
      sheenRoughness={0.9}
      sheenColor="#ffffff"
    />
  )
}

/** Matière satinée pour les instruments (un peu moins mate que les personnages). */
export function Satin({ color }: { color: string }) {
  return <meshStandardMaterial color={color} roughness={0.55} metalness={0} />
}

/** Métal doux (cymbales, micro, cordes). */
export function MetalDoux({ color }: { color: string }) {
  return <meshStandardMaterial color={color} roughness={0.32} metalness={0.55} />
}
