// Horloge musicale commune pour l'image : où en est la musique *au moment où on l'entend*.
// Tone.js programme les sons un peu à l'avance (lookAhead) et la carte son ajoute sa latence ;
// on lit donc la position du transport à l'instant réellement audible, pour que les gestes
// tombent sur le son et non 0,1 s avant.
import * as Tone from 'tone'
import { PAS_PAR_MESURE } from '../audio/motifs'
import { TEMPO } from '../audio/catalogue'

export interface Horloge {
  enLecture: boolean
  /** Position en pas de double-croche depuis le début (décimale). */
  pas: number
  /** Position en temps (noires) depuis le début (décimale). */
  temps: number
  /** Mesure absolue (entière). */
  mesure: number
}

const ARRET: Horloge = { enLecture: false, pas: 0, temps: 0, mesure: 0 }

/**
 * Horloge imposée (export vidéo) : chaque image du clip est calculée à un instant précis du
 * morceau, en secondes, au lieu de suivre la musique qui joue. null = horloge réelle.
 */
let imposee: { secondes: number; enLecture: boolean } | null = null
export function imposerHorloge(h: { secondes: number; enLecture: boolean } | null) {
  imposee = h
}

export function lireHorloge(): Horloge {
  if (imposee) {
    if (!imposee.enLecture) return ARRET
    const temps = (imposee.secondes * TEMPO) / 60
    return { enLecture: true, pas: temps * 4, temps, mesure: Math.floor((temps * 4) / PAS_PAR_MESURE) }
  }
  const transport = Tone.getTransport()
  if (transport.state !== 'started') return ARRET
  const ctx = Tone.getContext()
  const brut = ctx.rawContext as AudioContext
  const latence = (brut.outputLatency || brut.baseLatency || 0) as number
  const ticks = Math.max(0, transport.getTicksAtTime(ctx.currentTime - latence))
  const temps = ticks / transport.PPQ
  const pas = temps * 4
  return { enLecture: true, pas, temps, mesure: Math.floor(pas / PAS_PAR_MESURE) }
}
