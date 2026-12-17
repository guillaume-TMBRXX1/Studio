// Vérifications hors ligne : rend une boucle seule dans un contexte audio hors ligne
// et mesure son niveau. Utilisé par le script de test (scripts/test-audio.mjs).
import * as Tone from 'tone'
import { MESURES, ambianceDe, boucle, type Instrument } from './catalogue'
import { creerSynth } from './instruments'
import { creerMixage, creerPartie, reglerAmbiance } from './moteur'
import { utiliserSonsEnregistres } from './echantillons'
import { subdivisionSwing } from './styles'

/**
 * Rend la boucle `id` (4 mesures par tour, sons enregistrés ou de synthèse) et renvoie son niveau efficace (RMS),
 * sa crête et son volume perçu (LUFS, gain de la boucle compris).
 */
export async function rendreBoucle(id: string, enregistres = true, avecSignal = false, tours = 1) {
  utiliserSonsEnregistres(enregistres)
  const a = ambianceDe(id)
  const duree = (tours * MESURES * 4 * 60) / a.tempo
  const tampon = await Tone.Offline(async ({ transport }) => {
    transport.bpm.value = a.tempo
    transport.swing = a.swing
    transport.swingSubdivision = subdivisionSwing(a)
    const synth = creerSynth(boucle(id).instrument)
    synth.sortie.toDestination()
    await synth.pret
    creerPartie(id, synth).start(0)
    transport.start(0)
  }, duree + 0.5)
  utiliserSonsEnregistres(true)
  const donnees = tampon.getChannelData(0)
  let somme = 0
  let crete = 0
  for (const v of donnees) {
    somme += v * v
    crete = Math.max(crete, Math.abs(v))
  }
  const signal = avecSignal ? Array.from(donnees) : undefined
  return { rms: Math.sqrt(somme / donnees.length), crete, lufs: sonie(donnees, tampon.sampleRate), secondes: tampon.duration, frequence: tampon.sampleRate, signal }
}

/**
 * Rend plusieurs boucles ensemble (une par instrument, même ambiance) dans la vraie chaîne de mixage :
 * pistes, compresseur, couleur de l'ambiance et limiteur. Renvoie la crête et le volume perçu du mélange.
 */
export async function rendreMelange(ids: string[], tours = 1, avecSignal = false) {
  const a = ambianceDe(ids[0])
  const duree = (tours * MESURES * 4 * 60) / a.tempo
  const tampon = await Tone.Offline(async ({ transport }) => {
    const { pistes, couleur } = creerMixage()
    reglerAmbiance(transport, couleur, a)
    await Promise.all(Object.values(pistes).map((p) => p.synth.pret))
    for (const id of ids) creerPartie(id, pistes[boucle(id).instrument as Instrument].synth).start(0)
    transport.start(0)
  }, duree + 0.5)
  const donnees = tampon.getChannelData(0)
  let crete = 0
  for (const v of donnees) crete = Math.max(crete, Math.abs(v))
  // Signal stéréo (pour écouter le mélange hors du navigateur), à la demande.
  const signal = avecSignal ? [0, 1].map((c) => Array.from(tampon.getChannelData(Math.min(c, tampon.numberOfChannels - 1)))) : undefined
  return { crete, lufs: sonie(donnees, tampon.sampleRate), frequence: tampon.sampleRate, signal }
}

/** Filtre biquadratique (forme directe I). */
function biquad(x: ArrayLike<number>, [b0, b1, b2, a0, a1, a2]: number[]) {
  const y = new Float64Array(x.length)
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0
  for (let i = 0; i < x.length; i++) {
    const v = (b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0
    x2 = x1
    x1 = x[i]
    y2 = y1
    y1 = v
    y[i] = v
  }
  return y
}

/**
 * Volume perçu d'un signal (sonie intégrée en LUFS, norme ITU BS.1770 / EBU R128) : pondération K
 * (l'oreille entend moins les graves extrêmes et un peu plus les aigus), blocs de 400 ms, et les
 * silences ne comptent pas (seuils de −70 LUFS puis de −10 LU sous la moyenne).
 */
export function sonie(x: ArrayLike<number>, frequence: number): number {
  // Plateau haut de +4 dB vers 1,7 kHz (effet de la tête), puis passe-haut à 38 Hz.
  const A = 10 ** (3.99984385397 / 40)
  let w = (2 * Math.PI * 1681.9744509555319) / frequence
  let c = Math.cos(w)
  let al = Math.sin(w) / (2 * 0.7071752369554193)
  const r = Math.sqrt(A)
  let y = biquad(x, [
    A * (A + 1 + (A - 1) * c + 2 * r * al), -2 * A * (A - 1 + (A + 1) * c), A * (A + 1 + (A - 1) * c - 2 * r * al),
    A + 1 - (A - 1) * c + 2 * r * al, 2 * (A - 1 - (A + 1) * c), A + 1 - (A - 1) * c - 2 * r * al,
  ])
  w = (2 * Math.PI * 38.13547087613982) / frequence
  c = Math.cos(w)
  al = Math.sin(w) / (2 * 0.5003270373253953)
  y = biquad(y, [(1 + c) / 2, -(1 + c), (1 + c) / 2, 1 + al, -2 * c, 1 - al])
  // Énergie de blocs de 400 ms qui se chevauchent aux trois quarts.
  const bloc = Math.round(0.4 * frequence)
  const pas = Math.round(0.1 * frequence)
  const blocs: number[] = []
  for (let d = 0; d + bloc <= y.length; d += pas) {
    let s = 0
    for (let i = d; i < d + bloc; i++) s += y[i] * y[i]
    blocs.push(s / bloc)
  }
  const L = (z: number) => -0.691 + 10 * Math.log10(z)
  const moyenne = (t: number[]) => t.reduce((a, b) => a + b, 0) / t.length
  const audibles = blocs.filter((z) => L(z) > -70)
  if (!audibles.length) return -Infinity
  const seuil = L(moyenne(audibles)) - 10
  return L(moyenne(audibles.filter((z) => L(z) > seuil)))
}
