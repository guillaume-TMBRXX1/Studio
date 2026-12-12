// Instruments synthétisés (boucles provisoires) : un « synthé » par piste, créé dans le contexte audio courant
// (ce qui permet aussi de les rendre hors ligne pour les tests).
import * as Tone from 'tone'
import type { Instrument } from './catalogue'
import type { Evenement } from './motifs'

import type { EffetVoix, Syllabe } from './voix'
export { EFFETS_VOIX, type EffetVoix } from './voix'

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

/**
 * Formants des voyelles : trois résonances [fréquence, gain] qui donnent le timbre « a » ou « ou ».
 * Une consonne est imitée par un départ sur d'autres formants qui glissent vite vers la voyelle.
 */
type Formants = [number, number][]
const VOYELLES: Record<'a' | 'u', Formants> = {
  a: [[800, 1], [1150, 0.6], [2900, 0.25]],
  u: [[330, 1], [720, 0.35], [2500, 0.08]],
}
const SYLLABES_VOIX: Record<Syllabe, { voyelle: 'a' | 'u'; consonne?: Formants; glisse?: number; attaque: number }> = {
  ah: { voyelle: 'a', attaque: 0.06 },
  ou: { voyelle: 'u', attaque: 0.07 },
  la: { voyelle: 'a', consonne: [[360, 1], [1300, 0.45], [2700, 0.2]], glisse: 0.07, attaque: 0.025 },
  da: { voyelle: 'a', consonne: [[300, 1], [1700, 0.4], [2600, 0.2]], glisse: 0.035, attaque: 0.008 },
}

/** Voix synthétique (formants) qui chante sur une syllabe + chaîne d'effets de voix. */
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
  const filtres = VOYELLES.a.map(([f, g], k) => {
    const gain = new Tone.Gain(g * 3).connect(formants)
    const filtre = new Tone.Filter({ frequency: f, Q: [6, 8, 10][k], type: 'bandpass' }).connect(gain)
    entree.connect(filtre)
    return [filtre, gain] as const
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
    jouer: (ev, t, d) => {
      // Syllabe de la note : départ sur la consonne, puis glissement vers la voyelle.
      const s = SYLLABES_VOIX[(ev.son as Syllabe) ?? 'ah'] ?? SYLLABES_VOIX.ah
      filtres.forEach(([filtre, gain], k) => {
        const [f, g] = VOYELLES[s.voyelle][k]
        filtre.frequency.cancelScheduledValues(t)
        if (s.consonne) {
          filtre.frequency.setValueAtTime(s.consonne[k][0], t)
          filtre.frequency.linearRampToValueAtTime(f, t + (s.glisse ?? 0.05))
        } else filtre.frequency.setValueAtTime(f, t)
        gain.gain.setValueAtTime(g * 3, t)
      })
      voix.envelope.attack = s.attaque
      voix.triggerAttackRelease(ev.notes[0], d * 0.95, t, ev.velocite)
    },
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
