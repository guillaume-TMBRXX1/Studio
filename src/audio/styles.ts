// Styles musicaux et ambiances (sous-catégories) : lecture typée de src/data/styles.json.
// Une ambiance fixe le tempo, le swing, la grille d'accords, les sons par défaut et la couleur du
// mixage. Toutes ses boucles (src/data/ambiances/*.json) sont écrites sur sa grille.
// Module pur : aucune dépendance au moteur audio.
import donnees from '../data/styles.json'
import type { Accord, Instrument } from './catalogue'

export type SonBatterie = 'naturel' | 'poussiere' | 'feutre' | 'trap' | 'house'
export type SonBasse = 'mediator' | 'ronde' | '808' | 'synthe'
export type SonGuitare = 'clair' | 'crunch' | 'sature' | 'acoustique' | 'tremolo' | 'brillant' | 'muet' | 'funk' | 'cuivres'
export type SonClavier = 'piano' | 'rhodes' | 'clavinet' | 'orgue' | 'synthe'

export interface Ambiance {
  id: string
  /** Style parent (« hiphop », « funk »…). */
  style: string
  nom: string
  description: string
  tempo: number
  /** 0 = droit ; 0,5 = balancé (les doubles-croches paires sont retardées). */
  swing: number
  /** Blues : le swing porte sur les croches (shuffle en triolets) et non sur les doubles-croches. */
  swingCroches?: boolean
  grille: Accord[]
  /** Son par défaut de chaque instrument (une boucle peut le changer). */
  sons: { batterie: SonBatterie; basse: SonBasse; guitare: SonGuitare; piano: SonClavier }
  /** Couleur du mixage : filtre (Hz), craquements de vinyle et pleurage de cassette (0 → 1). */
  couleur: { filtre: number; vinyle: number; bande: number }
  /** Instrument tenu sur scène quand il change avec le style (platines, pad de samples, micro vintage…). */
  materiel?: Partial<Record<Instrument, string>>
  /**
   * Toucher des musiciens (humain.ts) : flou et nuance multiplient l'imprécision de placement et de force
   * (0,3 = boîte à rythmes, 1,5 = très relâché) ; retardCaisse (s) = caisse claire jouée derrière le temps ;
   * fantomes = probabilité de chaque note fantôme de caisse claire, à chaque tour de boucle.
   */
  toucher: { flou: number; nuance: number; retardCaisse: number; fantomes: number }
}

export interface Style {
  id: string
  nom: string
  ambiances: string[]
}

export const AMBIANCES = donnees.ambiances as Ambiance[]
export const STYLES = donnees.styles as Style[]
/** Styles prévus, pas encore disponibles (affichés « bientôt »). */
export const BIENTOT: string[] = donnees.bientot
export const AMBIANCE_DEFAUT = 'pop-neon'

export function ambiance(id: string): Ambiance {
  const a = AMBIANCES.find((x) => x.id === id)
  if (!a) throw new Error(`Ambiance inconnue : ${id}`)
  return a
}

export const styleDe = (a: Ambiance) => STYLES.find((s) => s.id === a.style)!

/** Nom complet affiché : « Hip-hop · Boom bap » (le style seul s'il n'a qu'une ambiance du même nom). */
export const nomComplet = (a: Ambiance) => `${styleDe(a).nom} · ${a.nom}`

// ——— Ambiance choisie dans le studio ———

let courante = AMBIANCE_DEFAUT
const abonnes = new Set<(a: Ambiance) => void>()

export const ambianceCourante = () => ambiance(courante)

export function changerAmbiance(id: string) {
  if (id === courante) return
  courante = ambiance(id).id
  abonnes.forEach((f) => f(ambiance(courante)))
}

/** Prévient quand l'ambiance change (renvoie la fonction de désabonnement). */
export function surAmbiance(f: (a: Ambiance) => void) {
  abonnes.add(f)
  return () => void abonnes.delete(f)
}

/** Son par défaut d'un instrument dans une ambiance. */
export function sonParDefaut(a: Ambiance, inst: Instrument): string | undefined {
  return inst === 'chant' ? undefined : a.sons[inst]
}

/** Subdivision sur laquelle porte le swing : les croches (shuffle du blues) ou les doubles-croches. */
export const subdivisionSwing = (a: Ambiance) => (a.swingCroches ? '8n' : '16n')
