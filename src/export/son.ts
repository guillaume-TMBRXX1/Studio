// Son du clip : le morceau arrangé est rejoué dans un contexte audio hors ligne (plus vite que le
// temps réel, sans dépendre de la fluidité de l'appareil), avec le même mixage qu'à l'écoute :
// volumes réglés, effet de voix, compresseur et limiteur.
import * as Tone from 'tone'
import { INSTRUMENTS, TEMPO, type Instrument } from '../audio/catalogue'
import { creerMixage, programmerMorceau, VOLUMES_DEFAUT } from '../audio/moteur'
import type { EffetVoix } from '../audio/instruments'
import type { Plan } from '../director/arrangeur'

export const FREQUENCE = 48000

export interface ReglagesSon {
  /** Volume de chaque piste, en dB, relatif au mixage par défaut. */
  volumes: Record<Instrument, number>
  effetVoix: EffetVoix
}

/** Rend `duree` secondes du morceau (stéréo, 48 kHz) et renvoie un AudioBuffer prêt à encoder. */
export async function rendreSonMorceau(plan: Plan, reglages: ReglagesSon, duree: number): Promise<AudioBuffer> {
  const tampon = await Tone.Offline(
    async ({ transport }) => {
      transport.bpm.value = TEMPO
      transport.timeSignature = 4
      const mix = creerMixage()
      for (const inst of INSTRUMENTS) mix[inst].canal.volume.value = VOLUMES_DEFAUT[inst] + reglages.volumes[inst]
      mix.chant.synth.effet?.(reglages.effetVoix)
      // La réverbération du chant est calculée de façon asynchrone : on l'attend avant de jouer.
      await Promise.all(INSTRUMENTS.map((i) => mix[i].synth.pret))
      programmerMorceau(plan, (inst) => mix[inst].synth)
      transport.start(0)
    },
    duree,
    2,
    FREQUENCE,
  )
  const brut = tampon.get()
  if (!brut) throw new Error('Rendu du son impossible')
  return brut
}
