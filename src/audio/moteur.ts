// Moteur audio : 5 pistes calées sur une horloge commune (Tone.Transport, 100 BPM, 4/4).
// Les changements de boucle démarrent au début de la mesure suivante (quantification).
import * as Tone from 'tone'
import { INSTRUMENTS, MESURES, boucle, type Boucle, type Instrument } from './catalogue'
import { fantomesPossibles, humaniser } from './humain'
import { ambiance, ambianceCourante, ambianceJouee, subdivisionSwing, surAmbiance, surHumeur, type Ambiance } from './styles'
import { creerCouleur, type Couleur } from './couleur'
import { evenements, evenementsFinal, enTemps, PAS_PAR_MESURE, type Evenement } from './motifs'
import { creerSynth, type EffetVoix, type SynthPiste } from './instruments'
import { boucleA, type Plan } from '../director/arrangeur'
import { ARRET, brancherLecteur, lireHorloge, type Horloge } from '../director/horloge'
import { brancherSourceParDefaut } from '../director/source'
import { chargerBanque } from './echantillons'

/**
 * Volume de départ de chaque piste (dB). Le même pour tous : chaque boucle est déjà ramenée au même
 * volume perçu par son gain (niveaux.ts), donc les instruments sonnent à égalité.
 */
export const VOLUMES_DEFAUT: Record<Instrument, number> = { batterie: 0, basse: 0, guitare: 0, piano: 0, chant: 0 }

interface Piste {
  synth: SynthPiste
  canal: Tone.Channel
  analyseur: Tone.Meter
  partie: Tone.Part<EvenementPartie> | null
  boucle: string | null
  /** Mesure (absolue) à laquelle la boucle courante a commencé ou commencera. */
  entree: number
}

/** Joue un évènement de la boucle `b` comme un musicien (humain.ts) : placement, force, accords. */
function jouerHumain(synth: SynthPiste, b: Boucle, ev: Evenement, rang: number, tour: number, t: number, pas: number) {
  const h = humaniser(b, ev, rang, tour)
  if (h) synth.jouer(h.ev, t + h.decalage, (ev.sonne ?? ev.duree) * pas)
}

/**
 * Crée une Part Tone.js qui rejoue une boucle de 4 mesures en continu, jouée humainement : chaque tour
 * de boucle est un peu différent du précédent (placement, nuances, notes fantômes).
 */
/** Évènement d'une partie : son rang dans la boucle (graine du hasard) et sa position. */
type EvenementPartie = Evenement & { rang: number; time: string }

export function creerPartie(id: string, synth: SynthPiste) {
  const pas = Tone.Time('16n').toSeconds()
  const b = boucle(id)
  const evs = evenements(b)
  const tous = [...evs, ...fantomesPossibles(b, evs)].map((ev, rang) => ({ ...ev, rang, time: enTemps(ev.pas) }))
  const partie = new Tone.Part<EvenementPartie>((t, ev) => {
    // Numéro du tour de boucle, lu sur le transport du contexte de la partie (temps réel ou export).
    const transport = partie.context.transport
    const tour = Math.floor(transport.getTicksAtTime(t) / (transport.PPQ * 4 * MESURES))
    jouerHumain(synth, b, ev, ev.rang, tour, t, pas)
  }, tous)
  partie.loop = true
  partie.loopEnd = `${MESURES}m`
  return partie
}

/**
 * La chaîne de mixage : un synthé et une tranche de console par instrument, puis compresseur et
 * limiteur. Construite dans le contexte audio courant (temps réel, ou hors ligne pour l'export).
 */
export function creerMixage() {
  // Limiteur à genou franc : le Tone.Limiter par défaut a un genou de 30 dB et laisse passer les
  // attaques de batterie au-dessus de 0 dB (écrêtage à l'écoute et dans l'export).
  // Derrière lui, une sécurité douce : transparente sous 0,9, elle arrondit vers 1 les rares attaques
  // plus rapides que le limiteur (jamais d'écrêtage net).
  const securite = new Tone.WaveShaper((x) => {
    const a = Math.abs(x)
    return a <= 0.9 ? x : Math.sign(x) * (0.9 + 0.1 * Math.tanh((a - 0.9) / 0.1))
  }, 4096).toDestination()
  const limiteur = new Tone.Compressor({ threshold: -2, ratio: 20, knee: 0, attack: 0.001, release: 0.08 }).connect(securite)
  const couleur = creerCouleur(limiteur)
  const compresseur = new Tone.Compressor({ threshold: -18, ratio: 3, attack: 0.01, release: 0.2 }).connect(couleur.entree)
  const mix = {} as Record<Instrument, { synth: SynthPiste; canal: Tone.Channel }>
  for (const inst of INSTRUMENTS) {
    const synth = creerSynth(inst)
    const canal = new Tone.Channel({ volume: VOLUMES_DEFAUT[inst] }).connect(compresseur)
    synth.sortie.connect(canal)
    mix[inst] = { synth, canal }
  }
  return { pistes: mix, couleur }
}

