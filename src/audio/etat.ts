// État de l'application côté audio (Zustand) : reflète et pilote le moteur.
import { create } from 'zustand'
import { INSTRUMENTS, type Instrument } from './catalogue'
import { moteur, VOLUMES_DEFAUT } from './moteur'
import type { EffetVoix } from './instruments'

interface EtatPiste {
  boucle: string | null
  coupe: boolean
  volume: number
}

interface EtatAudio {
  pret: boolean
  enLecture: boolean
  pistes: Record<Instrument, EtatPiste>
  effetVoix: EffetVoix
  lancer(): Promise<void>
  arreter(): void
  choisirBoucle(inst: Instrument, id: string | null): void
  basculerCoupe(inst: Instrument): void
  reglerVolume(inst: Instrument, db: number): void
  choisirEffetVoix(e: EffetVoix): void
}

const pistesInitiales = Object.fromEntries(INSTRUMENTS.map((i) => [i, { boucle: null, coupe: false, volume: 0 }])) as Record<Instrument, EtatPiste>

export const useAudio = create<EtatAudio>((set, get) => ({
  pret: false,
  enLecture: false,
  pistes: pistesInitiales,
  effetVoix: 'aucun',

  async lancer() {
    if (!get().pret) {
      await moteur.initialiser()
      // Rejoue dans le moteur les choix faits avant l'initialisation.
      for (const inst of INSTRUMENTS) {
        const p = get().pistes[inst]
        if (p.boucle) moteur.choisirBoucle(inst, p.boucle)
        moteur.couper(inst, p.coupe)
      }
      moteur.choisirEffetVoix(get().effetVoix)
      set({ pret: true })
    }
    moteur.lecture()
    set({ enLecture: true })
  },
  arreter() {
    moteur.arret()
    set({ enLecture: false })
  },
  choisirBoucle(inst, id) {
    if (get().pret) moteur.choisirBoucle(inst, id)
    set((e) => ({ pistes: { ...e.pistes, [inst]: { ...e.pistes[inst], boucle: id } } }))
  },
  basculerCoupe(inst) {
    const coupe = !get().pistes[inst].coupe
    if (get().pret) moteur.couper(inst, coupe)
    set((e) => ({ pistes: { ...e.pistes, [inst]: { ...e.pistes[inst], coupe } } }))
  },
  /** `db` est relatif au réglage de mixage par défaut de la piste. */
  reglerVolume(inst, db) {
    if (get().pret) moteur.volume(inst, db + VOLUMES_DEFAUT[inst])
    set((e) => ({ pistes: { ...e.pistes, [inst]: { ...e.pistes[inst], volume: db } } }))
  },
  choisirEffetVoix(effetVoix) {
    if (get().pret) moteur.choisirEffetVoix(effetVoix)
    set({ effetVoix })
  },
}))
