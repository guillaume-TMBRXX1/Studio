// Vérifications hors ligne : rend une boucle seule dans un contexte audio hors ligne
// et mesure son niveau. Utilisé par le script de test (scripts/test-audio.mjs).
import * as Tone from 'tone'
import { MESURES, ambianceDe, boucle } from './catalogue'
import { creerSynth } from './instruments'
import { creerPartie } from './moteur'
import { utiliserSonsEnregistres } from './echantillons'
import { subdivisionSwing } from './styles'

/** Rend la boucle `id` (4 mesures, sons enregistrés ou de synthèse) et renvoie son niveau efficace (RMS) et sa crête. */
export async function rendreBoucle(id: string, enregistres = true, avecSignal = false) {
  utiliserSonsEnregistres(enregistres)
  const a = ambianceDe(id)
  const duree = (MESURES * 4 * 60) / a.tempo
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
  return { rms: Math.sqrt(somme / donnees.length), crete, secondes: tampon.duration, frequence: tampon.sampleRate, signal }
}
