// Lecture typée de la configuration de la scène (src/data/scene.json).
import donnees from '../data/scene.json'
import type { Instrument } from '../audio/catalogue'
import type { Materiel } from '../director/materiel'

export type V3 = [number, number, number]
export type IdRobot = 'rico' | 'bruno' | 'teddy' | 'tito' | 'nola' | 'sonny'
export type NeonId = keyof typeof donnees.neons

export const FOND = donnees.fond
export const NEONS = donnees.neons as Record<NeonId, { nom: string; hex: string }>
export const NEON_DEFAUT = donnees.neonDefaut as NeonId
export const PLACES = donnees.places as Record<IdRobot, { p: V3; ry: number }>
export const ROBOT_PAR_INSTRUMENT = donnees.robotParInstrument as Record<Instrument, IdRobot>
/**
 * Musicien qui joue une piste : celui de l'instrument, sauf la trompette (piste de guitare sur une boucle
 * de cuivres) que joue Sonny. Il prend alors la place de Rico, qui sort de scène.
 */
export function idMusicien(instrument: Instrument, materiel?: Materiel | null): IdRobot {
  return instrument === 'guitare' && materiel === 'trompette' ? 'sonny' : ROBOT_PAR_INSTRUMENT[instrument]
}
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
