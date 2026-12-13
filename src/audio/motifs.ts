// Traduction des motifs (texte du catalogue) en évènements musicaux datés en pas de double-croche.
// Fonctions pures : aucune dépendance au moteur audio, faciles à tester.
import { transposer } from './notes'
import { MESURES, ambianceDe, type Accord, type Boucle, type MotifBasse, type MotifBatterie, type MotifChant, type MotifHarmonie } from './catalogue'
import { sonParDefaut } from './styles'

export const PAS_PAR_MESURE = 16

export interface Evenement {
  /** Position en pas de double-croche depuis le début de la boucle (0 → 63). */
  pas: number
  /** Durée en pas. */
  duree: number
  /** Notes (« A3 ») ou voix de batterie (« kick », « snare », « hihat »). */
  notes: string[]
  velocite: number
  /**
   * Variante de son : batterie naturel / poussiere / feutre ; basse mediator / ronde ; guitare clair / crunch /
   * muet / funk ; claviers piano / rhodes / clavinet ; chant : la syllabe. Batterie, voix « scratch » : platines.
   */
  son?: string
}

const transpose = transposer

/** Longueur d'une note : 1 pas + les « - » qui la suivent. */
function tenue(rythme: string, i: number) {
  let n = 1
  while (rythme[i + n] === '-') n++
  return n
}

