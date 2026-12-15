// Arrangement automatique : à partir des boucles choisies, construit un morceau d'environ une minute
// (intro → couplet → refrain → break → refrain final → fin) et dit, mesure par mesure, qui joue.
// Fonction pure : aucune dépendance au moteur audio.
import donnees from '../data/arrangement.json'
import { INSTRUMENTS, ambianceDe, type Instrument } from '../audio/catalogue'
import { tempoDe } from '../audio/styles'

export type Role =
  | 'solo-harmonie'
  | 'harmonie+basse'
  | 'couplet'
  | 'tous'
  | 'solo-break'
  | 'solo-break+basse'
  | 'tous-sauf-batterie'
  | 'harmonie+chant'
  | 'accord-final'

export interface Segment {
  /** Mesures absolues [debut, fin[. */
  debut: number
  fin: number
}

export interface SectionPlan {
  id: string
  nom: string
  debut: number
  fin: number
  /** Qui joue, mesure par mesure (indice 0 = première mesure de la section). */
  parMesure: Instrument[][]
}

export interface Plan {
  sections: SectionPlan[]
  /** Pour chaque instrument du morceau : sa boucle et ses moments de jeu (hors accord final). */
  pistes: Partial<Record<Instrument, { boucle: string; segments: Segment[] }>>
  /** Mesure de l'accord final et instruments qui le jouent. */
  accordFinal: { mesure: number; instruments: Instrument[] }
  /** Nombre total de mesures, accord final compris. */
  mesures: number
  /** Durée totale en secondes, résonance de la fin comprise. */
  secondes: number
  /** Ambiance du morceau (celle de ses boucles) et son tempo. */
  ambiance: string
  tempo: number
}

const HARMONIE: Instrument[] = ['piano', 'guitare']

/** Durée d'une mesure (4 temps) au tempo donné. */
export const secondesParMesure = (tempo: number) => (4 * 60) / tempo

/**
 * Construit le plan. `boucles` : la boucle choisie pour chaque instrument (null = absent).
 * `alea` sert aux choix ouverts (break batterie ou piano) ; remplaçable pour les tests.
 */
