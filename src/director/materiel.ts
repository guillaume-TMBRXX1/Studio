// Instrument tenu sur scène par chaque musicien : il change avec le style. Tito passe aux platines en
// boom bap et au pad de samples en lo-fi, Teddy joue sur un Rhodes ou un clavinet quand la boucle en a
// le son, Nola prend un micro vintage en funk. En rap, Bruno joue la basse 808 sur une boîte à rythmes
// et Nola rappe micro à la main. En soul, Rico prend la trompette sur les boucles de cuivres, Teddy l'orgue.
// En house, Tito passe aux platines et Teddy au synthé. En blues, Nola sort son harmonica sur les boucles
// d'harmonica. Module pur (sans Three.js), partagé par la scène et les gestes.
import { boucle, ambianceDe, type Instrument, type MotifChant } from '../audio/catalogue'
import { sonDe } from '../audio/motifs'
import { ambianceCourante, type Ambiance } from '../audio/styles'

export type Materiel = 'kit' | 'platines' | 'pads' | 'basse' | 'boite-808' | 'guitare' | 'trompette' | 'piano' | 'rhodes' | 'clavinet' | 'orgue' | 'synthe' | 'micro' | 'micro-vintage' | 'micro-main' | 'harmonica'

export const MATERIEL_DEFAUT: Record<Instrument, Materiel> = {
  batterie: 'kit',
  basse: 'basse',
  guitare: 'guitare',
  piano: 'piano',
  chant: 'micro',
}

/** Ce que le musicien a dans les mains, dit en français (« Tito aux platines »). */
export const NOMS_MATERIEL: Record<Materiel, string> = {
  kit: 'à la batterie',
  platines: 'aux platines',
  pads: 'au pad de samples',
  basse: 'à la basse',
  'boite-808': 'à la boîte à rythmes 808',
  guitare: 'à la guitare',
  trompette: 'à la trompette',
  piano: 'au piano',
  rhodes: 'au piano électrique',
  clavinet: 'au clavinet',
  orgue: "à l'orgue",
  synthe: 'au synthé',
  micro: 'au micro',
  'micro-vintage': 'au micro vintage',
  'micro-main': 'au micro à la main',
  harmonica: "à l'harmonica",
}

/** La guitare devient une trompette quand le son est « cuivres ». */
const materielGuitare = (son: string | undefined): Materiel => (son === 'cuivres' ? 'trompette' : 'guitare')

/** Matériel d'un instrument dans une ambiance (clavier et guitare : celui de leur son par défaut). */
export function materielAmbiance(instrument: Instrument, a: Ambiance = ambianceCourante()): Materiel {
  if (instrument === 'piano') return a.sons.piano as Materiel
  if (instrument === 'guitare') return materielGuitare(a.sons.guitare)
  return (a.materiel?.[instrument] as Materiel | undefined) ?? MATERIEL_DEFAUT[instrument]
}

/**
 * Matériel pour jouer une boucle : celui de son ambiance ; pour le clavier, celui de son propre son
 * (une boucle lo-fi au piano acoustique montre un piano). Sans boucle : celui de l'ambiance choisie.
 */
export function materielDe(instrument: Instrument, idBoucle: string | null): Materiel {
  if (!idBoucle) return materielAmbiance(instrument)
  const b = boucle(idBoucle.replace(/^final:/, ''))
  if (instrument === 'piano') return (sonDe(b) as Materiel | undefined) ?? 'piano'
  if (instrument === 'guitare') return materielGuitare(sonDe(b))
  if (instrument === 'chant' && (b.motif as MotifChant).harmonica) return 'harmonica'
  return materielAmbiance(instrument, ambianceDe(b))
}
