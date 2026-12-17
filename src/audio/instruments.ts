// Instruments : vrais sons enregistrés (batterie, basse, guitare, piano) avec un synthé de secours,
// et voix de synthèse pour le chant. Un « synthé » par piste, créé dans le contexte audio courant
// (ce qui permet aussi de les rendre hors ligne pour les tests).
import * as Tone from 'tone'
import type { Instrument } from './catalogue'
import type { Evenement } from './motifs'

import type { EffetVoix, Syllabe } from './voix'
import { midi } from './notes'
import { banqueChargee, chargerBanque, chargerComplements, sonsEnregistres, type Banque } from './echantillons'
import { couper, jeuTenu, type NoteTenue } from './tenues'
export { EFFETS_VOIX, type EffetVoix } from './voix'

export interface SynthPiste {
  sortie: Tone.ToneAudioNode
  /** Joue un évènement à l'instant audio `t` ; `duree` en secondes. */
  jouer(ev: Evenement, t: number, duree: number): void
  /** Uniquement pour le chant. */
  effet?(e: EffetVoix): void
  /** Chant : entrée de la chaîne d'effets (les ad-libs enregistrés y passent aussi). */
  entree?: Tone.ToneAudioNode
  /** Résolu quand le synthé est prêt à sonner (réverbération calculée). */
  pret?: Promise<unknown>
  liberer(): void
}

/**
 * Partie d'instrument construite « à la demande », au premier appel : un son qu'aucune boucle de la
 * séance n'utilise (orgue, harmonica, synthé de secours une fois les vrais sons chargés…) ne coûte
 * alors rien. Même silencieux, chaque son de Tone.js garde des centaines de petits nœuds audio en
 * calcul permanent ; sur un ordinateur modeste, avec la 3D, le son finissait par saccader.
 * Construite dans le contexte audio d'origine, même si elle est appelée pendant un export.
 * Les modulations (trémolo, chorus) y démarrent avec `start(Tone.now())` : `start()` sans heure, appelé
 * pendant une note, ferait protester Tone.js ; `start(0)` laisserait l'oscillation immobile.
 */
function aLaDemande<T>(fabrique: () => T): { (): T; deja(): T | null } {
  const contexte = Tone.getContext()
  let valeur: T | null = null
  const obtenir = () => {
    if (valeur === null) {
      const avant = Tone.getContext()
      if (avant !== contexte) Tone.setContext(contexte)
      try {
        valeur = fabrique()
      } finally {
        if (avant !== contexte) Tone.setContext(avant)
      }
    }
    return valeur
  }
  obtenir.deja = () => valeur
  return obtenir
}

/**
 * Frappe simple, ou roulement (charleston trap) : `repete` frappes réparties dans la durée de l'évènement,
 * la première accentuée, les suivantes un peu plus douces.
 */
function roulement(ev: Evenement, t: number, d: number, frapper: (t: number, v: number) => void) {
  const n = ev.repete ?? 1
  for (let k = 0; k < n; k++) frapper(t + (k * d) / n, ev.velocite * (k === 0 ? 1 : 0.75))
}

function batterie(): SynthPiste {
  // Gain réduit : grosse caisse et caisse claire tombent souvent ensemble (crête > 1 sinon).
  // Les vrais kits passent aussi par cette sortie (avecEchantillons).
  const sortie = new Tone.Gain(0.5)
  // Kit de synthèse un peu relevé : même volume que les vrais kits (±3 dB selon le style ; test audio).
  const kit = new Tone.Gain(1.12).connect(sortie)
  const kick = new Tone.MembraneSynth({ pitchDecay: 0.05, octaves: 6, envelope: { attack: 0.001, decay: 0.38, sustain: 0, release: 0.1 } }).connect(kit)
  const filtreCaisse = new Tone.Filter(1400, 'highpass').connect(kit)
  const caisse = new Tone.NoiseSynth({ noise: { type: 'white' }, envelope: { attack: 0.001, decay: 0.17, sustain: 0 }, volume: -6 }).connect(filtreCaisse)
  const corps = new Tone.MembraneSynth({ pitchDecay: 0.02, octaves: 2, envelope: { attack: 0.001, decay: 0.12, sustain: 0 }, volume: -10 }).connect(kit)
  const filtreCharley = new Tone.Filter(8000, 'highpass').connect(kit)
  const charley = new Tone.NoiseSynth({ noise: { type: 'white' }, envelope: { attack: 0.001, decay: 0.045, sustain: 0 }, volume: -12 }).connect(filtreCharley)
  // Charleston ouvert (house) : le même bruit, qui sonne plus longtemps.
  const ouvert = new Tone.NoiseSynth({ noise: { type: 'white' }, envelope: { attack: 0.002, decay: 0.32, sustain: 0 }, volume: -15 }).connect(filtreCharley)
  return {
    sortie,
    jouer(ev, t, d) {
      const v = ev.velocite
      if (ev.notes[0] === 'scratch') return // pas de scratch en synthèse : seulement avec les vrais sons
      roulement(ev, t, d, (tk, vk) => {
        if (ev.notes[0] === 'kick') kick.triggerAttackRelease('C1', '8n', tk, vk)
        else if (ev.notes[0] === 'snare') {
          caisse.triggerAttackRelease('16n', tk, vk)
          corps.triggerAttackRelease('G2', '16n', tk, vk)
        } else if (ev.ouvert) ouvert.triggerAttackRelease('8n', tk, vk)
        else charley.triggerAttackRelease('64n', tk, vk)
      })
    },
    liberer: () => [kick, caisse, corps, charley, ouvert, filtreCaisse, filtreCharley, kit, sortie].forEach((n) => n.dispose()),
  }
}

function basse(): SynthPiste {
  const sortie = new Tone.Gain(0.8)
  const synth = new Tone.MonoSynth({
    oscillator: { type: 'fmsquare', modulationIndex: 0.6 } as Tone.OmniOscillatorOptions,
    filter: { Q: 1.2, type: 'lowpass', rolloff: -24 },
    envelope: { attack: 0.005, decay: 0.25, sustain: 0.6, release: 0.18 },
    filterEnvelope: { attack: 0.005, decay: 0.2, sustain: 0.35, release: 0.2, baseFrequency: 110, octaves: 2.8 },
    // −3 dB : même niveau que la basse enregistrée (dont les crêtes, plus marquées, limitent le gain).
    volume: -3,
  }).connect(sortie)
  // 808 de synthèse (avant le chargement des vrais sons) : sinus grave légèrement saturé, qui glisse.
  const saturation808 = new Tone.Distortion({ distortion: 0.3, wet: 0.4 }).connect(sortie)
  const s808 = new Tone.MonoSynth({
    oscillator: { type: 'sine' },
    filter: { type: 'lowpass', frequency: 900, Q: 0.5 },
    envelope: { attack: 0.004, decay: 1.6, sustain: 0.55, release: 0.12 },
    filterEnvelope: { attack: 0.001, decay: 0.1, sustain: 1, release: 0.1, baseFrequency: 900, octaves: 0 },
    volume: 2.5,
  }).connect(saturation808)
  // Basse synthé (house) de secours : dent de scie filtrée, attaque claquante.
  const synthe = new Tone.MonoSynth({
    oscillator: { type: 'sawtooth' },
    filter: { Q: 3, type: 'lowpass', rolloff: -24 },
    envelope: { attack: 0.003, decay: 0.3, sustain: 0.5, release: 0.08 },
    filterEnvelope: { attack: 0.002, decay: 0.18, sustain: 0.2, release: 0.1, baseFrequency: 140, octaves: 3.2 },
    volume: NIVEAU_BASSE_SYNTHE_SECOURS,
  }).connect(sortie)
  return {
    sortie,
    jouer: (ev, t, d) => {
      if (ev.son === 'synthe') return synthe.triggerAttackRelease(ev.notes[0], d * 0.85, t, ev.velocite)
      if (ev.son !== '808') return synth.triggerAttackRelease(ev.notes[0], ev.lie ? d + LIAISON : d * 0.92, t, ev.velocite)
      // Glissé : la nouvelle note part de la hauteur de la précédente (portamento).
      s808.portamento = ev.glisse ? GLISSE_808 : 0
      s808.triggerAttack(ev.notes[0], t, ev.velocite)
      s808.triggerRelease(t + d * 0.95)
    },
    liberer: () => [synth, s808, saturation808, synthe, sortie].forEach((n) => n.dispose()),
  }
}

/** Durée du glissé de la 808 (secondes). */
const GLISSE_808 = 0.07

