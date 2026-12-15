// Couleur du mixage selon l'ambiance : filtre (aigus rabotés), craquements de vinyle et léger
// pleurage de cassette (lo-fi) ; selon l'humeur : salle (réverbération du mélange) et grain (saturation).
// Placée entre le compresseur et le limiteur du mixage.
import * as Tone from 'tone'
import type { Ambiance } from './styles'
import { reponseSalle } from './instruments'

/** Craquements de vinyle : 6 s de petits clics aléatoires et de souffle, générés une seule fois. */
let craquements: AudioBuffer | null = null
function tamponVinyle(): AudioBuffer {
  if (craquements) return craquements
  const frequence = 44100
  const t = new AudioBuffer({ length: frequence * 6, numberOfChannels: 1, sampleRate: frequence })
  const d = t.getChannelData(0)
  // Hasard reproductible : le même vinyle à chaque visite (et dans l'export).
  let graine = 12345
  const alea = () => ((graine = (graine * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff)
  let souffle = 0
  for (let i = 0; i < d.length; i++) {
    // Souffle très bas, adouci (bruit filtré).
    souffle = souffle * 0.97 + (alea() - 0.5) * 0.03
    d[i] = souffle * 0.25
  }
  // Une quinzaine de clics par seconde, de forces très variées (quelques gros « pops »).
  for (let k = 0; k < 90; k++) {
    const debut = Math.floor(alea() * (d.length - 200))
    const force = alea() ** 3 * 0.5 + 0.03
    const longueur = 20 + Math.floor(alea() * 120)
    for (let j = 0; j < longueur; j++) d[debut + j] += (alea() - 0.5) * force * Math.exp(-j / (longueur / 4))
  }
  return (craquements = t)
}

export interface Couleur {
  entree: Tone.ToneAudioNode
  appliquer(a: Ambiance): void
  liberer(): void
}

/** Crée la chaîne de couleur, branchée sur `sortie`. */
export function creerCouleur(sortie: Tone.ToneAudioNode): Couleur {
  const filtre = new Tone.Filter({ frequency: 20000, type: 'lowpass', rolloff: -12 }).connect(sortie)
  // Salle (humeur) : un envoi vers une réverbération de 3 s, sans les graves (le mélange reste net).
  const envoi = new Tone.Gain(0)
  const salle = new Tone.Convolver(new Tone.ToneAudioBuffer(reponseSalle(Tone.getContext().sampleRate, 3))).connect(sortie)
  const sansGraves = new Tone.Filter({ frequency: 280, type: 'highpass' }).connect(salle)
  filtre.connect(envoi)
  envoi.connect(sansGraves)
  // Pleurage de cassette : la hauteur ondule très légèrement et lentement.
  const bande = new Tone.Vibrato({ frequency: 0.7, depth: 0.12, wet: 0 }).connect(filtre)
  // Grain (humeur) : saturation du mélange, mêlée au son propre.
  const grain = new Tone.Distortion({ distortion: 0.5, oversample: '2x', wet: 0 }).connect(bande)
  // Le vinyle suit la lecture (il s'arrête avec la musique) et passe aussi par le filtre.
  const volumeVinyle = new Tone.Gain(0).connect(filtre)
  const vinyle = new Tone.Player({ url: new Tone.ToneAudioBuffer(tamponVinyle()), loop: true }).connect(volumeVinyle)
  vinyle.sync().start(0)
  return {
    entree: grain,
    appliquer(a) {
      filtre.frequency.value = a.couleur.filtre
      envoi.gain.value = (a.couleur.salle ?? 0) * 1.6
      grain.wet.value = a.couleur.grain ?? 0
      bande.wet.value = a.couleur.bande
      volumeVinyle.gain.value = a.couleur.vinyle * 0.5
    },
    liberer: () => [filtre, envoi, salle, sansGraves, bande, grain, volumeVinyle, vinyle].forEach((n) => n.dispose()),
  }
}
