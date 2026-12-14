// Humanisation du jeu : les partitions sont exactes (au pas de double-croche près, mêmes forces à
// chaque tour) ; de vrais musiciens ne le sont pas. À l'instant où chaque note part, on lui donne un
// petit décalage de placement, une force qui varie, des accents ; la caisse claire ajoute des notes
// fantômes, la guitare gratte ses accords vers le bas ou vers le haut, le piano les roule un peu.
// Le hasard est reproductible : il dépend de la boucle, de la note et du tour de boucle, si bien
// que deux tours diffèrent mais que l'écoute, l'export et les tests entendent la même chose.
import donnees from '../data/humain.json'
import { PAS_PAR_MESURE, type Evenement } from './motifs'
import { ambianceDe, type Boucle, type Instrument } from './catalogue'

interface Reglage {
  flou: number
  nuance: number
  retard?: number
  gratte?: number
  roule?: number
}
const INSTRUMENTS = donnees.instruments as Record<Instrument, Reglage>
/** Décalage commun à toutes les notes (s) : les écarts en avance restent ainsi après la grille. */
export const DECALAGE_BASE: number = donnees.decalageBase
const ACCENTS_CHARLESTON: number[] = donnees.accentsCharleston
const PAS_FANTOMES: number[] = donnees.fantomes.pas
const [FANTOME_MIN, FANTOME_MAX] = donnees.fantomes.velocite
const FORCE_MAX: number = donnees.forceMax

let actif = true
/** Active ou coupe l'humanisation (comparaisons à l'oreille et tests) : coupée, la partition est jouée telle quelle. */
export function imposerHumain(oui: boolean) {
  actif = oui
}

/** Petit générateur pseudo-aléatoire (mulberry32), à partir d'un texte (boucle, note, tour). */
export function hasard(graine: string) {
  let h = 2166136261
  for (let i = 0; i < graine.length; i++) h = Math.imul(h ^ graine.charCodeAt(i), 16777619)
  return () => {
    h = (h + 0x6d2b79f5) | 0
    let t = Math.imul(h ^ (h >>> 15), 1 | h)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Tirage en cloche (loi normale), borné à ±2,5 écarts types. */
function cloche(alea: () => number) {
  const g = Math.sqrt(-2 * Math.log(1 - alea())) * Math.cos(2 * Math.PI * alea())
  return Math.max(-2.5, Math.min(2.5, g))
}

/**
 * Notes fantômes possibles d'une boucle de batterie : caisse claire très douce sur quelques
 * doubles-croches libres (ni grosse caisse ni caisse claire à cet endroit). Ajoutées aux évènements ;
 * chacune ne sonne qu'à certains tours (probabilité « fantomes » du toucher de l'ambiance).
 */
export function fantomesPossibles(b: Boucle, ev: Evenement[]): Evenement[] {
  if (b.instrument !== 'batterie' || !ambianceDe(b).toucher.fantomes) return []
  const caisse = ev.filter((e) => e.notes[0] === 'snare')
  if (!caisse.length) return []
  const occupes = new Set(ev.filter((e) => e.notes[0] === 'kick' || e.notes[0] === 'snare').map((e) => e.pas))
  const mesures = Math.ceil((Math.max(...ev.map((e) => e.pas)) + 1) / PAS_PAR_MESURE)
  const res: Evenement[] = []
  for (let m = 0; m < mesures; m++) {
    for (const p of PAS_FANTOMES) {
      const pas = m * PAS_PAR_MESURE + p
      if (!occupes.has(pas)) res.push({ pas, duree: 1, notes: ['snare'], velocite: FANTOME_MIN, son: caisse[0].son, fantome: true })
    }
  }
  return res
}

/**
 * Version jouée d'un évènement au tour `tour` de la boucle : décalage (s, toujours ≥ 0) et évènement
 * aux forces humanisées ; null si la note ne sonne pas à ce tour (note fantôme).
 */
export function humaniser(b: Boucle, ev: Evenement, rang: number, tour: number): { decalage: number; ev: Evenement } | null {
  if (!actif) return ev.fantome ? null : { decalage: 0, ev }
  const toucher = ambianceDe(b).toucher
  const r = INSTRUMENTS[b.instrument]
  const alea = hasard(`${b.id}|${rang}|${tour}`)
  // Ampleur générale de ce tour : un musicien ne joue jamais deux fois tout à fait aussi fort.
  const ampleur = 1 + donnees.tour * toucher.nuance * cloche(hasard(`${b.id}|tour|${tour}`))
  if (ev.fantome) {
    if (alea() >= toucher.fantomes) return null
    const v = FANTOME_MIN + alea() * (FANTOME_MAX - FANTOME_MIN)
    return { decalage: DECALAGE_BASE + toucher.retardCaisse + r.flou * toucher.flou * cloche(alea), ev: { ...ev, velocite: v * ampleur } }
  }
  let retard = r.retard ?? 0
  let force = 1 + r.nuance * toucher.nuance * cloche(alea)
  const voix = ev.notes[0]
  if (b.instrument === 'batterie') {
    // Caisse claire derrière le temps (hip-hop, lo-fi, soul) ; charleston accentué sur les temps.
    if (voix === 'snare') retard += toucher.retardCaisse
    // Les roulements trap restent mécaniques (c'est leur son) ; les autres charlestons sont accentués.
    if (voix === 'hihat' && !ev.repete && !ev.ouvert) force *= ACCENTS_CHARLESTON[ev.pas % 4]
  }
  // Le décalage ne descend jamais sous 0 : le flou reste centré sur DECALAGE_BASE + retard.
  const decalage = Math.max(0, DECALAGE_BASE + retard + r.flou * toucher.flou * cloche(alea))
  // Jamais plus de 20 % au-dessus de la partition : un batteur ne frappe pas beaucoup plus fort par hasard.
  const joue: Evenement = { ...ev, velocite: ev.velocite * Math.min(FORCE_MAX, force * ampleur) }
  if (ev.notes.length > 1) {
    if (b.instrument === 'guitare' && r.gratte) {
      // Coup de médiator vers le bas sur les temps, vers le haut ailleurs (cordes aiguës d'abord), à une
      // vitesse qui varie un peu ; les cordes du bas d'un coup vers le haut sonnent moins.
      const versLeBas = ev.pas % 4 === 0
      const ecart = r.gratte * (1 + 0.25 * cloche(alea))
      const n = ev.notes.length
      joue.decalages = ev.notes.map((_, i) => (versLeBas ? i : n - 1 - i) * ecart)
      joue.poids = ev.notes.map((_, i) => (versLeBas ? 1 : 0.75 + (0.25 * i) / (n - 1)))
    } else if (b.instrument === 'piano' && r.roule) {
      // Accord à peine roulé, note du dessus mise en avant (la « mélodie » de l'accord).
      const n = ev.notes.length
      joue.decalages = ev.notes.map(() => alea() * r.roule!)
      joue.poids = ev.notes.map((_, i) => (i === n - 1 ? 1.1 : 0.94))
    }
  }
  return { decalage, ev: joue }
}
