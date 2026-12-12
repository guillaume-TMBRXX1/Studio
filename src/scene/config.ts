// Lecture typée de la configuration de la scène (src/data/scene.json).
import donnees from '../data/scene.json'
import type { Instrument } from '../audio/catalogue'

export type V3 = [number, number, number]
export type IdRobot = 'nebule' | 'brutus' | 'pixel' | 'pogo' | 'mellow'
export type NeonId = keyof typeof donnees.neons

export const NUIT = donnees.nuit
export const NEONS = donnees.neons as Record<NeonId, { nom: string; hex: string }>
export const NEON_DEFAUT = donnees.neonDefaut as NeonId
export const PLACES = donnees.places as Record<IdRobot, { p: V3; ry: number }>
export const ROBOT_PAR_INSTRUMENT = donnees.robotParInstrument as Record<Instrument, IdRobot>
export const CAMERA = donnees.camera as {
  cible: V3
  direction: V3
  fov: number
  boiteGroupe: { min: V3; max: V3 }
  remplissage: [number, number]
  distanceMin: number
}

/** Point exprimé dans le repère d'un robot → coordonnées du monde (pour cadrer la caméra). */
export function repere(id: IdRobot, local: V3): V3 {
  const { p, ry } = PLACES[id]
  const c = Math.cos(ry), s = Math.sin(ry)
  return [p[0] + local[0] * c + local[2] * s, p[1] + local[1], p[2] - local[0] * s + local[2] * c]
}
