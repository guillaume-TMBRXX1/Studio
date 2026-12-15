// Mélodie de chant créée par le visiteur : une grille de 4 mesures × 8 croches, sur la grille d'accords
// de l'ambiance choisie (toutes les grilles restent dans la gamme de la mineur / do majeur). Elle devient une boucle de chant comme les autres (même son, mêmes gestes, même export).
// « Proposer une mélodie » en compose une selon des règles simples de mélodie (fonctions pures).
import { MESURES, enregistrerBoucle, type Boucle } from '../audio/catalogue'
import { ambianceCourante, grilleDe, humeurCourante } from '../audio/styles'
import { midi } from '../audio/notes'
import { enMajeur } from '../audio/motifs'
import type { Syllabe } from '../audio/voix'

/** Une croche : nom de note (attaque), « - » (la note précédente continue) ou « . » (silence). */
export type Jeton = string
export interface Melodie {
  /** 4 mesures de 8 croches. */
  mesures: Jeton[][]
  syllabe: Syllabe
}

export const CROCHES = 8
/** Notes proposées, de la plus aiguë à la plus grave : la gamme de la mineur, dans la voix de Mellow. */
export const NOTES = ['E5', 'D5', 'C5', 'B4', 'A4', 'G4', 'F4', 'E4', 'D4', 'C4']

/** Grille d'accords de l'ambiance et de l'humeur choisies. */
export const grilleCourante = () => grilleDe(ambianceCourante())

/** Notes de l'accord d'une mesure (classes de hauteur 0 → 11) : fondamentale et notes jouées. */
const classes = (mesure: number) => {
  const g = grilleCourante()
  const a = g[mesure % g.length]
  return new Set([a.fondamentale, ...a.notes].map((n) => midi(n) % 12))
}
/**
 * Note réellement chantée pour une ligne de la grille : en humeur joyeuse, la mélodie passe en majeur
 * (les lignes restent les mêmes à l'écran ; seul le son change).
 */
export const noteChantee = (note: string) => (humeurCourante()?.gamme === 'majeure' && ambianceCourante().saveur !== 'blues' ? enMajeur(note) : note)
export const estDansAccord = (note: string, mesure: number) => classes(mesure).has(midi(noteChantee(note)) % 12)

export const melodieVide = (syllabe: Syllabe = 'la'): Melodie => ({ mesures: Array.from({ length: MESURES }, () => Array(CROCHES).fill('.')), syllabe })
export const estVide = (m: Melodie) => m.mesures.every((l) => l.every((j) => j === '.'))

/** Index de la croche où commence la note qui occupe la croche `i` (−1 : silence). */
export function debutNote(ligne: Jeton[], i: number): number {
  let k = i
  while (k >= 0 && ligne[k] === '-') k--
  return k >= 0 && ligne[k] !== '.' ? k : -1
}

/** Pose une note (ou l'efface si on touche le début d'une note de même hauteur). Renvoie la nouvelle ligne et l'action. */
export function toucher(ligne: Jeton[], i: number, note: string): { ligne: Jeton[]; action: 'pose' | 'efface' } {
  const l = [...ligne]
  const d = debutNote(l, i)
  if (d === i && l[i] === note) {
    l[i] = '.'
    for (let k = i + 1; k < l.length && l[k] === '-'; k++) l[k] = '.'
    return { ligne: l, action: 'efface' }
  }
  l[i] = note
  // La suite de l'ancienne note (si on pose au milieu d'elle) devient du silence.
  for (let k = i + 1; k < l.length && l[k] === '-'; k++) l[k] = '.'
  return { ligne: l, action: 'pose' }
}

/** Tient la note commencée en `debut` jusqu'à la croche `fin` (glisser le doigt). */
export function tenir(ligne: Jeton[], debut: number, fin: number): Jeton[] {
  const l = [...ligne]
  if (l[debut] === '.' || l[debut] === '-') return l
  let k = debut + 1
  for (; k <= fin && k < l.length; k++) l[k] = '-'
  for (; k < l.length && l[k] === '-'; k++) l[k] = '.'
  return l
}

/** Petit condensé stable d'une mélodie : identifiant de sa boucle (une boucle neuve à chaque retouche). */
function condense(m: Melodie, ambiance: string) {
  const texte = ambiance + m.syllabe + m.mesures.map((l) => l.join(' ')).join('|')
  let h = 2166136261
  for (let i = 0; i < texte.length; i++) h = Math.imul(h ^ texte.charCodeAt(i), 16777619)
  return (h >>> 0).toString(36)
}