/**
 * Règle le transport et la couleur du mixage sur une ambiance, telle que l'humeur la transforme :
 * tempo, swing, filtre, vinyle, salle et grain.
 */
export function reglerAmbiance(transport: ReturnType<typeof Tone.getTransport>, couleur: Couleur, a: Ambiance) {
  const j = ambianceJouee(a)
  transport.bpm.value = j.tempo
  transport.swing = j.swing
  transport.swingSubdivision = subdivisionSwing(j)
  couleur.appliquer(j)
}

/**
 * Programme un morceau arrangé sur le transport courant : une partie par moment de jeu (calée sur
 * la grille d'accords comme en composition), puis l'accord final. Sert à l'écoute et à l'export.
 */
export function programmerMorceau(plan: Plan, synthDe: (inst: Instrument) => SynthPiste) {
  const t = Tone.getTransport()
  const pas = Tone.Time('16n').toSeconds()
  const parties: Tone.Part<EvenementPartie>[] = []
  const evenements: number[] = []
  for (const inst of INSTRUMENTS) {
    const info = plan.pistes[inst]
    if (!info) continue
    const synth = synthDe(inst)
    for (const seg of info.segments) {
      const partie = creerPartie(info.boucle, synth)
      partie.start(`${seg.debut}m`, `${seg.debut % MESURES}m`).stop(`${seg.fin}m`)
      parties.push(partie)
    }
    if (plan.accordFinal.instruments.includes(inst)) {
      const b = boucle(info.boucle)
      evenementsFinal(b).forEach((ev, rang) => {
        evenements.push(t.schedule((temps) => jouerHumain(synth, b, ev, rang, -1, temps, pas), `${plan.accordFinal.mesure}m`))
      })
    }
  }
  return { parties, evenements }
}

class MoteurAudio {
  private pistes: Partial<Record<Instrument, Piste>> = {}
  private pret = false
  private couleur: Couleur | null = null
  /** Ambiance réglée sur le transport. */
  ambiance: Ambiance = ambianceCourante()
  effetVoix: EffetVoix = 'aucun'
  /** Instant (horloge audio) du dernier démarrage programmé. */
  private debut = 0
  /** Morceau arrangé en cours (mode « morceau ») ; null en mode composition. */
  morceau: Plan | null = null
  /** Le morceau a été joué jusqu'au bout (les musiciens restent saluer). */
  morceauFini = false
  private partiesMorceau: Tone.Part<EvenementPartie>[] = []
  private evenementsMorceau: number[] = []

  /** À appeler après un geste de l'utilisateur (règle des navigateurs). */
  async initialiser() {
    await Tone.start()
    if (this.pret) return
    const t = Tone.getTransport()
    t.timeSignature = 4
    const { pistes: mix, couleur } = creerMixage()
    this.couleur = couleur
    this.appliquerAmbiance(ambianceCourante())
    // L'ambiance choisie dans le studio règle le tempo, le swing et la couleur du son.
    surAmbiance((a) => this.appliquerAmbiance(a))
    // L'humeur change le tempo et le grain du son : en lecture, au début de la mesure suivante (avec les
    // nouvelles notes des boucles) ; à l'arrêt, tout de suite.
    surHumeur(() => {
      const t = Tone.getTransport()
      if (!this.enLecture) return this.appliquerAmbiance(this.ambiance)
      const marge = Tone.Time(Tone.getContext().lookAhead + 0.05).toTicks()
      const mesure = Math.ceil((t.ticks + marge) / (t.PPQ * 4))
      t.scheduleOnce(() => this.appliquerAmbiance(this.ambiance), `${mesure}m`)
    })
    for (const inst of INSTRUMENTS) {
      const { synth, canal } = mix[inst]
      const analyseur = new Tone.Meter({ normalRange: true, smoothing: 0.7 })
      canal.connect(analyseur)
      this.pistes[inst] = { synth, canal, analyseur, partie: null, boucle: null, entree: 0 }
    }
    this.pret = true
  }

  /** Tempo, swing et couleur d'une ambiance (à l'arrêt de préférence : le tempo change aussitôt). */
  appliquerAmbiance(a: Ambiance) {
    this.ambiance = a
    if (this.couleur) reglerAmbiance(Tone.getTransport(), this.couleur, a)
  }

  get enLecture() {
    return Tone.getTransport().state === 'started'
  }

