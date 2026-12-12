// État de l'éditeur de mélodie : la mélodie du visiteur (gardée dans la mémoire du téléphone)
// et l'ouverture de l'éditeur. Chaque retouche devient aussitôt la boucle de chant de Mellow.
import { create } from 'zustand'
import { useAudio } from '../audio/etat'
import { boucleMelodie, chargerMelodie, estMaMelodie, proposerMelodie, sauverMelodie, type Melodie } from '../director/melodie'

interface EtatMelodie {
  melodie: Melodie
  ouvert: boolean
  /** Ouvre l'éditeur et fait chanter la mélodie à Mellow. */
  ouvrir(): void
  fermer(): void
  /** Remplace la mélodie ; Mellow la chante dès la mesure suivante. */
  modifier(m: Melodie): void
}

export const useMelodie = create<EtatMelodie>((set, get) => ({
  // Première visite : une mélodie déjà proposée, à retoucher, plutôt qu'une grille vide.
  melodie: chargerMelodie() ?? proposerMelodie('la'),
  ouvert: false,
  ouvrir() {
    const audio = useAudio.getState()
    audio.choisirBoucle('chant', boucleMelodie(get().melodie))
    if (!audio.enLecture) void audio.lancer()
    set({ ouvert: true })
  },
  fermer: () => set({ ouvert: false }),
  modifier(melodie) {
    sauverMelodie(melodie)
    set({ melodie })
    const audio = useAudio.getState()
    if (estMaMelodie(audio.pistes.chant.boucle)) audio.choisirBoucle('chant', boucleMelodie(melodie))
  },
}))