/**
 * Transforme la mélodie en boucle de chant de l'ambiance choisie, enregistrée dans le catalogue
 * (renvoie son identifiant ; un identifiant neuf par mélodie et par ambiance).
 */
export function boucleMelodie(m: Melodie): string {
  const notes = m.mesures.flat().filter((j) => j !== '.' && j !== '-').length
  const ambiance = ambianceCourante().id
  const b: Boucle = {
    id: `ma-melodie-${condense(m, ambiance)}`,
    instrument: 'chant',
    ambiance,
    nom: 'Ma mélodie',
    fichier: null,
    intensite: notes > 18 ? 3 : notes > 9 ? 2 : 1,
    motif: { melodie: m.mesures.map((l) => l.join(' ')), syllabe: m.syllabe },
  }
  enregistrerBoucle(b)
  return b.id
}

export const estMaMelodie = (id: string | null) => !!id && id.startsWith('ma-melodie-')

// ——— Proposer une mélodie ———

// Rythmes d'une mesure (x = note, - = tenue, . = silence). La 4e mesure finit sur une note longue.
const RYTHMES = ['x - x - x - - .', 'x . x x x - - .', '. . x - x - x -', 'x - - - x - - -', 'x x x - x - . .', 'x - x x - - x -', '. x x - x - - -', 'x - x - x x x -']
const FINS = ['x - - - - - . .', 'x - x - - - - .', 'x x x - - - - .', '. . x - - - - -']

/**
 * Compose une mélodie : même rythme aux mesures 1 et 3 (on retient mieux), une variante en 2, une fin tenue en 4.
 * Les temps forts tombent sur une note de l'accord, proche de la précédente ; entre deux, on avance par
 * petits pas dans la gamme. La phrase monte jusqu'à la 3e mesure puis redescend.
 */
export function proposerMelodie(syllabe: Syllabe = 'la', alea: () => number = Math.random): Melodie {
  const tirer = <T,>(liste: T[]) => liste[Math.floor(alea() * liste.length)]
  const r1 = tirer(RYTHMES)
  let r2 = tirer(RYTHMES)
  if (r2 === r1) r2 = RYTHMES[(RYTHMES.indexOf(r1) + 3) % RYTHMES.length]
  const rythmes = [r1, r2, r1, tirer(FINS)].map((r) => r.split(' '))
  // Hauteurs : index dans NOTES (0 = la plus aiguë). Cible de chaque mesure : la courbe de la phrase.
  const cible = [5, 4, 2, 5].map((c) => c + Math.round(alea() * 2 - 1))
  let precedente = cible[0]
  const mesures = rythmes.map((r, m) => {
    const accord = NOTES.map((n, i) => (estDansAccord(n, m) ? i : -1)).filter((i) => i >= 0)
    const attaques = r.map((j, i) => (j === 'x' ? i : -1)).filter((i) => i >= 0)
    return r.map((j, i) => {
      if (j !== 'x') return j
      const fort = i % 4 === 0 || i === attaques[0] || (m === 3 && i === attaques[attaques.length - 1])
      let n: number
      if (fort) {
        // Note de l'accord la plus proche d'un point entre la note précédente et la cible de la mesure.
        const vise = (precedente + cible[m]) / 2 + (alea() - 0.5)
        n = accord.reduce((a, b) => (Math.abs(b - vise) < Math.abs(a - vise) ? b : a))
      } else {
        // Petit pas vers la cible (parfois la même note, parfois une tierce).
        const sens = Math.sign(cible[m] - precedente) || (alea() < 0.5 ? -1 : 1)
        const pas = alea() < 0.2 ? 0 : alea() < 0.8 ? 1 : 2
        n = Math.min(NOTES.length - 1, Math.max(0, precedente + sens * pas))
      }
      precedente = n
      return NOTES[n]
    })
  })
  return { mesures, syllabe }
}

// ——— Mémoire du téléphone : la mélodie est retrouvée à la visite suivante ———

const CLE = 'studio.melodie'
export function chargerMelodie(): Melodie | null {
  try {
    const m = JSON.parse(localStorage.getItem(CLE) ?? 'null') as Melodie | null
    if (m && Array.isArray(m.mesures) && m.mesures.length === MESURES && m.mesures.every((l) => l.length === CROCHES)) return m
  } catch {
    // mémoire indisponible ou abîmée : on repart d'une proposition
  }
  return null
}
export function sauverMelodie(m: Melodie) {
  try {
    localStorage.setItem(CLE, JSON.stringify(m))
  } catch {
    // navigation privée : tant pis, la mélodie vit le temps de la visite
  }
}
