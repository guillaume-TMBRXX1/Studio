// « Partitions » pour l'animation : les instants où chaque instrument joue, tirés des mêmes motifs
// que le son (src/audio/motifs.ts). Les gestes sont ainsi calés exactement sur les notes.
// (Quand les boucles viendront de fichiers WAV, on retombera sur le niveau sonore et les temps.)
import { ambianceDe, boucle, MESURES } from '../audio/catalogue'
import { humeurDe } from '../audio/styles'
import { midi } from '../audio/notes'
import { evenements, evenementsFinal, PAS_PAR_MESURE, type Evenement } from '../audio/motifs'

export const PAS_BOUCLE = MESURES * PAS_PAR_MESURE

export interface Attaque {
  pas: number
  duree: number
  velocite: number
  /** Nombre de notes jouées ensemble (accord) ou voix de batterie. */
  notes: number
  voix: string
  /** Rang de l'attaque dans sa voix (pour alterner : coup de médiator vers le bas puis vers le haut…). */
  rang: number
  /** Hauteur moyenne des notes (numéro MIDI : 60 = do central) ; 0 pour la batterie. */
  hauteur: number
  /** Basse 808 : la note glisse depuis la précédente (la main tourne la molette au lieu de frapper). */
  glisse?: boolean
  /** Note tirée (blues) : demi-tons parcourus pendant le bend. */
  tire?: number
  /** Synthé : ouverture du filtre au moment de l'attaque (0 → 1), quand la boucle a un balayage. */
  filtre?: number
}

export { midi } from '../audio/notes'

export interface Partition {
  id: string
  intensite: number
  /**
   * Attaques triées par voix : « kick », « snare », « hihat », ou « note » pour les autres instruments
   * (et « adlib » pour les interjections du rappeur).
   * Batterie : « mains » réunit caisse claire et charleston (pour les roulements, main après main),
   * « frappes » grosse caisse et caisse claire (main gauche sur le pad de samples).
   */
  voix: Record<string, Attaque[]>
}

const cache = new Map<string, Partition>()

/** Identifiant de la partition de l'accord final d'une boucle (mode morceau). */
export const idFinal = (idBoucle: string) => `final:${idBoucle}`

export function partition(id: string): Partition {
  // « final:<boucle> » : l'accord final joué par l'instrument de cette boucle.
  const final = id.startsWith('final:')
  const b = boucle(final ? id.slice(6) : id)
  // Les notes dépendent de l'humeur choisie : une partition par boucle et par humeur.
  const cle = humeurDe(ambianceDe(b)) + '|' + id
  let p = cache.get(cle)
  if (p) return p
  const liste: Evenement[] = final ? evenementsFinal(b) : evenements(b)
  const voix: Record<string, Attaque[]> = {}
  for (const ev of liste) {
    const nom = b.instrument === 'batterie' || ev.notes[0] === 'adlib' ? ev.notes[0] : 'note'
    const hauteur = nom !== 'note' ? 0 : ev.notes.reduce((s, n) => s + midi(n), 0) / ev.notes.length
    const a: Attaque = { pas: ev.pas, duree: ev.duree, velocite: ev.velocite, notes: ev.notes.length, voix: nom, rang: 0, hauteur }
    if (ev.glisse) a.glisse = true
    if (ev.filtre !== undefined) a.filtre = ev.filtre
    if (ev.tire) a.tire = ev.tire
    ;(voix[nom] ??= []).push(a)
    if (nom === 'snare' || nom === 'hihat') (voix.mains ??= []).push({ ...a, voix: 'mains' })
    // Pad de samples : la main gauche frappe la grosse caisse et la caisse claire.
    // (chaque attaque y garde le nom de sa voix d'origine).
    if (nom === 'kick' || nom === 'snare') (voix.frappes ??= []).push({ ...a })
  }
  for (const liste of Object.values(voix)) {
    liste.sort((a, c) => a.pas - c.pas)
    liste.forEach((a, i) => (a.rang = i))
  }
  p = { id, intensite: b.intensite, voix }
  cache.set(cle, p)
  return p
}

/** Attaque suivante d'une voix (après `a`, en bouclant) et nombre de pas avant elle, vu depuis `pas`. */
export function suivante(liste: Attaque[], a: Attaque, pas: number): { attaque: Attaque; dans: number } {
  const s = liste[(a.rang + 1) % liste.length]
  const p = ((pas % PAS_BOUCLE) + PAS_BOUCLE) % PAS_BOUCLE
  let dans = s.pas - p
  if (dans <= 0) dans += PAS_BOUCLE
  return { attaque: s, dans }
}

/** Attaque précédente d'une voix (avant `a`, en bouclant). */
export const precedente = (liste: Attaque[], a: Attaque) => liste[(a.rang - 1 + liste.length) % liste.length]

/**
 * Dernière attaque d'une voix avant la position `pas` (dans la boucle, décimale), en tenant compte
 * du bouclage. Renvoie aussi le nombre de pas écoulés depuis. Rien si la voix est vide.
 */
export function derniere(liste: Attaque[] | undefined, pas: number): { attaque: Attaque; depuis: number } | null {
  if (!liste || liste.length === 0) return null
  const p = ((pas % PAS_BOUCLE) + PAS_BOUCLE) % PAS_BOUCLE
  // Recherche dichotomique de la dernière attaque ≤ p.
  let bas = 0, haut = liste.length - 1, trouve = -1
  while (bas <= haut) {
    const m = (bas + haut) >> 1
    if (liste[m].pas <= p) {
      trouve = m
      bas = m + 1
    } else haut = m - 1
  }
  if (trouve === -1) {
    const a = liste[liste.length - 1]
    return { attaque: a, depuis: p + PAS_BOUCLE - a.pas }
  }
  return { attaque: liste[trouve], depuis: p - liste[trouve].pas }
}