/** Accord mineur (Am, Am7, Dm9…) mais pas majeur septième (Fmaj7). */
const estMineur = (a: Accord) => /^[A-G][#b]?m(?!aj)/.test(a.nom)

function batterie(m: MotifBatterie, son?: string): Evenement[] {
  const ev: Evenement[] = []
  for (let mesure = 0; mesure < MESURES; mesure++) {
    const src = mesure === MESURES - 1 && m.remplissage ? m.remplissage : m
    for (const voix of ['kick', 'snare', 'hihat'] as const) {
      ;[...src[voix]].forEach((c, i) => {
        if (c === 'x' || c === 'o') ev.push({ pas: mesure * PAS_PAR_MESURE + i, duree: 1, notes: [voix], velocite: c === 'x' ? 1 : 0.45, son })
      })
    }
    // Scratch : une mesure sur deux, pour qu'il reste un événement.
    if (m.scratch && mesure % 2 === 1) {
      ;[...m.scratch].forEach((c, i) => {
        if (c === 'x' || c === 'o') ev.push({ pas: mesure * PAS_PAR_MESURE + i, duree: tenue(m.scratch!, i), notes: ['scratch'], velocite: c === 'x' ? 1 : 0.6, son })
      })
    }
  }
  return ev
}

function basse(m: MotifBasse, grille: Accord[], son?: string): Evenement[] {
  const ev: Evenement[] = []
  grille.forEach((accord, mesure) => {
    const majSept = /maj/.test(accord.nom)
    const intervalle: Record<string, number> = { R: 0, '3': estMineur(accord) ? 3 : 4, '5': 7, O: 12, '7': majSept ? 11 : 10 }
    // Note de passage : un demi-ton sous (a) ou au-dessus (A) de la prochaine fondamentale, dans le même
    // registre que celle-ci (la ligne de basse « glisse » vers l'accord suivant).
    const suivante = grille[(mesure + 1) % grille.length].fondamentale
    ;[...m.rythme].forEach((c, i) => {
      let note: string | null = null
      if (c in intervalle) note = transpose(accord.fondamentale, intervalle[c])
      else if (c === 'a') note = transpose(suivante, -1)
      else if (c === 'A') note = transpose(suivante, 1)
      if (note) ev.push({ pas: mesure * PAS_PAR_MESURE + i, duree: tenue(m.rythme, i), notes: [note], velocite: c === 'R' ? 1 : 0.85, son })
    })
  })
  return ev
}

function harmonie(m: MotifHarmonie, instrument: 'guitare' | 'piano', grille: Accord[], son?: string): Evenement[] {
  const ev: Evenement[] = []
  const decalage = (m.octave ?? 0) * 12
  grille.forEach((accord, mesure) => {
    const voicing = accord.notes.map((n) => transpose(n, decalage))
    const aigu = transpose(accord.fondamentale, 36 + decalage)
    ;[...m.rythme].forEach((c, i) => {
      const pas = mesure * PAS_PAR_MESURE + i
      if (m.jeu === 'accord' && c === 'x') {
        // Le piano ajoute la fondamentale à la main gauche pour un son plus plein.
        const notes = instrument === 'piano' ? [transpose(accord.fondamentale, 12), ...voicing] : voicing
        ev.push({ pas, duree: tenue(m.rythme, i), notes, velocite: i % 4 === 0 ? 0.9 : 0.7, son })
      } else if (m.jeu === 'arpege' && '12345'.includes(c)) {
        const note = c === '4' ? aigu : c === '5' ? voicing[3] ?? voicing[2] : voicing[Number(c) - 1]
        ev.push({ pas, duree: tenue(m.rythme, i), notes: [note], velocite: i % 4 === 0 ? 0.85 : 0.65, son })
      }
    })
  })
  return ev
}

function chant(m: MotifChant): Evenement[] {
  const ev: Evenement[] = []
  m.melodie.forEach((ligne, mesure) => {
    const jetons = ligne.trim().split(/\s+/)
    jetons.forEach((j, i) => {
      if (j === '-' || j === '.') return
      let n = 1
      while (jetons[i + n] === '-') n++
      // 8 croches par mesure : une croche = 2 pas.
      ev.push({ pas: mesure * PAS_PAR_MESURE + i * 2, duree: n * 2, notes: [j], velocite: 0.85, son: m.syllabe ?? 'ah' })
    })
  })
  return ev
}

/** Son d'une boucle : le sien s'il est précisé, sinon celui de son ambiance. */
/** Son joué par une boucle : le sien, sinon celui de son ambiance. */
export function sonDe(b: Boucle): string | undefined {
  const propre = b.instrument === 'guitare' || b.instrument === 'piano' ? (b.motif as MotifHarmonie).son : undefined
  return propre ?? sonParDefaut(ambianceDe(b), b.instrument)
}

export function evenements(b: Boucle): Evenement[] {
  const grille = ambianceDe(b).grille
  switch (b.instrument) {
    case 'batterie':
      return batterie(b.motif as MotifBatterie, sonDe(b))
    case 'basse':
      return basse(b.motif as MotifBasse, grille, sonDe(b))
    case 'guitare':
    case 'piano':
      return harmonie(b.motif as MotifHarmonie, b.instrument, grille, sonDe(b))
    case 'chant':
      return chant(b.motif as MotifChant)
  }
}

/** Pas de double-croche → notation de Tone « mesure:temps:double ». */
export function enTemps(pas: number) {
  const mesure = Math.floor(pas / PAS_PAR_MESURE)
  const reste = pas % PAS_PAR_MESURE
  return `${mesure}:${Math.floor(reste / 4)}:${reste % 4}`
}

/**
 * Accord final du morceau (une seule frappe, au début d'une mesure, sur le premier accord de la grille) :
 * piano et guitare plaquent l'accord, la basse tient la fondamentale, la batterie frappe grosse
 * caisse et caisse claire ensemble. Le chant se tait. Sert au son et aux gestes.
 */
export function evenementsFinal(b: Boucle): Evenement[] {
  const accord = ambianceDe(b).grille[0]
  const son = sonDe(b)
  switch (b.instrument) {
    case 'batterie':
      return ['kick', 'snare'].map((v) => ({ pas: 0, duree: 1, notes: [v], velocite: 1, son }))
    case 'basse':
      return [{ pas: 0, duree: 14, notes: [accord.fondamentale], velocite: 1, son }]
    case 'guitare':
    case 'piano': {
      const m = b.motif as MotifHarmonie
      const voicing = accord.notes.map((n) => transpose(n, (m.octave ?? 0) * 12))
      const notes = b.instrument === 'piano' ? [transpose(accord.fondamentale, 12), ...voicing] : voicing
      return [{ pas: 0, duree: 16, notes, velocite: 0.95, son }]
    }
    case 'chant':
      return []
  }
}