  lecture() {
    if (!this.pret) throw new Error('Moteur non initialisé')
    if (this.enLecture) return
    if (this.morceau) {
      // En mode morceau, « lecture » rejoue le morceau depuis le début.
      this.jouerMorceau(this.morceau, this.surFin)
      return
    }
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

  private surFin?: () => void

  /**
   * Joue un morceau arrangé (src/director/arrangeur.ts) depuis le début. Les boucles de la
   * composition sont mises de côté (leur choix est gardé) et reviennent avec quitterMorceau().
   * `surFin` est appelé, côté image, quand le dernier accord a fini de résonner.
   */
  jouerMorceau(plan: Plan, surFin?: () => void) {
    if (!this.pret) throw new Error('Moteur non initialisé')
    const t = Tone.getTransport()
    t.stop()
    this.viderMorceau()
    // Mise de côté des parties de la composition.
    for (const inst of INSTRUMENTS) {
      const p = this.piste(inst)
      p.partie?.dispose()
      p.partie = null
    }
    this.morceau = plan
    this.morceauFini = false
    this.surFin = surFin
    this.appliquerAmbiance(ambiance(plan.ambiance))
    const prog = programmerMorceau(plan, (inst) => this.piste(inst).synth)
    this.partiesMorceau.push(...prog.parties)
    this.evenementsMorceau.push(...prog.evenements)
    // Fin : on laisse résonner le dernier accord, puis on arrête et on prévient l'interface.
    this.evenementsMorceau.push(
      t.schedule((temps) => {
        t.stop(temps)
        Tone.getDraw().schedule(() => {
          this.morceauFini = true
          this.surFin?.()
        }, temps)
      }, plan.secondes),
    )
    t.position = 0
    this.debut = Tone.now() + 0.05
    t.start(this.debut)
  }

  /** Revient à la composition : les boucles choisies reprennent (à l'arrêt). */
  quitterMorceau() {
    if (!this.morceau) return
    Tone.getTransport().stop()
    this.viderMorceau()
    this.morceau = null
    this.morceauFini = false
    this.surFin = undefined
    for (const inst of INSTRUMENTS) {
      const p = this.piste(inst)
      if (p.boucle) this.choisirBoucle(inst, p.boucle)
    }
  }

  private viderMorceau() {
    const t = Tone.getTransport()
    this.partiesMorceau.forEach((p) => p.dispose())
    this.evenementsMorceau.forEach((id) => t.clear(id))
    this.partiesMorceau = []
    this.evenementsMorceau = []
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

  /** Contexte audio du navigateur (sons de clic de l'interface). */
  contexte() {
    return Tone.getContext().rawContext as AudioContext
  }

  /** Niveau imposé (export vidéo : la musique ne joue pas, on le déduit du plan). */
  niveauImpose: ((inst: Instrument) => number) | null = null

  /** Niveau sonore instantané de la piste, entre 0 et 1 (pour les animations). */
  niveau(inst: Instrument): number {
    if (this.niveauImpose) return this.niveauImpose(inst)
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
    if (this.morceau) return this.infoMorceau(inst, p)
    return { boucle: p.boucle, entree: p.entree, coupe: p.canal.mute, niveau: this.niveau(inst) }
  }

  /**
   * En mode morceau : la « boucle » de la piste n'est donnée que pendant ses moments de jeu
   * (à l'instant audible), puis devient l'accord final ; entre deux, null (le musicien attend).
   */
  private infoMorceau(inst: Instrument, p: Piste) {
    const plan = this.morceau!
    const info = plan.pistes[inst]
    const niveau = this.niveau(inst)
    const h = lireHorloge()
    const id = info && h.enLecture ? boucleA(plan, inst, h.mesure) : null
    return { boucle: id, entree: 0, coupe: p.canal.mute, niveau }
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

// Position audible de la musique pour l'image : Tone.js programme les sons un peu à l'avance
// (lookAhead) et la carte son ajoute sa latence ; on lit donc le transport à l'instant réellement entendu.
brancherLecteur((): Horloge => {
  const transport = Tone.getTransport()
  if (transport.state !== 'started') return ARRET
  const ctx = Tone.getContext()
  const brut = ctx.rawContext as AudioContext
  const latence = (brut.outputLatency || brut.baseLatency || 0) as number
  const ticks = Math.max(0, transport.getTicksAtTime(ctx.currentTime - latence))
  const temps = ticks / transport.PPQ
  const pas = temps * 4
  return { enLecture: true, pas, temps, mesure: Math.floor(pas / PAS_PAR_MESURE) }
})
brancherSourceParDefaut(moteur)

// Les vrais sons (environ 1 Mo) sont téléchargés en arrière-plan, après les premiers éléments de la
// page ; s'ils ne sont pas encore prêts au premier son, les synthés jouent en attendant.
setTimeout(() => void chargerBanque(), 1200)