export function arranger(boucles: Partial<Record<Instrument, string | null>>, alea: () => number = Math.random): Plan {
  const presents = INSTRUMENTS.filter((i) => boucles[i])
  const a = (i: Instrument) => presents.includes(i)
  // Instrument d'intro : un instrument d'accords si possible, sinon le plus « doux » disponible.
  const ordreIntro: Instrument[] = ['piano', 'guitare', 'basse', 'chant', 'batterie']
  const intro = ordreIntro.find(a)!
  const harmonies = HARMONIE.filter(a)
  // Couplet : la section rythmique, l'instrument de l'intro et le chant ; l'autre instrument
  // d'accords attend le refrain pour qu'on sente la montée.
  const couplet = presents.filter((i) => !(HARMONIE.includes(i) && i !== intro && harmonies.length > 1))
  // Break : batterie seule ou piano seul (au hasard si les deux sont là), sinon guitare ou basse.
  const candidatsBreak = (['batterie', 'piano'] as Instrument[]).filter(a)
  const soloBreak = candidatsBreak.length ? candidatsBreak[Math.floor(alea() * candidatsBreak.length)] : (['guitare', 'basse', 'chant'] as Instrument[]).find(a)!

  const qui = (role: Role): Instrument[] => {
    const avec = (liste: Instrument[]) => presents.filter((i) => liste.includes(i))
    switch (role) {
      case 'solo-harmonie':
        return [intro]
      case 'harmonie+basse':
        return avec([intro, 'basse'])
      case 'couplet':
        return couplet
      case 'tous':
        return presents
      case 'solo-break':
        return [soloBreak]
      case 'solo-break+basse':
        // Si le soliste a déjà été accompagné par la basse dans l'intro, c'est la batterie qui
        // le rejoint : une formation de plus, le morceau varie davantage.
        return soloBreak === intro && soloBreak !== 'batterie' && a('batterie') ? avec([soloBreak, 'batterie']) : avec([soloBreak, 'basse'])
      case 'tous-sauf-batterie':
        return presents.filter((i) => i !== 'batterie')
      case 'harmonie+chant':
        return avec([...HARMONIE, 'chant'])
      case 'accord-final':
        return presents.filter((i) => i !== 'chant')
    }
  }

  const sections: SectionPlan[] = []
  let mesure = 0
  let accordFinal = { mesure: 0, instruments: [] as Instrument[] }
  for (const s of donnees.sections) {
    const debut = mesure
    const parMesure: Instrument[][] = []
    for (const bloc of s.blocs) {
      let liste = qui(bloc.role as Role)
      // Jamais de silence : si la règle ne garde personne, tout le monde joue.
      if (liste.length === 0) liste = presents
      if (bloc.role === 'accord-final') accordFinal = { mesure, instruments: liste }
      for (let k = 0; k < bloc.mesures; k++) parMesure.push(liste)
      mesure += bloc.mesures
    }
    sections.push({ id: s.id, nom: s.nom, debut, fin: mesure, parMesure })
  }

  // Segments continus par instrument (l'accord final est joué à part, en un seul coup).
  const pistes: Plan['pistes'] = {}
  for (const inst of presents) {
    const segments: Segment[] = []
    for (const s of sections) {
      s.parMesure.forEach((liste, k) => {
        const m = s.debut + k
        if (m >= accordFinal.mesure || !liste.includes(inst)) return
        const dernier = segments[segments.length - 1]
        if (dernier && dernier.fin === m) dernier.fin = m + 1
        else segments.push({ debut: m, fin: m + 1 })
      })
    }
    pistes[inst] = { boucle: boucles[inst]!, segments }
  }
  // Toutes les boucles d'un morceau sont de la même ambiance : la première donne le tempo.
  const amb = ambianceDe(boucles[presents[0]]!)
  return {
    sections,
    pistes,
    accordFinal,
    mesures: mesure,
    secondes: mesure * secondesParMesure(tempoDe(amb)) + donnees.resonanceFinale,
    ambiance: amb.id,
    tempo: tempoDe(amb),
  }
}

/** Section en cours à une mesure donnée. */
export function sectionA(plan: Plan, mesure: number): SectionPlan | null {
  return plan.sections.find((s) => mesure >= s.debut && mesure < s.fin) ?? null
}

/** Qui joue à une mesure donnée. */
export function jouentA(plan: Plan, mesure: number): Instrument[] {
  const s = sectionA(plan, mesure)
  return s ? s.parMesure[mesure - s.debut] : []
}

/** Avance (en pas) avec laquelle un musicien monte sur scène avant de jouer, et retard de sa sortie. */
export const AVANCE_ENTREE = 6
export const RETARD_SORTIE = 4

/**
 * Le musicien est-il sur scène à la position `pas` (audible, décimale) ? Il arrive un peu avant
 * ses moments de jeu et repart un peu après. Pour l'accord final et après la fin, tout le groupe
 * est réuni.
 */
export function presentA(plan: Plan, inst: Instrument, pas: number, fini: boolean): boolean {
  const info = plan.pistes[inst]
  if (!info) return false
  if (fini || pas >= plan.accordFinal.mesure * PAS_MESURE - AVANCE_ENTREE) return true
  return info.segments.some((s) => pas >= s.debut * PAS_MESURE - AVANCE_ENTREE && pas < s.fin * PAS_MESURE + RETARD_SORTIE)
}
const PAS_MESURE = 16

/**
 * Boucle jouée par un instrument à une mesure du morceau : sa boucle pendant ses moments de jeu,
 * l'accord final à la fin (s'il y participe), sinon null (il attend).
 */
export function boucleA(plan: Plan, inst: Instrument, mesure: number): string | null {
  const info = plan.pistes[inst]
  if (!info) return null
  if (mesure >= plan.accordFinal.mesure) return plan.accordFinal.instruments.includes(inst) ? `final:${info.boucle}` : null
  return info.segments.some((s) => mesure >= s.debut && mesure < s.fin) ? info.boucle : null
}
