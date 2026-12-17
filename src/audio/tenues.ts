// Notes tenues enregistrées (chant « ou », orgue, synthé) : chaque prise est courte (1,4 s) et sa partie tenue
// boucle sans couture aussi longtemps que la note dure (voir scripts/preparer-sons-3.py, qui prépare les fichiers
// avec les mêmes valeurs). Une note manquante part de la prise la plus proche, transposée.
import * as Tone from 'tone'
import { midi } from './notes'

/** Longueur visée de la boucle (s), arrondie à un nombre entier de périodes de la note de la prise. */
const BOUCLE = 0.8
/** Fin du fichier après la boucle (s) : recopie de son début, jamais jouée en boucle. */
const QUEUE = 0.1
/** Début de la partie tenue dans une prise (s) : une note liée y démarre, sans rejouer l'attaque. */
const TENUE = 0.3

const frequence = (m: number) => 440 * 2 ** ((m - 69) / 12)

interface Prise {
  hauteur: number
  tampon: Tone.ToneAudioBuffer
  debut: number
  fin: number
}

export interface OptionsNote {
  /** Note liée : elle démarre dans la partie tenue de la prise, en fondu rapide (pas d'attaque). */
  liee?: boolean
  /** Note tirée (bend) : elle part `tire` demi-tons plus bas et monte en `glisse` secondes. */
  tire?: number
  glisse?: number
}

/** Note en train de sonner : sa source (pour la couper plus tôt) et sa fin prévue. */
export interface NoteTenue {
  source: Tone.ToneBufferSource
  fin: number
}

/**
 * Jeu de notes tenues branché sur `sortie`. `relache` : durée (s) du fondu de fin de chaque note.
 * Polyphonique : chaque note a sa propre source (accords d'orgue ou de synthé).
 */
export function jeuTenu(prises: Record<string, AudioBuffer>, sortie: Tone.ToneAudioNode, relache: number) {
  const liste: Prise[] = Object.entries(prises).map(([nom, b]) => {
    const hauteur = midi(nom)
    const f = frequence(hauteur)
    const fin = b.duration - QUEUE
    return { hauteur, tampon: new Tone.ToneAudioBuffer(b), debut: fin - Math.round(BOUCLE * f) / f, fin }
  })
  const proche = (h: number) => liste.reduce((a, x) => (Math.abs(x.hauteur - h) < Math.abs(a.hauteur - h) ? x : a))
  return {
    /** Joue `note` de `t` à `t + duree` (puis le fondu de fin), à la force `v` (gain). */
    jouer(note: string, t: number, duree: number, v: number, o: OptionsNote = {}): NoteTenue {
      const h = midi(note)
      const p = proche(h)
      const source = new Tone.ToneBufferSource({
        url: p.tampon,
        context: sortie.context,
        loop: true,
        loopStart: p.debut,
        loopEnd: p.fin,
        fadeIn: o.liee ? 0.05 : 0,
        fadeOut: relache,
        curve: 'linear',
      }).connect(sortie)
      const taux = 2 ** ((h - p.hauteur) / 12)
      if (o.tire) {
        source.playbackRate.setValueAtTime(taux * 2 ** (-o.tire / 12), t)
        source.playbackRate.linearRampToValueAtTime(taux, t + (o.glisse ?? 0.18))
      } else source.playbackRate.setValueAtTime(taux, t)
      source.start(t, o.liee ? TENUE : 0, undefined, v)
      source.stop(t + duree)
      return { source, fin: t + duree }
    },
  }
}

/** Coupe une note qui sonne encore à l'instant `t` (avec son fondu de fin) : passage lié à la note suivante. */
export function couper(n: NoteTenue | null, t: number) {
  if (!n || n.fin <= t) return
  n.source.stop(t)
  n.fin = t
}
