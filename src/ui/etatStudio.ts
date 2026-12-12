// État de l'interface du studio (hors audio) : couleur des néons, musicien sélectionné.
import { create } from 'zustand'
import type { Instrument } from '../audio/catalogue'
import { NEON_DEFAUT, type NeonId } from '../scene/config'

interface EtatStudio {
  neon: NeonId
  selection: Instrument | null
  choisirNeon(n: NeonId): void
  selectionner(i: Instrument | null): void
}

export const useStudio = create<EtatStudio>((set) => ({
  neon: NEON_DEFAUT,
  selection: null,
  choisirNeon: (neon) => set({ neon }),
  selectionner: (selection) => set({ selection }),
}))
