// « Partitions » pour l'animation : les instants où chaque instrument joue, tirés des mêmes motifs
// que le son (src/audio/motifs.ts). Les gestes sont ainsi calés exactement sur les notes.
// (Quand les boucles viendront de fichiers WAV, on retombera sur le niveau sonore et les temps.)
import { boucle, MESURES } from '../audio/catalogue'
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
}

export interface Partition {
  id: string
  intensite: number
  /** Attaques triées par voix : « kick », « snare », « hihat », ou « note » pour les autres instruments. */
  voix: Record<string, Attaque[]>
}

const cache = new Map<string, Partition>()

/** Identifiant de la partition de l'accord final d'une boucle (mode morceau). */
export const idFinal = (idBoucle: string) => `final:${idBoucle}`

export function partition(id: string): Partition {
  let p = cache.get(id)
  if (p) return p
  // « final:<boucle> » : l'accord final joué par l'instrument de cette boucle.
  const final = id.startsWith('final:')
  const b = boucle(final ? id.slice(6) : id)
  const liste: Evenement[] = final ? evenementsFinal(b) : evenements(b)
  const voix: Record<string, Attaque[]> = {}
  for (const ev of liste) {
    const nom = b.instrument === 'batterie' ? ev.notes[0] : 'note'
    ;(voix[nom] ??= []).push({ pas: ev.pas, duree: ev.duree, velocite: ev.velocite, notes: ev.notes.length, voix: nom, rang: 0 })
  }
  for (const liste of Object.values(voix)) {
    liste.sort((a, c) => a.pas - c.pas)
    liste.forEach((a, i) => (a.rang = i))
  }
  p = { id, intensite: b.intensite, voix }
  cache.set(id, p)
  return p
}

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
