// Catalogue des boucles : lecture typée des fichiers JSON. Les boucles pop (style d'origine) sont dans
// src/data/boucles.json, celles des autres ambiances dans src/data/ambiances/<ambiance>.json.
import donnees from '../data/boucles.json'
import boomBap from '../data/ambiances/boom-bap.json'
import funk70 from '../data/ambiances/funk-70.json'
import lofiChill from '../data/ambiances/lofi-chill.json'
import rapTrap from '../data/ambiances/rap-trap.json'
import soul60 from '../data/ambiances/soul-60.json'
import house from '../data/ambiances/house-club.json'
import blues from '../data/ambiances/blues-chicago.json'
import bluesRock from '../data/ambiances/blues-rock.json'
import bluesRoots from '../data/ambiances/blues-roots.json'
import bluesNu from '../data/ambiances/blues-nu.json'
import bluesModerne from '../data/ambiances/blues-moderne.json'
import type { Syllabe } from './voix'
import { AMBIANCE_DEFAUT, ambiance, ambianceCourante, type Ambiance } from './styles'

export const INSTRUMENTS = ['batterie', 'basse', 'guitare', 'piano', 'chant'] as const
export type Instrument = (typeof INSTRUMENTS)[number]

export interface Accord {
  nom: string
  /** Fondamentale grave (pour la basse), ex. « A1 ». */
  fondamentale: string
  /** Renversement joué par la guitare et le piano. */
  notes: string[]
}

/** Batterie : x frappe, o frappe légère, r roulement de 2 frappes dans le pas, t roulement de 3 (triolet). */
export interface MotifBatterie {
  kick: string
  snare: string
  /** Charleston : x frappe, o frappe légère, h charleston ouvert (house), r / t roulement (trap). */
  hihat: string
  remplissage?: { kick: string; snare: string; hihat: string }
  /** Scratch des platines (boom bap) : motif d'une mesure, joué une mesure sur deux (mesures 2 et 4). */
  scratch?: string
}
export interface MotifBasse { rythme: string }
/**
 * Basse, symboles du rythme : R fondamentale, 3 tierce, 5 quinte, 6 sixte (boogie du blues), O octave, 7 septième, a / A note de passage
 * un demi-ton sous / au-dessus de la fondamentale de la mesure suivante (relie les accords), - tenue, . silence.
 * Basse 808 (rap) : ^ monte à l'octave en glissant, _ revient sur la fondamentale en glissant.
 */
/**
 * Guitare et claviers. `son` : guitare clair / crunch / sature (distorsion, blues-rock) / acoustique (blues roots) / tremolo (nu-blues) / brillant (modern blues) / muet (accords étouffés, funk) / funk (Stratocaster claire) /
 * cuivres (trompette : Nébule pose sa guitare) ; claviers piano / rhodes / clavinet / orgue / synthe. Par défaut, celui de l'ambiance. Arpège : 1 à 3 notes de l'accord, 4 fondamentale aiguë,
 * 5 quatrième note de l'accord (septième, neuvième) ou à défaut la troisième, b note bleue (tierce mineure
 * tirée jusqu'à la tierce majeure ; sur un accord mineur, tirée d'un ton jusqu'à la tierce mineure : blues), g glissé au bottleneck jusqu'à la fondamentale aiguë (slide : blues roots).
 */
export interface MotifHarmonie {
  jeu: 'accord' | 'arpege'
  son?: string
  octave?: number
  rythme: string
  /** Synthé (house) : le filtre s'ouvre peu à peu sur les quatre mesures, puis se referme à la boucle suivante. */
  balayage?: boolean
}
export interface MotifChant {
  melodie: string[]
  /** Syllabe chantée (« ah » par défaut). */
  syllabe?: Syllabe
  /** Harmonica (blues) : Mellow joue la mélodie à l'harmonica au lieu de la chanter. « A4~ » : note tirée. */
  harmonica?: boolean
  /** Ad-libs (rap) : une ligne de 16 pas par mesure, chiffre 1 à 8 = interjection (voir ADLIBS), . silence. */
  adlibs?: string[]
}

export interface Boucle {
  id: string
  instrument: Instrument
  /** Ambiance (style) de la boucle : sa grille d'accords, son tempo, ses sons. */
  ambiance: string
  nom: string
  /** Fichier audio dans public/loops/ ; null = boucle synthétisée à partir du motif. */
  fichier: string | null
  intensite: 1 | 2 | 3
  motif: MotifBatterie | MotifBasse | MotifHarmonie | MotifChant
}

/** Toutes les boucles durent 4 mesures (une grille d'accords). */
export const MESURES: number = donnees.mesures

type Fichier = { boucles: unknown[] }
const avecAmbiance = (f: Fichier, id: string) => (f.boucles as Omit<Boucle, 'ambiance'>[]).map((b) => ({ ...b, ambiance: id }) as Boucle)
export const BOUCLES: Boucle[] = [
  ...avecAmbiance(donnees, AMBIANCE_DEFAUT),
  ...avecAmbiance(boomBap, boomBap.ambiance),
  ...avecAmbiance(funk70, funk70.ambiance),
  ...avecAmbiance(lofiChill, lofiChill.ambiance),
  ...avecAmbiance(rapTrap, rapTrap.ambiance),
  ...avecAmbiance(soul60, soul60.ambiance),
  ...avecAmbiance(house, house.ambiance),
  ...avecAmbiance(blues, blues.ambiance),
  ...avecAmbiance(bluesRock, bluesRock.ambiance),
  ...avecAmbiance(bluesRoots, bluesRoots.ambiance),
  ...avecAmbiance(bluesNu, bluesNu.ambiance),
  ...avecAmbiance(bluesModerne, bluesModerne.ambiance),
]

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

/** Les boucles d'un instrument dans une ambiance (par défaut, celle choisie dans le studio). */
export function bouclesDe(instrument: Instrument, idAmbiance: string = ambianceCourante().id): Boucle[] {
  return BOUCLES.filter((b) => b.instrument === instrument && b.ambiance === idAmbiance)
}

/** Ambiance d'une boucle (boucle de l'accord final « final:… » comprise). */
export function ambianceDe(b: Boucle | string): Ambiance {
  const boucleX = typeof b === 'string' ? boucle(b.replace(/^final:/, '')) : b
  return ambiance(boucleX.ambiance)
}

export const NOMS_INSTRUMENTS: Record<Instrument, string> = {
  batterie: 'Batterie',
  basse: 'Basse',
  guitare: 'Guitare',
  piano: 'Piano',
  chant: 'Chant',
}