function guitare(): SynthPiste {
  const sortie = new Tone.Gain(0.55)
  // Chaque son n'est construit qu'à sa première note (voir aLaDemande).
  const chorus = aLaDemande(() => new Tone.Chorus({ frequency: 1.2, delayTime: 3.5, depth: 0.5, wet: 0.4 }).connect(sortie).start(Tone.now()))
  const saturation = aLaDemande(() => {
    const filtre = new Tone.Filter(2600, 'lowpass').connect(sortie)
    return { entree: new Tone.Distortion(0.45).connect(filtre), filtre }
  })
  const clair = aLaDemande(() =>
    new Tone.PolySynth(Tone.Synth, {
      oscillator: { type: 'fattriangle', count: 2, spread: 14 } as Tone.OmniOscillatorOptions,
      envelope: { attack: 0.004, decay: 0.6, sustain: 0.25, release: 0.5 },
    }).connect(chorus()),
  )
  const crunch = aLaDemande(() =>
    new Tone.PolySynth(Tone.Synth, {
      oscillator: { type: 'sawtooth' },
      envelope: { attack: 0.004, decay: 0.4, sustain: 0.35, release: 0.25 },
      volume: -8,
    }).connect(saturation().entree),
  )
  const souffle = aLaDemande(() => cuivresSynth(sortie))
  // Notes tirées (blues) : une voix à part, dont on fait glisser la hauteur (detune) jusqu'à la note.
  const tireeClair = aLaDemande(() => new Tone.Synth({ oscillator: { type: 'fattriangle', count: 2, spread: 14 } as Tone.OmniOscillatorOptions, envelope: { attack: 0.004, decay: 0.6, sustain: 0.35, release: 0.4 } }).connect(chorus()))
  const tireeCrunch = aLaDemande(() => new Tone.Synth({ oscillator: { type: 'sawtooth' }, envelope: { attack: 0.004, decay: 0.4, sustain: 0.45, release: 0.25 }, volume: -8 }).connect(saturation().entree))
  return {
    sortie,
    jouer(ev, t, d) {
      if (ev.son === 'cuivres') return souffle().jouer(ev, t, d)
      if (ev.tire) {
        const voix = ev.son === 'crunch' || ev.son === 'sature' ? tireeCrunch() : tireeClair()
        voix.detune.setValueAtTime(-100 * ev.tire, t)
        voix.detune.linearRampToValueAtTime(0, t + (ev.glissando ? GLISSANDO : TIRE))
        return voix.triggerAttackRelease(ev.notes[0], d * 0.95, t, ev.velocite * ARPEGE)
      }
      const s = ev.son === 'crunch' || ev.son === 'sature' ? crunch() : clair()
      const duree = ev.son === 'muet' ? dureeEtouffee(d) : d * 0.95
      // Accord « gratté » : les cordes partent avec quelques millisecondes d'écart.
      parNote(ev, t, ev.velocite * (ev.notes.length === 1 ? ARPEGE : 1), (n, tn, v) => s.triggerAttackRelease(n, duree, tn, v), 0.012)
    },
    liberer: () => {
      const sat = saturation.deja()
      ;[clair.deja(), crunch.deja(), tireeClair.deja(), tireeCrunch.deja(), chorus.deja(), sat?.entree, sat?.filtre, ...(souffle.deja()?.noeuds ?? []), sortie].forEach((n) => n?.dispose())
    },
  }
}

/**
 * Cuivres de synthèse (avant le chargement de la vraie trompette) : dent de scie dont le filtre s'ouvre
 * à l'attaque, comme le souffle d'un cuivre. Les notes d'un accord partent ensemble (une section).
 */
function cuivresSynth(sortie: Tone.ToneAudioNode) {
  const gain = new Tone.Gain(NIVEAU_CUIVRES_SYNTH).connect(sortie)
  const synth = new Tone.PolySynth(Tone.MonoSynth, {
    oscillator: { type: 'sawtooth' },
    filter: { type: 'lowpass', Q: 1, rolloff: -24 },
    envelope: { attack: 0.03, decay: 0.3, sustain: 0.5, release: 0.12 },
    filterEnvelope: { attack: 0.04, decay: 0.25, sustain: 0.5, release: 0.15, baseFrequency: 350, octaves: 3 },
  }).connect(gain)
  synth.maxPolyphony = 16
  return {
    jouer: (ev: Evenement, t: number, d: number) => synth.triggerAttackRelease(ev.notes, d * 0.9, t, ev.velocite * (ev.notes.length === 1 ? ARPEGE : 1)),
    noeuds: [synth, gain],
  }
}

/**
 * Orgue (soul) : sons sinusoïdaux additionnés comme les tirettes d'un orgue à roues phoniques (fondamentale,
 * octave, quinte…), puis le haut-parleur tournant : léger vibrato et trémolo.
 */
function orgue(sortie: Tone.ToneAudioNode) {
  const tremolo = new Tone.Tremolo({ frequency: 6.2, depth: 0.22, spread: 0 }).connect(sortie).start(Tone.now())
  const vibrato = new Tone.Vibrato({ frequency: 6.2, depth: 0.04 }).connect(tremolo)
  const saturation = new Tone.Distortion({ distortion: 0.12, wet: 0.3 }).connect(vibrato)
  const synth = new Tone.PolySynth(Tone.Synth, {
    oscillator: { type: 'custom', partials: [1, 0.75, 0.5, 0.4, 0, 0.2, 0, 0.15] } as Tone.OmniOscillatorOptions,
    envelope: { attack: 0.006, decay: 0.05, sustain: 0.9, release: 0.07 },
  }).connect(saturation)
  synth.maxPolyphony = 24
  return { synth, noeuds: [synth, saturation, vibrato, tremolo] }
}

/** Piano électrique (Rhodes) : synthèse FM douce, avec le léger trémolo des modèles « suitcase ». */
function rhodes(sortie: Tone.ToneAudioNode) {
  const tremolo = new Tone.Tremolo({ frequency: 4.2, depth: 0.3, spread: 0 }).connect(sortie).start(Tone.now())
  const synth = new Tone.PolySynth(Tone.FMSynth, {
    harmonicity: 1,
    modulationIndex: 2.4,
    oscillator: { type: 'sine' },
    modulation: { type: 'sine' },
    envelope: { attack: 0.003, decay: 2.4, sustain: 0.22, release: 0.9 },
    modulationEnvelope: { attack: 0.002, decay: 0.4, sustain: 0.06, release: 0.4 },
  }).connect(tremolo)
  synth.maxPolyphony = 24
  return { synth, noeuds: [synth, tremolo] }
}

/** Clavinet (funk) : corde pincée nasillarde, onde à impulsions étroite filtrée. */
function clavinet(sortie: Tone.ToneAudioNode) {
  const filtre = new Tone.Filter({ frequency: 2600, type: 'lowpass', Q: 2.5 }).connect(sortie)
  const passeHaut = new Tone.Filter(240, 'highpass').connect(filtre)
  const synth = new Tone.PolySynth(Tone.Synth, {
    oscillator: { type: 'pulse', width: 0.22 } as Tone.OmniOscillatorOptions,
    envelope: { attack: 0.001, decay: 0.3, sustain: 0.12, release: 0.06 },
  }).connect(passeHaut)
  synth.maxPolyphony = 24
  return { synth, noeuds: [synth, passeHaut, filtre] }
}

// ——— Réverbération « Freeverb » native ————————————————————————————————————————————————
// Tone.Freeverb compte 8 filtres en peigne écrits en JavaScript (AudioWorklet), calculés en continu
// sur le fil audio : avec quatre réverbérations, 32 petits programmes tournent sans arrêt. Sur un
// ordinateur chargé (rendu 3D), ils prennent du retard et le son se coupe. L'effet étant linéaire, on
// calcule ici une fois sa réponse impulsionnelle, avec exactement les mêmes filtres que Tone.js, puis
// une convolution native du navigateur la rejoue : même son, presque aucun calcul en JavaScript.

const PEIGNES = [1557, 1617, 1491, 1422, 1277, 1356, 1188, 1116].map((n) => n / 44100)
const PASSE_TOUT = [225, 556, 441, 341]
const reponsesFreeverb = new Map<string, AudioBuffer>()

