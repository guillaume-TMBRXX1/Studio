// Moteur audio : 5 pistes calées sur une horloge commune (Tone.Transport, 100 BPM, 4/4).
// Les changements de boucle démarrent au début de la mesure suivante (quantification).
import * as Tone from 'tone'
import { INSTRUMENTS, MESURES, TEMPO, boucle, type Instrument } from './catalogue'
import { evenements, enTemps, type Evenement } from './motifs'
import { creerSynth, type EffetVoix, type SynthPiste } from './instruments'

export const VOLUMES_DEFAUT: Record<Instrument, number> = { batterie: -1, basse: -5, guitare: -9, piano: -8, chant: -6 }

interface Piste {
  synth: SynthPiste
  canal: Tone.Channel
  analyseur: Tone.Meter
  partie: Tone.Part<Evenement & { time: string }> | null
  boucle: string | null
  /** Mesure (absolue) à laquelle la boucle courante a commencé ou commencera. */
  entree: number
}

/** Crée une Part Tone.js qui rejoue une boucle de 4 mesures en continu. */
export function creerPartie(id: string, synth: SynthPiste) {
  const pas = Tone.Time('16n').toSeconds()
  const partie = new Tone.Part<Evenement & { time: string }>(
    (t, ev) => synth.jouer(ev, t, ev.duree * pas),
    evenements(boucle(id)).map((ev) => ({ ...ev, time: enTemps(ev.pas) })),
  )
  partie.loop = true
  partie.loopEnd = `${MESURES}m`
  return partie
}

class MoteurAudio {
  private pistes: Partial<Record<Instrument, Piste>> = {}
  private pret = false
  effetVoix: EffetVoix = 'aucun'
  /** Instant (horloge audio) du dernier démarrage programmé. */
  private debut = 0

  /** À appeler après un geste de l'utilisateur (règle des navigateurs). */
  async initialiser() {
    await Tone.start()
    if (this.pret) return
    const t = Tone.getTransport()
    t.bpm.value = TEMPO
    t.timeSignature = 4
    const limiteur = new Tone.Limiter(-1).toDestination()
    const compresseur = new Tone.Compressor({ threshold: -18, ratio: 3, attack: 0.01, release: 0.2 }).connect(limiteur)
    for (const inst of INSTRUMENTS) {
      const synth = creerSynth(inst)
      const canal = new Tone.Channel({ volume: VOLUMES_DEFAUT[inst] }).connect(compresseur)
      const analyseur = new Tone.Meter({ normalRange: true, smoothing: 0.7 })
      synth.sortie.connect(canal)
      canal.connect(analyseur)
      this.pistes[inst] = { synth, canal, analyseur, partie: null, boucle: null, entree: 0 }
    }
    this.pret = true
  }

  get enLecture() {
    return Tone.getTransport().state === 'started'
  }

  lecture() {
    if (!this.pret) throw new Error('Moteur non initialisé')
    if (this.enLecture) return
    // Après un arrêt, la lecture repart de 0 : on recale chaque boucle sur la première mesure.
    for (const inst of INSTRUMENTS) {
      const p = this.pistes[inst]
      if (p?.boucle && p.entree !== 0) this.choisirBoucle(inst, p.boucle)
    }
    this.debut = Tone.now() + 0.05
    Tone.getTransport().start(this.debut)
  }

  arret() {
    // Une pause demandée juste après Lecture ne doit pas tomber avant le démarrage programmé.
    Tone.getTransport().stop(Math.max(Tone.now(), this.debut + 0.01))
  }

  /**
   * Choisit la boucle d'une piste (null = silence). En lecture, le changement a lieu au début
   * de la mesure suivante, et la boucle reprend à la bonne mesure de la grille d'accords.
   * Renvoie la mesure de démarrage.
   */
  choisirBoucle(inst: Instrument, id: string | null): number {
    const p = this.piste(inst)
    const t = Tone.getTransport()
    let mesure = 0
    if (this.enLecture) {
      // Marge pour l'anticipation de Tone (lookAhead) : on ne programme jamais dans le passé.
      const marge = Tone.Time(Tone.getContext().lookAhead + 0.05).toTicks()
      const tpm = t.PPQ * 4
      mesure = Math.ceil((t.ticks + marge) / tpm)
    }
    const ancienne = p.partie
    if (ancienne) {
      if (this.enLecture) {
        ancienne.stop(`${mesure}m`)
        t.scheduleOnce(() => ancienne.dispose(), `${mesure}:1:0`)
      } else ancienne.dispose()
    }
    p.partie = null
    p.boucle = id
    p.entree = mesure
    if (id) {
      const partie = creerPartie(id, p.synth)
      // Décalage dans la boucle = position de cette mesure dans la grille de 4 accords.
      partie.start(`${mesure}m`, `${mesure % MESURES}m`)
      p.partie = partie
    }
    return mesure
  }

  couper(inst: Instrument, coupe: boolean) {
    this.piste(inst).canal.mute = coupe
  }

  volume(inst: Instrument, db: number) {
    this.piste(inst).canal.volume.rampTo(db, 0.05)
  }

  choisirEffetVoix(e: EffetVoix) {
    this.effetVoix = e
    this.piste('chant').synth.effet?.(e)
  }

  /** Niveau sonore instantané de la piste, entre 0 et 1 (pour les animations). */
  niveau(inst: Instrument): number {
    const p = this.pistes[inst]
    if (!p) return 0
    const v = p.analyseur.getValue()
    return Math.min(1, (typeof v === 'number' ? v : v[0]) * 2.5)
  }

  /** Position musicale courante. */
  position() {
    const t = Tone.getTransport()
    const tpm = t.PPQ * 4
    const mesureAbs = Math.floor(t.ticks / tpm)
    return {
      mesure: mesureAbs,
      /** Mesure dans la grille de 4 accords (0 → 3). */
      mesureGrille: mesureAbs % MESURES,
      temps: Math.floor((t.ticks % tpm) / t.PPQ),
      secondes: t.seconds,
    }
  }

  /** État d'une piste pour l'animation, sans erreur si le moteur n'est pas encore prêt. */
  infoPiste(inst: Instrument) {
    const p = this.pistes[inst]
    if (!p) return null
    return { boucle: p.boucle, entree: p.entree, coupe: p.canal.mute, niveau: this.niveau(inst) }
  }

  etatPiste(inst: Instrument) {
    const p = this.piste(inst)
    return { boucle: p.boucle, entree: p.entree, coupe: p.canal.mute, volume: p.canal.volume.value }
  }

  private piste(inst: Instrument) {
    const p = this.pistes[inst]
    if (!p) throw new Error('Moteur non initialisé')
    return p
  }
}

export const moteur = new MoteurAudio()
export type { MoteurAudio }
