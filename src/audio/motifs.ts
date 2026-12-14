// Traduction des motifs (texte du catalogue) en évènements musicaux datés en pas de double-croche.
// Fonctions pures : aucune dépendance au moteur audio, faciles à tester.
import { transposer } from './notes'
import { MESURES, ambianceDe, type Accord, type Boucle, type MotifBasse, type MotifBatterie, type MotifChant, type MotifHarmonie } from './catalogue'
import { grilleDe, humeurDe, sonParDefaut } from './styles'
import { midi } from './notes'
import { ADLIBS } from './voix'
import { gainBoucle } from './niveaux'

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
   * Variante de son : batterie naturel / poussiere / feutre / trap / house ; basse mediator / ronde / 808 / synthe ; guitare clair / crunch /
   * muet / funk / cuivres ; claviers piano / rhodes / clavinet / orgue / synthe ; chant : la syllabe, ou le nom de l'ad-lib (« ayy »).
   * Batterie, voix « scratch » : platines.
   */
  son?: string
  /** Roulement (charleston trap) : nombre de frappes serrées dans la durée de l'évènement (2 ou 3). */
  repete?: number
  /** Basse 808 : la note glisse depuis la précédente au lieu d'être rejouée. */
  glisse?: boolean
  /** Note tirée (blues) : elle part de `tire` demi-tons plus bas et monte jusqu'à sa hauteur (bend). */
  tire?: number
  /** Charleston ouvert (house). */
  ouvert?: boolean
  /** Synthé : ouverture du filtre (0 fermé → 1 ouvert), quand la boucle a un balayage. */
  filtre?: number
  /** Gain de la boucle (linéaire, voir niveaux.ts) : appliqué à la sortie de l'instrument, au moment de la note. */
  niveau?: number
  /** Accord joué humainement (humain.ts) : décalage (s) et force relative de chaque note (cordes grattées, accord roulé). */
  decalages?: number[]
  poids?: number[]
  /** Note fantôme de caisse claire (humain.ts) : jouée ou non selon le tour de boucle. */
  fantome?: boolean
  /**
   * Fluidité (lignes d'une note à la fois : basse, chant, arpèges) : `lie` = la note suivante part dès la fin
   * de celle-ci (elles s'enchaînent sans silence) ; `enchaine` = cette note prolonge la précédente.
   */
  lie?: boolean
  enchaine?: boolean
  /** Durée du son en pas, quand il sonne plus longtemps que la note écrite (arpège laissé résonner). */
  sonne?: number
}

const transpose = transposer

/** Sons qui ne résonnent pas (notes étouffées, cuivres, synthé, orgue) : leurs arpèges restent tels quels. */
const SONS_COURTS = ['muet', 'funk', 'cuivres', 'synthe', 'orgue', 'clavinet']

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
        const pas = mesure * PAS_PAR_MESURE + i
        if (c === 'x' || c === 'o') ev.push({ pas, duree: 1, notes: [voix], velocite: c === 'x' ? 1 : 0.45, son })
        // Roulements (trap) : r = deux frappes dans la double-croche, t = trois (triolet).
        // Charleston ouvert (house) : le « tss » des contretemps.
        else if (c === 'h') ev.push({ pas, duree: 2, notes: [voix], velocite: 0.9, son, ouvert: true })
        else if (c === 'r' || c === 't') ev.push({ pas, duree: 1, notes: [voix], velocite: 0.8, son, repete: c === 'r' ? 2 : 3 })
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
    const intervalle: Record<string, number> = { R: 0, '3': estMineur(accord) ? 3 : 4, '5': 7, '6': 9, O: 12, '7': majSept ? 11 : 10 }
    // Note de passage : un demi-ton sous (a) ou au-dessus (A) de la prochaine fondamentale, dans le même
    // registre que celle-ci (la ligne de basse « glisse » vers l'accord suivant).
    const suivante = grille[(mesure + 1) % grille.length].fondamentale
    ;[...m.rythme].forEach((c, i) => {
      let note: string | null = null
      if (c in intervalle) note = transpose(accord.fondamentale, intervalle[c])
      else if (c === 'a') note = transpose(suivante, -1)
      else if (c === 'A') note = transpose(suivante, 1)
      // 808 : ^ monte à l'octave en glissant, _ redescend sur la fondamentale en glissant.
      else if (c === '^') note = transpose(accord.fondamentale, 12)
      else if (c === '_') note = accord.fondamentale
      if (!note) return
      const e: Evenement = { pas: mesure * PAS_PAR_MESURE + i, duree: tenue(m.rythme, i), notes: [note], velocite: c === 'R' ? 1 : 0.85, son }
      if (c === '^' || c === '_') e.glisse = true
      ev.push(e)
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
      } else if (m.jeu === 'arpege' && c === 'b') {
        // Note bleue (blues) : la tierce mineure, tirée d'un demi-ton jusqu'à la tierce majeure de l'accord.
        const tierce = transpose(accord.fondamentale, 28 + decalage)
        ev.push({ pas, duree: tenue(m.rythme, i), notes: [tierce], velocite: 0.9, son, tire: 1 })
      } else if (m.jeu === 'arpege' && '12345'.includes(c)) {
        const note = c === '4' ? aigu : c === '5' ? voicing[3] ?? voicing[2] : voicing[Number(c) - 1]
        const e: Evenement = { pas, duree: tenue(m.rythme, i), notes: [note], velocite: i % 4 === 0 ? 0.85 : 0.65, son }
        // Arpège : les notes résonnent jusqu'au changement d'accord (cordes à vide, pédale du piano),
        // sauf sons étouffés ou courts par nature.
        if (!SONS_COURTS.includes(son ?? '')) e.sonne = Math.max(e.duree, PAS_PAR_MESURE - i)
        ev.push(e)
      }
    })
  })
  // Balayage (synthé house) : le filtre s'ouvre sur les quatre mesures (fermé au début, grand ouvert à la fin).
  if (m.balayage) for (const e of ev) e.filtre = +(e.pas / (MESURES * PAS_PAR_MESURE - 1)).toFixed(3)
  return ev
}