/** Réponse impulsionnelle stéréo de Tone.Freeverb (son « mouillé » seul). */
function reponseFreeverb(taille: number, amorti: number, frequence: number): AudioBuffer {
  const cle = `${taille}:${amorti}:${frequence}`
  const deja = reponsesFreeverb.get(cle)
  if (deja) return deja
  const n = Math.round(frequence * 3)
  const canaux: Float32Array[] = []
  // Passe-bas à un pôle de Tone.OnePoleFilter, placé avant les peignes.
  const a0 = 2 * Math.PI * amorti / frequence
  for (let c = 0; c < 2; c++) {
    const impulsion = new Float32Array(n)
    let y = 0
    for (let i = 0; i < n; i++) impulsion[i] = y = a0 * (i === 0 ? 1 : 0) + (1 - a0) * y
    const sortie = new Float32Array(n)
    // Quatre peignes par voie (les quatre premiers à gauche) : y[i] = x[i - d] + taille · y[i - d].
    // La ligne à retard de Tone.js lit floor(retard) + 1 échantillons en arrière.
    for (const retard of PEIGNES.slice(c * 4, c * 4 + 4)) {
      const d = Math.floor(retard * frequence) + 1
      const y = new Float32Array(n)
      for (let i = d; i < n; i++) y[i] = impulsion[i - d] + taille * y[i - d]
      for (let i = 0; i < n; i++) sortie[i] += y[i]
    }
    // Puis quatre passe-tout en série (biquad du navigateur, Q = 1).
    let signal = sortie
    for (const f of PASSE_TOUT) {
      const w = (2 * Math.PI * f) / frequence
      const alpha = Math.sin(w) / 2
      const cos = Math.cos(w)
      const [b0, b1, b2, a1, a2] = [1 - alpha, -2 * cos, 1 + alpha, -2 * cos, 1 - alpha].map((v) => v / (1 + alpha))
      const y = new Float32Array(n)
      let [x1, x2, y1, y2] = [0, 0, 0, 0]
      for (let i = 0; i < n; i++) {
        const x = signal[i]
        y[i] = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2
        ;[x2, x1, y2, y1] = [x1, x, y1, y[i]]
      }
      signal = y
    }
    canaux.push(signal)
  }
  // Réponse coupée sous -90 dB de sa crête (au-delà, inaudible ; une convolution coûte selon sa longueur).
  const crete = Math.max(...canaux.map((x) => x.reduce((m, v) => Math.max(m, Math.abs(v)), 0)))
  let fin = n
  while (fin > 1 && canaux.every((x) => Math.abs(x[fin - 1]) < crete * 10 ** (-90 / 20))) fin--
  const tampon = new AudioBuffer({ length: fin, numberOfChannels: 2, sampleRate: frequence })
  canaux.forEach((x, c) => tampon.copyToChannel(x.slice(0, fin), c))
  reponsesFreeverb.set(cle, tampon)
  return tampon
}

/** Équivalent natif de `new Tone.Freeverb({ roomSize, dampening, wet })`, branché sur `sortie`. */
function freeverb(sortie: Tone.ToneAudioNode, o: { roomSize: number; dampening: number; wet: number }) {
  const melange = new Tone.CrossFade(o.wet).connect(sortie)
  // Réponse donnée après la création : Tone.Convolver la chargerait avant d'appliquer normalize (niveau faussé).
  const salle = new Tone.Convolver({ normalize: false }).connect(melange.b)
  salle.buffer = new Tone.ToneAudioBuffer(reponseFreeverb(o.roomSize, o.dampening, melange.context.sampleRate))
  const entree = new Tone.Gain(1).fan(melange.a, salle)
  return { entree, noeuds: [entree, salle, melange] as Tone.ToneAudioNode[] }
}

/** Durée d'un accord étouffé (guitare funk) : un « tchak » très court. */
const dureeEtouffee = (d: number) => Math.min(d * 0.5, 0.11)

/**
 * Synthé analogique (house) : trois dents de scie désaccordées, un filtre passe-bas résonant et un chorus.
 * Accords courts (« stabs ») ou nappes tenues. Avec un balayage, le filtre s'ouvre au fil de la boucle.
 */
function synthe(sortie: Tone.ToneAudioNode) {
  const salle = freeverb(sortie, { roomSize: 0.7, dampening: 4000, wet: 0.22 })
  const chorus = new Tone.Chorus({ frequency: 0.8, delayTime: 3.5, depth: 0.5, wet: 0.4 }).start(Tone.now()).connect(salle.entree)
  const filtre = new Tone.Filter({ type: 'lowpass', frequency: FILTRE_SYNTHE, Q: 4, rolloff: -24 }).connect(chorus)
  const synth = new Tone.PolySynth(Tone.Synth, {
    oscillator: { type: 'fatsawtooth', count: 3, spread: 24 } as Tone.OmniOscillatorOptions,
    envelope: { attack: 0.006, decay: 0.35, sustain: 0.45, release: 0.18 },
  }).connect(filtre)
  synth.maxPolyphony = 24
  return {
    jouer(ev: Evenement, t: number, d: number, v: number) {
      // Fermé : ≈ 350 Hz (son sourd) ; ouvert : ≈ 5 kHz (son brillant).
      filtre.frequency.setValueAtTime(ev.filtre === undefined ? FILTRE_SYNTHE : 350 * 2 ** (ev.filtre * 3.8), t)
      synth.triggerAttackRelease(ev.notes, d * 0.9, t, v)
    },
    noeuds: [synth, filtre, chorus, ...salle.noeuds],
  }
}

/** Son branché sur `sortie` à travers un gain de niveau (compté dans ses nœuds, pour être libéré avec lui). */
function avecGain<T extends { noeuds: Tone.ToneAudioNode[] }>(sortie: Tone.ToneAudioNode, niveau: number, fabrique: (s: Tone.ToneAudioNode) => T): T {
  const gain = new Tone.Gain(niveau).connect(sortie)
  const son = fabrique(gain)
  return { ...son, noeuds: [...son.noeuds, gain] }
}

