// Traduction des motifs (texte du catalogue) en évènements musicaux datés en pas de double-croche.
// Fonctions pures : aucune dépendance au moteur audio, faciles à tester.
import * as Tone from 'tone'
import { GRILLE, MESURES, type Boucle, type MotifBasse, type MotifBatterie, type MotifChant, type MotifHarmonie } from './catalogue'

export const PAS_PAR_MESURE = 16

export interface Evenement {
  /** Position en pas de double-croche depuis le début de la boucle (0 → 63). */
  pas: number
  /** Durée en pas. */
  duree: number
  /** Notes (« A3 ») ou voix de batterie (« kick », « snare », « hihat »). */
  notes: string[]
  velocite: number
  /** Variante de son (guitare : clair / crunch). */
  son?: string
}

const transpose = (note: string, demiTons: number) => Tone.Frequency(note).transpose(demiTons).toNote()

/** Longueur d'une note : 1 pas + les « - » qui la suivent. */
function tenue(rythme: string, i: number) {
  let n = 1
  while (rythme[i + n] === '-') n++
  return n
}

function batterie(m: MotifBatterie): Evenement[] {
  const ev: Evenement[] = []
  for (let mesure = 0; mesure < MESURES; mesure++) {
    const src = mesure === MESURES - 1 && m.remplissage ? m.remplissage : m
    for (const voix of ['kick', 'snare', 'hihat'] as const) {
      ;[...src[voix]].forEach((c, i) => {
        if (c === 'x' || c === 'o') ev.push({ pas: mesure * PAS_PAR_MESURE + i, duree: 1, notes: [voix], velocite: c === 'x' ? 1 : 0.45 })
      })
    }
  }
  return ev
}

function basse(m: MotifBasse): Evenement[] {
  const ev: Evenement[] = []
  GRILLE.forEach((accord, mesure) => {
    const mineur = accord.nom.endsWith('m')
    const intervalle: Record<string, number> = { R: 0, '3': mineur ? 3 : 4, '5': 7, O: 12 }
    ;[...m.rythme].forEach((c, i) => {
      if (c in intervalle) {
        ev.push({ pas: mesure * PAS_PAR_MESURE + i, duree: tenue(m.rythme, i), notes: [transpose(accord.fondamentale, intervalle[c])], velocite: c === 'R' ? 1 : 0.85 })
      }
    })
  })
  return ev
}

function harmonie(m: MotifHarmonie, instrument: 'guitare' | 'piano'): Evenement[] {
  const ev: Evenement[] = []
  const decalage = (m.octave ?? 0) * 12
  GRILLE.forEach((accord, mesure) => {
    const voicing = accord.notes.map((n) => transpose(n, decalage))
    const aigu = transpose(accord.fondamentale, 36 + decalage)
    ;[...m.rythme].forEach((c, i) => {
      const pas = mesure * PAS_PAR_MESURE + i
      if (m.jeu === 'accord' && c === 'x') {
        // Le piano ajoute la fondamentale à la main gauche pour un son plus plein.
        const notes = instrument === 'piano' ? [transpose(accord.fondamentale, 12), ...voicing] : voicing
        ev.push({ pas, duree: tenue(m.rythme, i), notes, velocite: i % 4 === 0 ? 0.9 : 0.7, son: m.son })
      } else if (m.jeu === 'arpege' && '1234'.includes(c)) {
        const note = c === '4' ? aigu : voicing[Number(c) - 1]
        ev.push({ pas, duree: tenue(m.rythme, i), notes: [note], velocite: i % 4 === 0 ? 0.85 : 0.65, son: m.son })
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
      ev.push({ pas: mesure * PAS_PAR_MESURE + i * 2, duree: n * 2, notes: [j], velocite: 0.85 })
    })
  })
  return ev
}

export function evenements(b: Boucle): Evenement[] {
  switch (b.instrument) {
    case 'batterie':
      return batterie(b.motif as MotifBatterie)
    case 'basse':
      return basse(b.motif as MotifBasse)
    case 'guitare':
    case 'piano':
      return harmonie(b.motif as MotifHarmonie, b.instrument)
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
 * Accord final du morceau (une seule frappe, au début d'une mesure, sur l'accord de la mineur) :
 * piano et guitare plaquent l'accord, la basse tient la fondamentale, la batterie frappe grosse
 * caisse et caisse claire ensemble. Le chant se tait. Sert au son et aux gestes.
 */
export function evenementsFinal(b: Boucle): Evenement[] {
  const accord = GRILLE[0]
  switch (b.instrument) {
    case 'batterie':
      return ['kick', 'snare'].map((v) => ({ pas: 0, duree: 1, notes: [v], velocite: 1 }))
    case 'basse':
      return [{ pas: 0, duree: 14, notes: [accord.fondamentale], velocite: 1 }]
    case 'guitare':
    case 'piano': {
      const m = b.motif as MotifHarmonie
      const voicing = accord.notes.map((n) => transpose(n, (m.octave ?? 0) * 12))
      const notes = b.instrument === 'piano' ? [transpose(accord.fondamentale, 12), ...voicing] : voicing
      return [{ pas: 0, duree: 16, notes, velocite: 0.95, son: m.son }]
    }
    case 'chant':
      return []
  }
}