/**
 * Mélodie écrite pour l'humeur d'origine, chantée sur une autre suite d'accords : une note longue ou sur
 * le temps qui frotterait contre le nouvel accord glisse d'un demi-ton vers la note de l'accord voisine
 * (une note juste au-dessus d'une note de l'accord ; une tierce mineure sur un accord majeur, sauf en blues
 * où c'est la note bleue). Les notes de passage restent : la mélodie garde son dessin.
 */
export function ajusterNote(note: string, accord: Accord, blues = false): string {
  const h = midi(note)
  const racine = midi(accord.fondamentale) % 12
  const classes = new Set([accord.fondamentale, ...accord.notes].map((n) => midi(n) % 12))
  const c = h % 12
  if (classes.has(c)) return note
  if (classes.has((c + 11) % 12)) return transpose(note, -1)
  if (!blues && c === (racine + 3) % 12 && classes.has((racine + 4) % 12)) return transpose(note, 1)
  return note
}

function chant(m: MotifChant): Evenement[] {
  const ev: Evenement[] = []
  m.melodie.forEach((ligne, mesure) => {
    const jetons = ligne.trim().split(/\s+/)
    jetons.forEach((j, i) => {
      if (j === '-' || j === '.') return
      let n = 1
      while (jetons[i + n] === '-') n++
      // « A4~ » : note tirée d'un demi-ton (bend d'harmonica).
      const tiree = j.endsWith('~')
      // 8 croches par mesure : une croche = 2 pas.
      const e: Evenement = { pas: mesure * PAS_PAR_MESURE + i * 2, duree: n * 2, notes: [tiree ? j.slice(0, -1) : j], velocite: 0.85, son: m.harmonica ? 'harmonica' : (m.syllabe ?? 'ah') }
      if (tiree) e.tire = 1
      ev.push(e)
    })
  })
  // Ad-libs (rap) : une ligne de 16 pas par mesure ; un chiffre lance l'interjection correspondante.
  m.adlibs?.forEach((ligne, mesure) => {
    ;[...ligne].forEach((c, i) => {
      const nom = ADLIBS[Number(c) - 1]
      if (nom) ev.push({ pas: mesure * PAS_PAR_MESURE + i, duree: 4, notes: ['adlib'], velocite: 1, son: nom })
    })
  })
  return ev.sort((a, b) => a.pas - b.pas)
}

/** Son joué par une boucle : le sien, sinon celui de son ambiance. */
export function sonDe(b: Boucle): string | undefined {
  const propre = b.instrument === 'guitare' || b.instrument === 'piano' ? (b.motif as MotifHarmonie).son : undefined
  return propre ?? sonParDefaut(ambianceDe(b), b.instrument)
}

/** Évènements d'une boucle, chacun portant le gain de la boucle (même volume perçu pour toutes). */
export function evenements(b: Boucle): Evenement[] {
  const niveau = gainBoucle(b)
  const evs = evenementsBruts(b).map((ev) => ({ ...ev, niveau }))
  return b.instrument === 'batterie' ? evs : lier(evs)
}

/**
 * Notes liées : dans une ligne d'une note à la fois (basse, mélodie, arpège), une note suivie
 * immédiatement d'une autre s'y enchaîne (la fin de la boucle s'enchaîne avec son début). Une note
 * répétée (même hauteur) n'est pas liée : elle doit être rejouée (coup de langue, coup de souffle).
 */
function lier(evs: Evenement[]): Evenement[] {
  const ligne = evs.filter((e) => e.notes.length === 1 && e.notes[0] !== 'adlib').sort((a, c) => a.pas - c.pas)
  const longueur = MESURES * PAS_PAR_MESURE
  ligne.forEach((e, i) => {
    const suivante = ligne[(i + 1) % ligne.length]
    const debut = i + 1 < ligne.length ? suivante.pas : suivante.pas + longueur
    if (suivante !== e && debut === e.pas + e.duree && suivante.notes[0] !== e.notes[0]) {
      e.lie = true
      suivante.enchaine = true
    }
  })
  return evs
}

function evenementsBruts(b: Boucle): Evenement[] {
  const grille = grilleDe(ambianceDe(b))
  switch (b.instrument) {
    case 'batterie':
      return batterie(b.motif as MotifBatterie, sonDe(b))
    case 'basse':
      return basse(b.motif as MotifBasse, grille, sonDe(b))
    case 'guitare':
    case 'piano':
      return harmonie(b.motif as MotifHarmonie, b.instrument, grille, sonDe(b))
    case 'chant': {
      const evs = chant(b.motif as MotifChant)
      const a = ambianceDe(b)
      // Les mélodies du catalogue sont écrites pour l'humeur d'origine ; celle du visiteur est chantée telle quelle.
      if (humeurDe(a) === a.humeur || b.id.startsWith('ma-melodie-')) return evs
      for (const e of evs) {
        if (e.notes[0] === 'adlib' || (e.pas % 4 !== 0 && e.duree < 4)) continue
        e.notes = [ajusterNote(e.notes[0], grille[Math.floor(e.pas / PAS_PAR_MESURE) % grille.length], a.id === 'blues-chicago')]
      }
      return evs
    }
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
  const niveau = gainBoucle(b)
  return accordFinal(b).map((ev) => ({ ...ev, niveau }))
}

function accordFinal(b: Boucle): Evenement[] {
  const accord = grilleDe(ambianceDe(b))[0]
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
