// État de l'application côté audio (Zustand) : reflète et pilote le moteur.
import { create } from 'zustand'
import { INSTRUMENTS, bouclesDe, type Instrument } from './catalogue'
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
  /** Fait entrer un musicien avec une boucle par défaut, et lance la musique si elle est arrêtée. */
  ajouterInstrument(inst: Instrument): Promise<void>
  /** Remplace d'un coup toutes les boucles (Surprends-moi) ; tout change à la même mesure. */
  appliquerMelange(m: Record<Instrument, string | null>): Promise<void>
}

const pistesInitiales = Object.fromEntries(INSTRUMENTS.map((i) => [i, { boucle: null, coupe: false, volume: 0 }])) as Record<Instrument, EtatPiste>

/** Démarrage en cours (initialisation audio puis lecture), partagé par les appels simultanés. */
let lancement: Promise<void> | null = null

export const useAudio = create<EtatAudio>((set, get) => ({
  pret: false,
  enLecture: false,
  pistes: pistesInitiales,
  effetVoix: 'aucun',

  lancer() {
    // Un seul démarrage à la fois : plusieurs touchers rapides ne doivent pas lancer deux fois la musique.
    if (lancement) return lancement
    if (get().enLecture) return Promise.resolve()
    lancement = (async () => {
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
    })().finally(() => (lancement = null))
    return lancement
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
  async ajouterInstrument(inst) {
    if (!get().pistes[inst].boucle) {
      // Boucle par défaut : la première d'énergie moyenne, sûre dans tous les mélanges.
      const liste = bouclesDe(inst)
      get().choisirBoucle(inst, (liste.find((b) => b.intensite === 2) ?? liste[0]).id)
    }
    if (!get().enLecture) await get().lancer()
  },
  async appliquerMelange(m) {
    for (const inst of INSTRUMENTS) if (get().pistes[inst].boucle !== m[inst]) get().choisirBoucle(inst, m[inst])
    if (!get().enLecture) await get().lancer()
  },
  choisirEffetVoix(effetVoix) {
    if (get().pret) moteur.choisirEffetVoix(effetVoix)
    set({ effetVoix })
  },
}))
