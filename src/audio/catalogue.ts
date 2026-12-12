// Catalogue des boucles : lecture typée du fichier JSON (src/data/boucles.json).
import donnees from '../data/boucles.json'
import type { Syllabe } from './voix'

export const INSTRUMENTS = ['batterie', 'basse', 'guitare', 'piano', 'chant'] as const
export type Instrument = (typeof INSTRUMENTS)[number]

export interface Accord {
  nom: string
  /** Fondamentale grave (pour la basse), ex. « A1 ». */
  fondamentale: string
  /** Renversement joué par la guitare et le piano. */
  notes: string[]
}

export interface MotifBatterie {
  kick: string
  snare: string
  hihat: string
  remplissage?: { kick: string; snare: string; hihat: string }
}
export interface MotifBasse { rythme: string }
export interface MotifHarmonie { jeu: 'accord' | 'arpege'; son?: 'clair' | 'crunch'; octave?: number; rythme: string }
export interface MotifChant {
  melodie: string[]
  /** Syllabe chantée (« ah » par défaut). */
  syllabe?: Syllabe
}

export interface Boucle {
  id: string
  instrument: Instrument
  nom: string
  /** Fichier audio dans public/loops/ ; null = boucle synthétisée à partir du motif. */
  fichier: string | null
  intensite: 1 | 2 | 3
  motif: MotifBatterie | MotifBasse | MotifHarmonie | MotifChant
}

export const TEMPO: number = donnees.tempo
export const MESURES: number = donnees.mesures
export const GRILLE: Accord[] = donnees.grille
export const BOUCLES = donnees.boucles as Boucle[]

/** Boucles créées par le visiteur (sa mélodie de chant), ajoutées pendant la session. */
const CREEES = new Map<string, Boucle>()
export function enregistrerBoucle(b: Boucle) {
  CREEES.set(b.id, b)
}

export function boucle(id: string): Boucle {
  const b = CREEES.get(id) ?? BOUCLES.find((x) => x.id === id)
  if (!b) throw new Error(`Boucle inconnue : ${id}`)
  return b
}

export function bouclesDe(instrument: Instrument): Boucle[] {
  return BOUCLES.filter((b) => b.instrument === instrument)
}

export const NOMS_INSTRUMENTS: Record<Instrument, string> = {
  batterie: 'Batterie',
  basse: 'Basse',
  guitare: 'Guitare',
  piano: 'Piano',
  chant: 'Chant',
}