function piano(): SynthPiste {
  const sortie = new Tone.Gain(0.6)
  // Niveaux relevés pour sonner aussi fort que le piano (mesure du volume perçu).
  // Chaque son n'est construit qu'à sa première note (voir aLaDemande).
  const syn = aLaDemande(() => avecGain(sortie, NIVEAU_SYNTHE, synthe))
  const ep = aLaDemande(() => avecGain(sortie, NIVEAU_RHODES, rhodes))
  const clav = aLaDemande(() => avecGain(sortie, NIVEAU_CLAVINET, clavinet))
  const org = aLaDemande(() => avecGain(sortie, NIVEAU_ORGUE, orgue))
  const fm = aLaDemande(() => {
    const reverb = freeverb(sortie, { roomSize: 0.6, dampening: 3000, wet: 0.18 })
    const synth = new Tone.PolySynth(Tone.FMSynth, {
      harmonicity: 3,
      modulationIndex: 1.6,
      oscillator: { type: 'sine' },
      modulation: { type: 'sine' },
      envelope: { attack: 0.002, decay: 1.4, sustain: 0.12, release: 1.0 },
      modulationEnvelope: { attack: 0.002, decay: 0.5, sustain: 0, release: 0.5 },
    }).connect(reverb.entree)
    synth.maxPolyphony = 24
    return { synth, noeuds: [synth, ...reverb.noeuds] as Tone.ToneAudioNode[] }
  })
  return {
    sortie,
    jouer: (ev, t, d) => {
      const v = ev.velocite * 0.8 * (ev.notes.length === 1 ? ARPEGE : 1)
      if (ev.son === 'rhodes') parNote(ev, t, v, (n, tn, vn) => ep().synth.triggerAttackRelease(n, d, tn, vn))
      else if (ev.son === 'clavinet') clav().synth.triggerAttackRelease(ev.notes, Math.min(d, 0.35), t, v)
      else if (ev.son === 'orgue') org().synth.triggerAttackRelease(ev.notes, d * 0.95, t, v)
      else if (ev.son === 'synthe') syn().jouer(ev, t, d, v)
      else parNote(ev, t, v, (n, tn, vn) => fm().synth.triggerAttackRelease(n, d, tn, vn))
    },
    liberer: () => {
      for (const partie of [syn.deja(), ep.deja(), clav.deja(), org.deja(), fm.deja()]) partie?.noeuds.forEach((n) => n.dispose())
      sortie.dispose()
    },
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

/**
 * Réponse d'une grande salle (réverbération de la voix) : un souffle stéréo qui s'éteint en `duree`
 * secondes, comme celui de Tone.Reverb, mais tiré d'un hasard fixe : la salle est la même à chaque
 * visite, à l'écoute comme dans l'export (Tone.Reverb en tire une nouvelle à chaque fois, et son
 * volume variait d'environ ±1 dB d'une voix à l'autre).
 */
const salles = new Map<number, AudioBuffer>()
function reponseSalle(frequence: number, duree = 7, predelai = 0.03) {
  if (salles.has(frequence)) return salles.get(frequence)!
  // Même enveloppe que Tone.Reverb : silence, puis décroissance exponentielle, et fin linéaire vers 0.
  const constante = Math.log(duree + 1) / Math.log(200)
  // Réponse coupée quand elle passe sous -70 dB (vers 3,2 s pour 7 s) : la suite est inaudible, mais une
  // convolution coûte selon la longueur de sa réponse, et celle-ci pesait à elle seule le tiers du son.
  const audible = Math.min(duree, constante * Math.log(10 ** (70 / 20)))
  const n = Math.round((audible + predelai) * frequence)
  const tampon = new AudioBuffer({ length: n, numberOfChannels: 2, sampleRate: frequence })
  for (let c = 0; c < 2; c++) {
    const d = tampon.getChannelData(c)
    let graine = 12345 + c * 999
    for (let i = 0; i < n; i++) {
      const t = i / frequence - predelai
      if (t < 0) continue
      graine = (graine * 1103515245 + 12345) & 0x7fffffff
      let env = Math.exp(-t / constante)
      if (t > duree * 0.9) env *= Math.max(0, (duree - t) / (duree * 0.1))
      d[i] = ((graine / 0x7fffffff) * 2 - 1) * env
    }
  }
  salles.set(frequence, tampon)
  return tampon
}

/** Pas de quantification de l'effet robot : 5 bits (comme Tone.BitCrusher, bits = 5). */
const PAS_ROBOT = 0.5 ** (5 - 1)

/**
 * Vibrato du chant : une note attaquée commence presque droite, puis le vibrato s'installe s'il en a le temps
 * (comme un chanteur sur une note longue) ; une note brève reste droite. Une note liée repart d'un vibrato
 * léger plutôt que de zéro (le souffle continue).
 */
const VIBRATO_DEBUT = 0.015
const VIBRATO_LIE = 0.04
const VIBRATO_PLEIN = 0.1
/** Temps avant que le vibrato ne commence à s'installer, puis temps pour qu'il soit plein (s). */
const VIBRATO_ATTENTE = 0.18
const VIBRATO_MONTEE = 0.45
function vibrer(profondeur: Tone.Param<'normalRange'>, t: number, d: number, liee: boolean) {
  const depart = liee ? VIBRATO_LIE : VIBRATO_DEBUT
  profondeur.cancelScheduledValues(t)
  profondeur.setValueAtTime(depart, t)
  if (d <= VIBRATO_ATTENTE) return
  // Le vibrato atteint sa pleine profondeur au bout de VIBRATO_MONTEE, ou moins s'il reste peu de note.
  const plein = Math.min(1, (d - VIBRATO_ATTENTE) / VIBRATO_MONTEE)
  profondeur.setValueAtTime(depart, t + VIBRATO_ATTENTE)
  profondeur.linearRampToValueAtTime(depart + (VIBRATO_PLEIN - depart) * plein, t + VIBRATO_ATTENTE + VIBRATO_MONTEE * plein)
}
/** Glissé de la voix entre deux notes liées (s) : un temps de base, plus un peu par demi-ton d'écart. */
const GLISSE_VOIX = 0.035
const GLISSE_VOIX_PAR_DEMITON = 0.01
const GLISSE_VOIX_MAX = 0.11
/** Part de la consonne gardée sur une note liée (0 = voyelle seule, 1 = consonne entière). */
const CONSONNE_LIEE = 0.4

/** Voix synthétique (formants) qui chante sur une syllabe + chaîne d'effets de voix. */
function chant(): SynthPiste {
  const sortie = new Tone.Gain(0.9)
  // Réverbération de salle (12 % ; 60 % en cathédrale), toujours là.
  const reverb = new Tone.CrossFade(0.12).connect(sortie)
  const salle = new Tone.Convolver(new Tone.ToneAudioBuffer(reponseSalle(Tone.getContext().sampleRate))).connect(reverb.b)
  const entreeReverb = new Tone.Gain(1).fan(reverb.a, salle)
  // Effets de voix : chacun n'est construit et branché que lorsqu'on le choisit. Avant, les quatre restaient
  // dans le circuit (à 0 %) et coûtaient du calcul en permanence, même sans effet.
  const hauteur = aLaDemande(() => new Tone.PitchShift({ pitch: 0, wet: 1 }).connect(entreeReverb))
  // Robot : son réduit à 5 bits, comme Tone.BitCrusher, par une table native (WaveShaper).
  const robot = aLaDemande(() => new Tone.WaveShaper((x) => PAS_ROBOT * Math.floor(x / PAS_ROBOT + 0.5), 8192).connect(entreeReverb))
  const echo = aLaDemande(() => new Tone.FeedbackDelay({ delayTime: '8n.', feedback: 0.42, wet: 0.45 }).connect(entreeReverb))
  // Sortie de la voix (et des ad-libs), vers l'effet choisi.
  const formants = new Tone.Gain(1).connect(entreeReverb)
  // Trois filtres en parallèle imitent les formants de la voyelle « a ».
  const entree = new Tone.Gain(1)
  const filtres = VOYELLES.a.map(([f, g], k) => {
    const gain = new Tone.Gain(g * 3).connect(formants)
    const filtre = new Tone.Filter({ frequency: f, Q: [6, 8, 10][k], type: 'bandpass' }).connect(gain)
    entree.connect(filtre)
    return [filtre, gain] as const
  })
  const vibrato = new Tone.Vibrato({ frequency: 5.2, depth: VIBRATO_DEBUT }).connect(entree)
  const voix = new Tone.MonoSynth({
    oscillator: { type: 'sawtooth' },
    portamento: 0.04,
    filter: { type: 'lowpass', frequency: 4000, Q: 0.5 },
    envelope: { attack: 0.06, decay: 0.2, sustain: 0.85, release: 0.25 },
    filterEnvelope: { attack: 0.06, decay: 0.2, sustain: 1, release: 0.25, baseFrequency: 3500, octaves: 0 },
    volume: -4,
  }).connect(vibrato)

  // Harmonica (blues) : anche libre imitée par une onde à impulsions étroite, filtrée comme par les mains en
  // coupe ; trémolo (la main qui s'ouvre et se ferme) et un souffle léger. Les effets de voix s'y appliquent aussi.
  // Construit à la première note d'harmonica (seulement dans le blues).
  const harpe = aLaDemande(() => {
    const coupe = new Tone.Filter({ type: 'bandpass', frequency: 1300, Q: 0.7 }).connect(formants)
    const mains = new Tone.Tremolo({ frequency: 5.5, depth: 0.28, spread: 0 }).start(Tone.now()).connect(coupe)
    const harmonica = new Tone.MonoSynth({
      oscillator: { type: 'pulse', width: 0.22 } as Tone.OmniOscillatorOptions,
      portamento: 0,
      filter: { type: 'lowpass', frequency: 2600, Q: 1.5 },
      envelope: { attack: 0.03, decay: 0.15, sustain: 0.8, release: 0.12 },
      filterEnvelope: { attack: 0.04, decay: 0.3, sustain: 0.7, release: 0.12, baseFrequency: 700, octaves: 2.2 },
      volume: NIVEAU_HARMONICA,
    }).connect(mains)
    const souffle = new Tone.NoiseSynth({ noise: { type: 'pink' }, envelope: { attack: 0.03, decay: 0.2, sustain: 0.4, release: 0.1 }, volume: NIVEAU_HARMONICA - 22 }).connect(coupe)
    return { harmonica, souffle, souffler: jeuLie(harmonica), noeuds: [harmonica, souffle, mains, coupe] as Tone.ToneAudioNode[] }
  })
  const chanter = jeuLie(voix)
  // Dernière note chantée (pour mesurer l'écart du glissé).
  let noteChantee: string | null = null

  return {
    sortie,
    entree: formants,
    jouer: (ev, t, d) => {
      if (ev.notes[0] === 'adlib') return // les ad-libs sont de vrais enregistrements
      if (ev.son === 'harmonica') {
        const { harmonica, souffle, souffler } = harpe()
        // Note tirée : elle part un demi-ton plus bas et remonte (comme en aspirant plus fort).
        harmonica.detune.cancelScheduledValues(t)
        harmonica.detune.setValueAtTime(ev.tire ? -100 * ev.tire : 0, t)
        if (ev.tire) harmonica.detune.linearRampToValueAtTime(0, t + TIRE * 1.6)
        // Notes liées : le souffle continue, seule l'anche change de note.
        if (souffler(ev, t, d, () => {})) souffle.envelope.cancel(t)
        else souffle.triggerAttack(t, ev.velocite)
        souffle.triggerRelease(ev.lie ? t + d + LIAISON * 2.5 : t + d * 0.92)
        return
      }
      // Syllabe de la note : départ sur la consonne, puis glissement vers la voyelle. Une note liée à la
      // précédente garde le souffle (le son ne s'interrompt pas) : sur une voyelle seule (« ah »), la voix
      // glisse d'une note à l'autre ; sur une syllabe (« la »), la consonne est rejouée à chaque note.
      const s = SYLLABES_VOIX[(ev.son as Syllabe) ?? 'ah'] ?? SYLLABES_VOIX.ah
      // Glissé expressif : plus l'écart entre deux notes liées est grand, plus la voix prend son temps pour l'atteindre.
      const ecart = noteChantee ? Math.abs(midi(ev.notes[0]) - midi(noteChantee)) : 0
      // (une note attaquée, elle, ne glisse presque pas : seulement si la précédente résonne encore).
      voix.portamento = ev.enchaine ? Math.min(GLISSE_VOIX_MAX, GLISSE_VOIX + ecart * GLISSE_VOIX_PAR_DEMITON) : GLISSE_VOIX
      noteChantee = ev.notes[0]
      const liee = chanter(ev, t, d, () => {
        voix.envelope.attack = s.attaque
        // Nuance : une note chantée doucement est aussi plus sombre.
        voix.filterEnvelope.baseFrequency = timbre(ev.velocite, 1800, 4200)
      })
      vibrer(vibrato.depth, t, d, liee)
      if (liee && !s.consonne) return
      filtres.forEach(([filtre, gain], k) => {
        const [f, g] = VOYELLES[s.voyelle][k]
        filtre.frequency.cancelScheduledValues(t)
        if (s.consonne) {
          // Dans une phrase liée, la consonne n'est qu'effleurée (la voix ne se referme pas entre deux notes).
          const c = s.consonne[k][0]
          filtre.frequency.setValueAtTime(liee ? f + (c - f) * CONSONNE_LIEE : c, t)
          filtre.frequency.linearRampToValueAtTime(f, t + (s.glisse ?? 0.05) * (liee ? 0.6 : 1))
        } else filtre.frequency.setValueAtTime(f, t)
        gain.gain.setValueAtTime(g * 3, t)
      })
    },
    pret: Promise.resolve(),
    effet(e) {
      formants.disconnect()
      if (e === 'grave' || e === 'aigu') {
        const h = hauteur()
        h.pitch = e === 'grave' ? -5 : 7
        formants.connect(h)
      } else if (e === 'robot') formants.connect(robot())
      else if (e === 'echo') formants.connect(echo())
      else formants.connect(entreeReverb)
      reverb.fade.rampTo(e === 'cathedrale' ? 0.6 : 0.12, 0.05)
    },
    liberer: () => [voix, vibrato, entree, ...filtres.flat(), formants, ...(harpe.deja()?.noeuds ?? []), hauteur.deja(), robot.deja(), echo.deja(), entreeReverb, salle, reverb, sortie].forEach((n) => n?.dispose()),
  }
}

// ——— Sons enregistrés ———————————————————————————————————————————————————————————————

/** Jeu d'un instrument à partir de vrais sons (branché sur la même sortie que le synthé). */
interface Jeu {
  jouer(ev: Evenement, t: number, duree: number): void
  liberer(): void
}

function versTone(b: AudioBuffer) {
  return new Tone.ToneAudioBuffer(b)
}

/** Batterie acoustique : chaque frappe lance une prise, en alternant entre les prises disponibles. */
function batterieEnregistree(b: Banque, sortie: Tone.ToneAudioNode): Jeu {
  // Équilibre des fûts (les sons sont normalisés à la même crête).
  const niveaux = { kick: 1.5, snare: 0.9, hihat: 0.38, ouvert: 0.38 }
  // Couleur du kit selon l'ambiance : naturel ; « poussière » (boom bap : saturation douce, aigus
  // rabotés, comme un vieil échantillonneur) ; « feutré » (lo-fi : aigus très atténués).
  // Chaque kit a ses propres sons (src/data/echantillons.json) ; un léger traitement les patine encore.
  const naturel = new Tone.Gain(1).connect(sortie)
  const filtrePoussiere = new Tone.Filter(10000, 'lowpass').connect(sortie)
  const saturation = new Tone.Distortion({ distortion: 0.15, wet: 0.35 }).connect(filtrePoussiere)
  // Les sons boom bap sont plus denses (déjà compressés) : on les baisse de 6 dB.
  const poussiere = new Tone.Gain(0.5).connect(saturation)
  const filtreFeutre = new Tone.Filter({ frequency: 5500, type: 'lowpass', rolloff: -24 }).connect(sortie)
  const feutre = new Tone.Gain(1.1).connect(filtreFeutre)
  // Trap : sons secs et nets, sans traitement.
  const trap = new Tone.Gain(NIVEAU_TRAP).connect(sortie)
  // House : la TR-909, telle quelle.
  const house = new Tone.Gain(NIVEAU_HOUSE).connect(sortie)
  const sorties: Record<string, Tone.Gain> = { naturel, poussiere, feutre, trap, house }
  const prises = Object.fromEntries(
    Object.entries(b.batterie).map(([nom, k]) => [nom, { kick: k.kick.map(versTone), snare: k.snare.map(versTone), hihat: k.hihat.map(versTone), ouvert: (k.ouvert ?? k.hihat).map(versTone) }]),
  )
  // Charleston ouvert qui sonne encore : le charleston fermé suivant le coupe (comme sur une vraie batterie).
  let ouvertEnCours: { source: Tone.ToneBufferSource; fin: number } | null = null
  const scratchs = b.scratch.map(versTone)
  const gainScratch = new Tone.Gain(NIVEAU_SCRATCH).connect(sortie)
  const tours = { kick: 0, snare: 0, hihat: 0, ouvert: 0 }
  return {
    jouer(ev, t, d) {
      // Scratch : la prise change à chaque scratch de la boucle (deux par boucle), toujours la même au même endroit.
      if (ev.notes[0] === 'scratch') {
        if (!scratchs.length) return
        const prise = scratchs[Math.floor(ev.pas / 32) % scratchs.length]
        new Tone.ToneBufferSource({ url: prise, context: gainScratch.context }).connect(gainScratch).start(t, 0, undefined, ev.velocite)
        return
      }
      const voix = (ev.notes[0] in tours ? ev.notes[0] : 'hihat') as keyof typeof tours
      const v = voix === 'hihat' && ev.ouvert ? 'ouvert' : voix
      const nomKit = ev.son && prises[ev.son] ? ev.son : 'naturel'
      const kit = prises[nomKit][v]
      const sortieKit = sorties[ev.son ?? 'naturel'] ?? naturel
      roulement(ev, t, d, (tk, vk) => {
        const prise = kit[tours[v]++ % kit.length]
        // Source créée dans le contexte de l'instrument (pendant un rendu hors ligne, le contexte
        // global est déjà revenu au temps réel). Tone.js la libère lui-même une fois le son terminé.
        const source = new Tone.ToneBufferSource({ url: prise, context: sortieKit.context, fadeOut: 0.02 }).connect(sortieKit)
        if (voix === 'hihat' && ouvertEnCours && ouvertEnCours.fin > tk) ouvertEnCours.source.stop(tk)
        // Frappe légère : plus douce, mais pas inaudible.
        source.start(tk, 0, undefined, niveaux[v] * vk ** 1.3)
        if (v === 'ouvert') ouvertEnCours = { source, fin: tk + prise.duration }
      })
    },
    liberer: () => [naturel, poussiere, saturation, filtrePoussiere, feutre, filtreFeutre, trap, house, gainScratch].forEach((n) => n.dispose()),
  }
}

/** Gain d'une note seule (arpège) par rapport à une note d'accord : ≈ +4 dB. */
const ARPEGE = 1.6
/** Niveaux du Rhodes et du clavinet (synthétisés) par rapport au piano. */
const NIVEAU_RHODES = 1.6
const NIVEAU_CLAVINET = 0.32
/** Orgue (synthétisé) par rapport au piano. */
const NIVEAU_ORGUE = 0.38
/** Trompette : section de cuivres (notes coupées et tenues), et son synthé de secours. */
const NIVEAU_TROMPETTE = 1
const NIVEAU_CUIVRES_SYNTH = 0.5
/** Au-delà de cette durée (s), la trompette joue une note tenue avec vibrato plutôt qu'une note coupée. */
const TENUE_TROMPETTE = 0.4
/** Guitare funk : cordes étouffées et notes claires de la Stratocaster. */
const NIVEAU_ETOUFFE = 1.3
const NIVEAU_FUNK = 0.6
/** Scratchs : bien en avant, comme un DJ qui répond à la batterie. */
const NIVEAU_SCRATCH = 1.4
/** Contrebasse (son « ronde ») : au niveau de la basse électrique. */
const NIVEAU_CONTREBASSE = 3.2
/** Kit trap (sons très denses : −6 dB) et basse 808 (rap). */
const NIVEAU_TRAP = 0.5
const NIVEAU_808 = 0.92
/** Durée d'une note tirée (bend) : le temps de monter jusqu'à la note (secondes). */
/**
 * Joue les notes d'un accord une à une, avec le décalage et la force de chaque note donnés par
 * l'humanisation (cordes grattées, accord roulé) ; sinon `ecart` secondes entre deux notes.
 */
function parNote(ev: Evenement, t: number, v: number, jouer: (note: string, t: number, v: number) => void, ecart = 0) {
  ev.notes.forEach((n, i) => jouer(n, t + (ev.decalages?.[i] ?? i * ecart), v * (ev.poids?.[i] ?? 1)))
}

/** Chevauchement d'une note liée sur la suivante (s) : la ligne s'enchaîne sans trou. */
const LIAISON = 0.04

/**
 * Jeu lié d'un synthé à une voix (chant, harmonica) : une note qui prolonge la précédente (évènement
 * `enchaine`) ne relance pas l'enveloppe, la hauteur glisse simplement vers elle (portamento), comme une
 * voix qui enchaîne deux notes sur le même souffle. `attaque` prépare une note attaquée (consonne…).
 * Renvoie vrai si la note a été liée.
 */
function jeuLie(synth: Tone.MonoSynth) {
  let fin = -1
  return (ev: Evenement, t: number, d: number, attaque: () => void) => {
    const legato = !!ev.enchaine && fin >= t - 0.02
    if (legato) {
      // La fin prévue de la note précédente est annulée : l'enveloppe reste tenue.
      synth.envelope.cancel(t)
      synth.filterEnvelope.cancel(t)
      // Ce relâché avait aussi programmé l'arrêt de l'oscillateur : on le relance (sans remise à zéro de
      // phase), sinon la voix se tait au milieu de la phrase liée.
      synth.oscillator.start(t)
      synth.setNote(ev.notes[0], t)
    } else {
      attaque()
      synth.triggerAttack(ev.notes[0], t, ev.velocite)
    }
    // Une note liée déborde un peu sur la suivante (qui annulera ce relâché) ; sinon, petite respiration.
    fin = ev.lie ? t + d + LIAISON * 2.5 : t + d * 0.95
    synth.triggerRelease(fin)
    return legato
  }
}

/** Fréquence de coupure selon la force de la note : douce = sombre, forte = brillante (entre bas et haut). */
const timbre = (velocite: number, bas: number, haut: number) => bas * (haut / bas) ** Math.min(1, Math.max(0, velocite))

const TIRE = 0.18
/** Glissé au bottleneck (slide, blues roots) : la note monte plus lentement qu'un bend (secondes). */
const GLISSANDO = 0.28
/** Harmonica (volume en dB, au niveau de la voix chantée). */
const NIVEAU_HARMONICA = 2
/** House : kit TR-909, basse synthé (enregistrée ; volume en dB de celle de secours), synthé de Teddy. */
const NIVEAU_HOUSE = 0.5
const NIVEAU_BASSE_SYNTHE = 1
const NIVEAU_BASSE_SYNTHE_SECOURS = -6
const NIVEAU_SYNTHE = 0.42
/** Fréquence du filtre du synthé sans balayage (Hz). */
const FILTRE_SYNTHE = 2400
/** Ad-libs : un peu en retrait de la voix principale. */
const NIVEAU_ADLIBS = 0.8
/**
 * Notes tenues enregistrées (voix « ou », orgue, synthé de la house), préparées au même niveau efficace (−18 à
 * −20 dBFS) ; le gain de chaque boucle (niveaux.json) les ramène ensuite à la même sonie que les autres.
 */
const NIVEAU_CHANT_ENREGISTRE = 2.5
const NIVEAU_ORGUE_ENREGISTRE = 0.95
const NIVEAU_SYNTHE_ENREGISTRE = 0.6

/** Échantillonneur : chaque note jouée part de la prise la plus proche, transposée si besoin. */
function echantillonneur(prises: Record<string, AudioBuffer>, release: number) {
  const urls = Object.fromEntries(Object.entries(prises).map(([n, b]) => [n, versTone(b)]))
  return new Tone.Sampler({ urls, release, attack: 0 })
}

function basseEnregistree(b: Banque, sortie: Tone.ToneAudioNode): Jeu {
  // Compresseur : l'attaque du médiator est très forte, on la tasse comme en studio.
  const compresseur = new Tone.Compressor({ threshold: -22, ratio: 6, attack: 0.002, release: 0.12 }).connect(sortie)
  const gain = new Tone.Gain(3.2).connect(compresseur)
  // Nuance : une note jouée doucement est aussi plus ronde (moins d'aigus), comme sur une vraie basse.
  const nuance = new Tone.Filter({ frequency: 8000, type: 'lowpass', rolloff: -12 }).connect(gain)
  const s = echantillonneur(b.basse, 0.12).connect(nuance)
  // Son « rond » (boom bap, lo-fi) : une vraie contrebasse, à peine adoucie.
  const filtreRond = new Tone.Filter({ frequency: 2200, type: 'lowpass', rolloff: -12 }).connect(compresseur)
  const gainRond = new Tone.Gain(NIVEAU_CONTREBASSE).connect(filtreRond)
  const rond = echantillonneur(b.contrebasse, 0.15).connect(gainRond)
  const b808 = basse808(b.basse808, sortie)
  // Basse synthé (house) : prises courtes et nettes, sans compresseur (le son est déjà tassé).
  const gainSynthe = new Tone.Gain(NIVEAU_BASSE_SYNTHE).connect(sortie)
  const synthe = echantillonneur(b.basseSynthe, 0.06).connect(gainSynthe)
  return {
    jouer: (ev, t, d) => {
      if (ev.son === '808') return b808.jouer(ev, t, d)
      // Notes liées : elles tiennent jusqu'à la suivante et la chevauchent à peine (legato) ; les autres
      // sont légèrement détachées.
      if (ev.son === 'synthe') return synthe.triggerAttackRelease(ev.notes[0], ev.lie ? d + LIAISON / 2 : d * 0.85, t, ev.velocite)
      const duree = ev.lie ? d + LIAISON : d * 0.92
      if (ev.son === 'ronde') {
        filtreRond.frequency.setValueAtTime(timbre(ev.velocite, 1200, 2600), t)
        return rond.triggerAttackRelease(ev.notes[0], duree, t, ev.velocite)
      }
      nuance.frequency.setValueAtTime(timbre(ev.velocite, 1500, 9000), t)
      s.triggerAttackRelease(ev.notes[0], duree, t, ev.velocite)
    },
    liberer: () => {
      b808.liberer()
      ;[s, nuance, gain, rond, gainRond, filtreRond, compresseur, synthe, gainSynthe].forEach((n) => n.dispose())
    },
  }
}

/**
 * Basse 808 : une seule prise, transposée en changeant sa vitesse de lecture (comme sur un
 * échantillonneur de trap). Monophonique : une nouvelle note coupe la précédente. Un glissé (^, _)
 * ne rejoue pas la note : la vitesse de la note qui sonne glisse vers la nouvelle hauteur.
 * Une légère saturation ajoute des harmoniques, pour qu'on l'entende aussi sur un téléphone.
 */
function basse808(prises: Record<string, AudioBuffer>, sortie: Tone.ToneAudioNode): Jeu {
  const [racine, tampon] = Object.entries(prises)[0]
  const prise = versTone(tampon)
  const saturation = new Tone.Distortion({ distortion: 0.25, wet: 0.3 }).connect(sortie)
  const gain = new Tone.Gain(NIVEAU_808).connect(saturation)
  const taux = (note: string) => 2 ** ((midi(note) - midi(racine)) / 12)
  let courante: { source: Tone.ToneBufferSource; fin: number } | null = null
  return {
    jouer(ev, t, d) {
      const r = taux(ev.notes[0])
      const fin = t + d * 0.95
      if (ev.glisse && courante && courante.fin > t - 0.02) {
        const vitesse = courante.source.playbackRate
        vitesse.setValueAtTime(vitesse.getValueAtTime(t), t)
        vitesse.exponentialRampToValueAtTime(r, t + GLISSE_808)
        courante.source.stop(fin)
        courante.fin = fin
        return
      }
      // Une 808 ne joue qu'une note à la fois : la précédente s'éteint (vite, sans clic).
      if (courante && courante.fin > t) courante.source.stop(t)
      const source = new Tone.ToneBufferSource({ url: prise, context: gain.context, fadeOut: 0.06, curve: 'linear' }).connect(gain)
      source.playbackRate.setValueAtTime(r, t)
      source.start(t, 0, undefined, ev.velocite)
      source.stop(fin)
      courante = { source, fin }
    },
    liberer: () => [gain, saturation].forEach((n) => n.dispose()),
  }
}

/**
 * Chant enregistré : les ad-libs sont de vraies voix, et la mélodie chantée sur « ou » une vraie chanteuse (notes
 * tenues qui bouclent). Les autres syllabes (« ah », « la », « da ») restent à la voix de synthèse : aucun pack ne
 * les chante encore note par note. Tout passe par les effets de voix (écho, robot…) de la voix de synthèse.
 */
function chantEnregistre(b: Banque, sortie: Tone.ToneAudioNode, secours: SynthPiste): Jeu {
  const gain = new Tone.Gain(NIVEAU_ADLIBS).connect(secours.entree ?? sortie)
  const prises = Object.fromEntries(Object.entries(b.adlibs).map(([nom, t]) => [nom, versTone(t)]))
  const voix = aLaDemande(() => {
    const niveau = new Tone.Gain(NIVEAU_CHANT_ENREGISTRE).connect(secours.entree ?? sortie)
    return { jeu: jeuTenu(b.chantOu!, niveau, 0.12), niveau }
  })
  // Note en cours : une note liée (même souffle) la relaie en fondu, sans rejouer d'attaque.
  let derniere: NoteTenue | null = null
  return {
    jouer(ev, t, d) {
      if (ev.notes[0] === 'adlib') {
        const prise = prises[ev.son ?? '']
        if (prise) new Tone.ToneBufferSource({ url: prise, context: gain.context }).connect(gain).start(t, 0, undefined, ev.velocite)
        return
      }
      if (ev.son !== 'ou' || !b.chantOu) return secours.jouer(ev, t, d)
      const liee = !!ev.enchaine && !!derniere && derniere.fin >= t - 0.02
      if (liee) couper(derniere, t + 0.02)
      // Une note liée déborde un peu sur la suivante (qui la relaiera) ; sinon, petite respiration.
      derniere = voix().jeu.jouer(ev.notes[0], t, ev.lie ? d + LIAISON * 2.5 : d * 0.95, ev.velocite, { liee })
    },
    liberer: () => {
      gain.dispose()
      voix.deja()?.niveau.dispose()
    },
  }
}

/** Chaîne d'effets d'un son de guitare : son entrée (pour les notes tirées) et l'échantillonneur qui y joue. */
interface Chaine {
  entree: Tone.Gain
  cordes: Tone.Sampler
  noeuds: Tone.ToneAudioNode[]
}

/**
 * Petite réverbération à convolution, prête tout de suite : sa réponse est un bruit qui s'éteint, toujours
 * le même (hasard à graine fixe). Native, elle ne coûte rien pendant les silences, contrairement à Freeverb.
 */
function reverbe(sortie: Tone.ToneAudioNode, duree: number, mouille: number) {
  const entree = new Tone.Gain(1).connect(sortie)
  const n = Math.round(duree * entree.context.sampleRate)
  let graine = 12345
  const hasard = () => ((graine = (graine * 1103515245 + 12345) % 2147483648) / 1073741824) - 1
  const canaux = [0, 1].map(() => Float32Array.from({ length: n }, (_, i) => hasard() * Math.exp((-6.9 * i) / n)))
  const convolution = new Tone.Convolver(Tone.ToneAudioBuffer.fromArray(canaux))
  const gain = new Tone.Gain(mouille).connect(sortie)
  entree.connect(convolution)
  convolution.connect(gain)
  return { entree, noeuds: [entree, convolution, gain] as Tone.ToneAudioNode[] }
}

function guitareEnregistree(b: Banque, sortie: Tone.ToneAudioNode): Jeu {
  // Chaque son n'est construit que la première fois qu'une boucle le joue : une chaîne d'effets
  // inutilisée coûte quand même du calcul en continu (voir aLaDemande).
  // Chorus partagé par le son clair et le son funk.
  const chorus = aLaDemande(() => new Tone.Chorus({ frequency: 1.1, delayTime: 3, depth: 0.35, wet: 0.25 }).connect(sortie).start(Tone.now()))
  const chaines = new Map<string, Chaine>()
  const contexte = Tone.getContext()
  const fabriques: Record<string, () => Chaine> = {
    // Son clair : léger chorus.
    clair: () => {
      const entree = new Tone.Gain(0.75).connect(chorus())
      return { entree, cordes: echantillonneur(b.guitare, 0.25).connect(entree), noeuds: [] }
    },
    // Son « crunch » : les mêmes cordes passées dans une saturation.
    crunch: () => {
      const filtre = new Tone.Filter(3200, 'lowpass').connect(sortie)
      const saturation = new Tone.Distortion({ distortion: 0.55, wet: 1 }).connect(filtre)
      const entree = new Tone.Gain(0.55).connect(saturation)
      return { entree, cordes: echantillonneur(b.guitare, 0.18).connect(entree), noeuds: [filtre, saturation] }
    },
    // Son « muet » (funk) : vraies cordes étouffées d'une Stratocaster, le « tchick » des guitares funk.
    muet: () => {
      const passeHaut = new Tone.Filter(200, 'highpass').connect(sortie)
      const entree = new Tone.Gain(NIVEAU_ETOUFFE).connect(passeHaut)
      return { entree, cordes: echantillonneur(b.guitareEtouffee, 0.05).connect(entree), noeuds: [passeHaut] }
    },
    // Son « funk » : la même Stratocaster, claire, notes courtes et nerveuses.
    funk: () => {
      const entree = new Tone.Gain(NIVEAU_FUNK).connect(chorus())
      return { entree, cordes: echantillonneur(b.guitareFunk, 0.12).connect(entree), noeuds: [] }
    },
    // Son « saturé » (blues-rock) : les mêmes cordes poussées dans une forte distorsion. Les graves sont
    // nettoyés avant (accords nets), puis un « baffle » d'ampli : coupe-haut et léger creux dans les médiums.
    sature: () => {
      const baffle = new Tone.Filter({ frequency: 3600, type: 'lowpass', rolloff: -24 }).connect(sortie)
      const creux = new Tone.Filter({ frequency: 750, type: 'peaking', Q: 0.8, gain: -3 }).connect(baffle)
      const distorsion = new Tone.Distortion({ distortion: 0.9, wet: 1, oversample: '2x' }).connect(creux)
      const nettoyage = new Tone.Filter(110, 'highpass').connect(distorsion)
      const entree = new Tone.Gain(1.5).connect(nettoyage)
      return { entree, cordes: echantillonneur(b.guitare, 0.2).connect(entree), noeuds: [baffle, creux, distorsion, nettoyage] }
    },
    // Son « acoustique » (blues roots) : les mêmes cordes sans chorus, débarrassées du grave électrique, avec le
    // « mordant » des cordes métal (aigus relevés) et la petite pièce où l'on joue. Elles résonnent plus longtemps.
    acoustique: () => {
      const piece = reverbe(sortie, 0.8, 0.14)
      const mordant = new Tone.Filter({ frequency: 3000, type: 'peaking', Q: 0.7, gain: 5 }).connect(piece.entree)
      const caisse = new Tone.Filter(160, 'highpass').connect(mordant)
      const entree = new Tone.Gain(0.85).connect(caisse)
      return { entree, cordes: echantillonneur(b.guitare, 0.6).connect(entree), noeuds: [...piece.noeuds, mordant, caisse] }
    },
    // Son « trémolo » (nu-blues) : guitare claire dans le trémolo d'un ampli vintage (le volume ondule
    // 5,5 fois par seconde), puis une réverbération à ressort.
    tremolo: () => {
      const ressort = reverbe(sortie, 1.6, 0.16)
      const vibreur = new Tone.Tremolo({ frequency: 5.5, depth: 0.7, spread: 0 }).connect(ressort.entree).start(Tone.now())
      const entree = new Tone.Gain(0.8).connect(vibreur)
      return { entree, cordes: echantillonneur(b.guitare, 0.5).connect(entree), noeuds: [...ressort.noeuds, vibreur] }
    },
    // Son « brillant » (modern blues) : guitare claire moderne, compressée et à peine poussée (au bord de la
    // saturation), aigus « Stratocaster » relevés, un écho discret puis un peu de salle.
    brillant: () => {
      const salle = reverbe(sortie, 1.2, 0.12)
      const echo = new Tone.FeedbackDelay({ delayTime: 0.32, feedback: 0.18, wet: 0.16 }).connect(salle.entree)
      const brillance = new Tone.Filter({ frequency: 4500, type: 'highshelf', gain: 5 }).connect(echo)
      const eclat = new Tone.Filter({ frequency: 2500, type: 'peaking', Q: 0.8, gain: 5 }).connect(brillance)
      const pousse = new Tone.Distortion({ distortion: 0.15, wet: 0.35 }).connect(eclat)
      const compresseur = new Tone.Compressor({ threshold: -20, ratio: 4, attack: 0.005, release: 0.15 }).connect(pousse)
      const grave = new Tone.Filter(90, 'highpass').connect(compresseur)
      const entree = new Tone.Gain(0.9).connect(grave)
      return { entree, cordes: echantillonneur(b.guitare, 0.45).connect(entree), noeuds: [...salle.noeuds, echo, brillance, eclat, pousse, compresseur, grave] }
    },
  }
  /** Chaîne d'un son à la demande, créée dans le contexte audio de l'instrument (même pendant un export). */
  const chaine = (son: string | undefined): Chaine => {
    if (!son || !fabriques[son]) son = 'clair'
    let c = chaines.get(son)
    if (!c) {
      const avant = Tone.getContext()
      if (avant !== contexte) Tone.setContext(contexte)
      try {
        c = fabriques[son]()
      } finally {
        if (avant !== contexte) Tone.setContext(avant)
      }
      chaines.set(son, c)
    }
    return c
  }
  // Son « cuivres » (soul) : vraie trompette, avec un peu de salle.
  const cuivres = aLaDemande(() => {
    const salle = freeverb(sortie, { roomSize: 0.55, dampening: 3500, wet: 0.16 })
    const gain = new Tone.Gain(NIVEAU_TROMPETTE).connect(salle.entree)
    const coupee = echantillonneur(b.trompette, 0.08).connect(gain)
    const tenue = echantillonneur(b.trompetteTenue, 0.2).connect(gain)
    return { coupee, tenue, noeuds: [coupee, tenue, gain, ...salle.noeuds] as Tone.ToneAudioNode[] }
  })
  const cordes = Object.entries(b.guitare).map(([n, tampon]) => ({ hauteur: midi(n), prise: versTone(tampon) }))
  return {
    jouer(ev, t, d) {
      if (ev.tire && ev.son !== 'cuivres') {
        // Note tirée (blues) : la prise la plus proche, lue plus lentement puis à sa vraie vitesse (bend).
        const h = midi(ev.notes[0])
        const c = cordes.reduce((a, x) => (Math.abs(x.hauteur - h) < Math.abs(a.hauteur - h) ? x : a))
        const vers = chaine(ev.son).entree
        const source = new Tone.ToneBufferSource({ url: c.prise, context: vers.context, fadeOut: 0.08, curve: 'linear' }).connect(vers)
        source.playbackRate.setValueAtTime(2 ** ((h - ev.tire - c.hauteur) / 12), t)
        source.playbackRate.linearRampToValueAtTime(2 ** ((h - c.hauteur) / 12), t + (ev.glissando ? GLISSANDO : TIRE))
        source.start(t, 0, undefined, ev.velocite * ARPEGE)
        source.stop(t + d * 0.95)
        return
      }
      if (ev.son === 'cuivres') {
        // Section de cuivres : les notes d'un accord partent ensemble.
        const v = ev.velocite * (ev.notes.length === 1 ? ARPEGE : 1)
        const { tenue, coupee } = cuivres()
        ;(d > TENUE_TROMPETTE ? tenue : coupee).triggerAttackRelease(ev.notes, d * 0.92, t, v)
        return
      }
      const s = chaine(ev.son).cordes
      const duree = ev.son === 'muet' ? dureeEtouffee(d) : d * 0.95
      // Une note seule (arpège) est renforcée pour sonner aussi fort qu'un accord.
      const v = ev.velocite * (ev.notes.length === 1 ? ARPEGE : 1)
      // Accord « gratté » : les cordes partent avec quelques millisecondes d'écart.
      parNote(ev, t, v, (n, tn, vn) => s.triggerAttackRelease(n, duree, tn, vn), 0.012)
    },
    liberer: () => {
      for (const c of chaines.values()) [c.cordes, c.entree, ...c.noeuds].forEach((n) => n.dispose())
      cuivres.deja()?.noeuds.forEach((n) => n.dispose())
      chorus.deja()?.dispose()
    },
  }
}

function pianoEnregistre(b: Banque, sortie: Tone.ToneAudioNode, secours: SynthPiste): Jeu {
  const reverb = freeverb(sortie, { roomSize: 0.6, dampening: 3000, wet: 0.14 })
  const gain = new Tone.Gain(0.9).connect(reverb.entree)
  const s = echantillonneur(b.piano, 0.5).connect(gain)
  // Orgue (soul) : Roland Jupiter-4, notes tenues qui bouclent ; dans la même salle que le piano.
  const orgue = aLaDemande(() => {
    const niveau = new Tone.Gain(NIVEAU_ORGUE_ENREGISTRE).connect(reverb.entree)
    return { jeu: jeuTenu(b.orgue!, niveau, 0.08), noeuds: [niveau] }
  })
  // Synthé (house) : Roland JX-3P, dans le même filtre que le synthé de secours (fermé ou ouvert par le balayage),
  // puis une salle.
  const synthe = aLaDemande(() => {
    const salle = freeverb(sortie, { roomSize: 0.7, dampening: 4000, wet: 0.22 })
    const filtre = new Tone.Filter({ type: 'lowpass', frequency: FILTRE_SYNTHE, Q: 2, rolloff: -24 }).connect(salle.entree)
    const niveau = new Tone.Gain(NIVEAU_SYNTHE_ENREGISTRE).connect(filtre)
    return { jeu: jeuTenu(b.synthe!, niveau, 0.18), filtre, noeuds: [niveau, filtre, ...salle.noeuds] as Tone.ToneAudioNode[] }
  })
  return {
    jouer: (ev, t, d) => {
      const v = ev.velocite * 0.85 * (ev.notes.length === 1 ? ARPEGE : 1)
      // Les notes d'un accord d'orgue ou de synthé partent ensemble (on ne « roule » pas un accord de clavier tenu).
      if (ev.son === 'orgue' && b.orgue) ev.notes.forEach((n) => orgue().jeu.jouer(n, t, d * 0.95, v))
      else if (ev.son === 'synthe' && b.synthe) {
        const { jeu, filtre } = synthe()
        // Fermé : ≈ 350 Hz (son sourd) ; ouvert : ≈ 5 kHz (son brillant), comme le synthé de secours.
        filtre.frequency.setValueAtTime(ev.filtre === undefined ? FILTRE_SYNTHE : 350 * 2 ** (ev.filtre * 3.8), t)
        ev.notes.forEach((n) => jeu.jouer(n, t, d * 0.9, v))
      }
      // Pas d'échantillons de Rhodes ni de clavinet (ni d'orgue ou de synthé avant leur chargement) : le synthé les joue.
      else if (ev.son === 'rhodes' || ev.son === 'clavinet' || ev.son === 'orgue' || ev.son === 'synthe') secours.jouer(ev, t, d)
      else parNote(ev, t, v, (n, tn, vn) => s.triggerAttackRelease(n, d, tn, vn))
    },
    liberer: () => {
      ;[s, gain, ...reverb.noeuds, ...(orgue.deja()?.noeuds ?? []), ...(synthe.deja()?.noeuds ?? [])].forEach((n) => n.dispose())
    },
  }
}

type Fabrique = (b: Banque, sortie: Tone.ToneAudioNode, secours: SynthPiste) => Jeu
const ENREGISTRES: Partial<Record<Instrument, Fabrique>> = {
  batterie: batterieEnregistree,
  basse: basseEnregistree,
  guitare: guitareEnregistree,
  piano: pianoEnregistre,
  chant: chantEnregistre,
}

/**
 * Instrument « hybride » : le synthé joue tout de suite, puis les vrais sons prennent le relais
 * dès que la banque est chargée. Les nœuds sont créés dans le contexte audio d'origine (même si
 * la banque arrive pendant un export hors ligne, qui change temporairement de contexte).
 */
function avecEchantillons(synth: SynthPiste, fabrique: Fabrique): SynthPiste {
  const contexte = Tone.getContext()
  let reel: Jeu | null = null
  let libere = false
  const brancher = (b: Banque | null) => {
    if (!b || reel || libere) return
    const avant = Tone.getContext()
    if (avant !== contexte) Tone.setContext(contexte)
    try {
      reel = fabrique(b, synth.sortie, synth)
    } finally {
      if (avant !== contexte) Tone.setContext(avant)
    }
  }
  brancher(banqueChargee())
  // Prêt quand la banque principale ET ses compléments (voix, orgue, synthé) sont chargés : un export n'utilise
  // ainsi jamais le synthé de secours. À l'écoute, les compléments remplacent le synthé dès leur arrivée.
  const charge = (reel ? Promise.resolve() : chargerBanque().then(brancher)).then(() => chargerComplements())
  return {
    ...synth,
    pret: Promise.all([synth.pret, charge]),
    jouer(ev, t, d) {
      if (reel && sonsEnregistres) reel.jouer(ev, t, d)
      else synth.jouer(ev, t, d)
    },
    liberer() {
      libere = true
      reel?.liberer()
      synth.liberer()
    },
  }
}

export function creerSynth(instrument: Instrument): SynthPiste {
  const fabrique = ENREGISTRES[instrument]
  const base = { batterie, basse, guitare, piano, chant }[instrument]()
  const synth = fabrique ? avecEchantillons(base, fabrique) : base
  // Garde-fou : une même voix ne peut pas redémarrer à un instant antérieur ou égal au précédent
  // (Tone.js lève alors une erreur). Cela arrive quand l'appareil est saturé et que l'horloge
  // rattrape son retard, ou juste après une pause suivie d'une reprise. On décale d'une milliseconde.
  const derniers = new Map<string, number>()
  const jouer = synth.jouer.bind(synth)
  // Gain de la boucle jouée (niveaux.ts), posé à chaque note : il suit la boucle sans toucher au grain
  // du son (saturations, compresseurs internes), puisqu'il agit après l'instrument.
  const niveau = new Tone.Gain(1)
  synth.sortie.connect(niveau)
  const liberer = synth.liberer.bind(synth)
  synth.sortie = niveau
  synth.liberer = () => {
    liberer()
    niveau.dispose()
  }
  synth.jouer = (ev, t, duree) => {
    if (ev.niveau !== undefined) niveau.gain.setValueAtTime(ev.niveau, t)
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
