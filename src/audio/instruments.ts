// Instruments synthétisés (boucles provisoires) : un « synthé » par piste, créé dans le contexte audio courant
// (ce qui permet aussi de les rendre hors ligne pour les tests).
import * as Tone from 'tone'
import type { Instrument } from './catalogue'
import type { Evenement } from './motifs'

export type EffetVoix = 'aucun' | 'grave' | 'aigu' | 'robot' | 'echo' | 'cathedrale'
export const EFFETS_VOIX: { id: EffetVoix; nom: string }[] = [
  { id: 'aucun', nom: 'Naturelle' },
  { id: 'grave', nom: 'Grave' },
  { id: 'aigu', nom: 'Aiguë' },
  { id: 'robot', nom: 'Robot' },
  { id: 'echo', nom: 'Écho' },
  { id: 'cathedrale', nom: 'Cathédrale' },
]

export interface SynthPiste {
  sortie: Tone.ToneAudioNode
  /** Joue un évènement à l'instant audio `t` ; `duree` en secondes. */
  jouer(ev: Evenement, t: number, duree: number): void
  /** Uniquement pour le chant. */
  effet?(e: EffetVoix): void
  /** Résolu quand le synthé est prêt à sonner (réverbération calculée). */
  pret?: Promise<unknown>
  liberer(): void
}

function batterie(): SynthPiste {
  // Gain réduit : grosse caisse et caisse claire tombent souvent ensemble (crête > 1 sinon).
  const sortie = new Tone.Gain(0.5)
  const kick = new Tone.MembraneSynth({ pitchDecay: 0.05, octaves: 6, envelope: { attack: 0.001, decay: 0.38, sustain: 0, release: 0.1 } }).connect(sortie)
  const filtreCaisse = new Tone.Filter(1400, 'highpass').connect(sortie)
  const caisse = new Tone.NoiseSynth({ noise: { type: 'white' }, envelope: { attack: 0.001, decay: 0.17, sustain: 0 }, volume: -6 }).connect(filtreCaisse)
  const corps = new Tone.MembraneSynth({ pitchDecay: 0.02, octaves: 2, envelope: { attack: 0.001, decay: 0.12, sustain: 0 }, volume: -10 }).connect(sortie)
  const filtreCharley = new Tone.Filter(8000, 'highpass').connect(sortie)
  const charley = new Tone.NoiseSynth({ noise: { type: 'white' }, envelope: { attack: 0.001, decay: 0.045, sustain: 0 }, volume: -12 }).connect(filtreCharley)
  return {
    sortie,
    jouer(ev, t) {
      const v = ev.velocite
      if (ev.notes[0] === 'kick') kick.triggerAttackRelease('C1', '8n', t, v)
      else if (ev.notes[0] === 'snare') {
        caisse.triggerAttackRelease('16n', t, v)
        corps.triggerAttackRelease('G2', '16n', t, v)
      } else charley.triggerAttackRelease('32n', t, v)
    },
    liberer: () => [kick, caisse, corps, charley, filtreCaisse, filtreCharley, sortie].forEach((n) => n.dispose()),
  }
}

function basse(): SynthPiste {
  const sortie = new Tone.Gain(0.8)
  const synth = new Tone.MonoSynth({
    oscillator: { type: 'fmsquare', modulationIndex: 0.6 } as Tone.OmniOscillatorOptions,
    filter: { Q: 1.2, type: 'lowpass', rolloff: -24 },
    envelope: { attack: 0.005, decay: 0.25, sustain: 0.6, release: 0.18 },
    filterEnvelope: { attack: 0.005, decay: 0.2, sustain: 0.35, release: 0.2, baseFrequency: 110, octaves: 2.8 },
  }).connect(sortie)
  return {
    sortie,
    jouer: (ev, t, d) => synth.triggerAttackRelease(ev.notes[0], d * 0.92, t, ev.velocite),
    liberer: () => [synth, sortie].forEach((n) => n.dispose()),
  }
}

function guitare(): SynthPiste {
  const sortie = new Tone.Gain(0.55)
  const chorus = new Tone.Chorus({ frequency: 1.2, delayTime: 3.5, depth: 0.5, wet: 0.4 }).connect(sortie).start()
  const clair = new Tone.PolySynth(Tone.Synth, {
    oscillator: { type: 'fattriangle', count: 2, spread: 14 } as Tone.OmniOscillatorOptions,
    envelope: { attack: 0.004, decay: 0.6, sustain: 0.25, release: 0.5 },
  }).connect(chorus)
  const filtre = new Tone.Filter(2600, 'lowpass').connect(sortie)
  const saturation = new Tone.Distortion(0.45).connect(filtre)
  const crunch = new Tone.PolySynth(Tone.Synth, {
    oscillator: { type: 'sawtooth' },
    envelope: { attack: 0.004, decay: 0.4, sustain: 0.35, release: 0.25 },
    volume: -8,
  }).connect(saturation)
  return {
    sortie,
    jouer(ev, t, d) {
      const s = ev.son === 'crunch' ? crunch : clair
      // Accord « gratté » : les cordes partent avec quelques millisecondes d'écart.
      ev.notes.forEach((n, i) => s.triggerAttackRelease(n, d * 0.95, t + i * 0.012, ev.velocite))
    },
    liberer: () => [clair, crunch, chorus, saturation, filtre, sortie].forEach((n) => n.dispose()),
  }
}

function piano(): SynthPiste {
  const sortie = new Tone.Gain(0.6)
  const reverb = new Tone.Freeverb({ roomSize: 0.6, dampening: 3000, wet: 0.18 }).connect(sortie)
  const synth = new Tone.PolySynth(Tone.FMSynth, {
    harmonicity: 3,
    modulationIndex: 1.6,
    oscillator: { type: 'sine' },
    modulation: { type: 'sine' },
    envelope: { attack: 0.002, decay: 1.4, sustain: 0.12, release: 1.0 },
    modulationEnvelope: { attack: 0.002, decay: 0.5, sustain: 0, release: 0.5 },
  }).connect(reverb)
  synth.maxPolyphony = 24
  return {
    sortie,
    jouer: (ev, t, d) => ev.notes.forEach((n) => synth.triggerAttackRelease(n, d, t, ev.velocite * 0.8)),
    liberer: () => [synth, reverb, sortie].forEach((n) => n.dispose()),
  }
}

/** Voix synthétique « aah » (formants) + chaîne d'effets de voix. */
function chant(): SynthPiste {
  const sortie = new Tone.Gain(0.9)
  // Effets, du premier au dernier : hauteur → robot → écho → cathédrale.
  const reverb = new Tone.Reverb({ decay: 7, preDelay: 0.03, wet: 0.12 }).connect(sortie)
  const echo = new Tone.FeedbackDelay({ delayTime: '8n.', feedback: 0.42, wet: 0 }).connect(reverb)
  const robot = new Tone.BitCrusher({ bits: 5 }).connect(echo)
  robot.wet.value = 0
  const hauteur = new Tone.PitchShift({ pitch: 0, wet: 0 }).connect(robot)
  const formants = new Tone.Gain(1).connect(hauteur)
  // Trois filtres en parallèle imitent les formants de la voyelle « a ».
  const entree = new Tone.Gain(1)
  const filtres = [
    [800, 6, 1],
    [1150, 8, 0.6],
    [2900, 10, 0.25],
  ].map(([f, q, g]) => {
    const gain = new Tone.Gain(g * 3).connect(formants)
    const filtre = new Tone.Filter({ frequency: f, Q: q, type: 'bandpass' }).connect(gain)
    entree.connect(filtre)
    return [filtre, gain]
  })
  const vibrato = new Tone.Vibrato({ frequency: 5.2, depth: 0.08 }).connect(entree)
  const voix = new Tone.MonoSynth({
    oscillator: { type: 'sawtooth' },
    portamento: 0.04,
    filter: { type: 'lowpass', frequency: 4000, Q: 0.5 },
    envelope: { attack: 0.06, decay: 0.2, sustain: 0.85, release: 0.25 },
    filterEnvelope: { attack: 0.06, decay: 0.2, sustain: 1, release: 0.25, baseFrequency: 3500, octaves: 0 },
    volume: -4,
  }).connect(vibrato)

  return {
    sortie,
    jouer: (ev, t, d) => voix.triggerAttackRelease(ev.notes[0], d * 0.95, t, ev.velocite),
    pret: reverb.ready,
    effet(e) {
      hauteur.pitch = e === 'grave' ? -5 : e === 'aigu' ? 7 : 0
      hauteur.wet.rampTo(e === 'grave' || e === 'aigu' ? 1 : 0, 0.05)
      robot.wet.rampTo(e === 'robot' ? 1 : 0, 0.05)
      echo.wet.rampTo(e === 'echo' ? 0.45 : 0, 0.05)
      reverb.wet.rampTo(e === 'cathedrale' ? 0.6 : 0.12, 0.05)
    },
    liberer: () => [voix, vibrato, entree, ...filtres.flat(), formants, hauteur, robot, echo, reverb, sortie].forEach((n) => n.dispose()),
  }
}

export function creerSynth(instrument: Instrument): SynthPiste {
  const synth = { batterie, basse, guitare, piano, chant }[instrument]()
  // Garde-fou : une même voix ne peut pas redémarrer à un instant antérieur ou égal au précédent
  // (Tone.js lève alors une erreur). Cela arrive quand l'appareil est saturé et que l'horloge
  // rattrape son retard, ou juste après une pause suivie d'une reprise. On décale d'une milliseconde.
  const derniers = new Map<string, number>()
  const jouer = synth.jouer.bind(synth)
  synth.jouer = (ev, t, duree) => {
    const voix = instrument === 'batterie' ? ev.notes[0] : 'toutes'
    const avant = derniers.get(voix) ?? -1
    const temps = t > avant ? t : avant + 0.001
    derniers.set(voix, temps)
    try {
      jouer(ev, temps, duree)
    } catch {
      // Appareil très saturé : Tone.js refuse parfois une note arrivée en retard. On la saute
      // plutôt que d'interrompre la musique (une note manquée ne s'entend presque pas).
    }
  }
  return synth
}
