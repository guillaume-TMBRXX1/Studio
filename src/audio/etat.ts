// État de l'application côté audio (Zustand) : reflète et pilote le moteur.
import { create } from 'zustand'
import { INSTRUMENTS, boucle, bouclesDe, type Instrument, type MotifChant } from './catalogue'
import { AMBIANCE_DEFAUT, ambianceCourante, changerAmbiance, changerHumeur } from './styles'
import { boucleMelodie, estMaMelodie } from '../director/melodie'
import type { Syllabe } from './voix'
import type { moteur as Moteur } from './moteur'
import type { EffetVoix } from './voix'
import { arranger, type Plan } from '../director/arrangeur'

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
  /** Morceau arrangé en cours d'écoute (null = composition). */
  morceau: Plan | null
  morceauFini: boolean
  /** Ambiance (style) choisie : tempo, accords, sons et boucles proposées. */
  ambiance: string
  /**
   * Change d'ambiance : chaque musicien reste et prend la boucle de même rang dans la nouvelle
   * ambiance (la mélodie du visiteur est reprise telle quelle). La musique repart au nouveau tempo.
   */
  choisirAmbiance(id: string): Promise<void>
  /** Humeur choisie (null = l'humeur d'origine de chaque ambiance). */
  humeur: string | null
  /**
   * Change d'humeur : les musiciens gardent leurs boucles, qui suivent la nouvelle suite d'accords dès la
   * mesure suivante (sans arrêter la musique). Elle est gardée quand on change de style.
   */
  choisirHumeur(id: string | null): void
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
  /** Arrange les pistes audibles en un morceau d'une minute et le joue depuis le début. */
  jouerMorceau(): Promise<void>
  /** Revient à la composition (à l'arrêt), avec les boucles choisies. */
  quitterMorceau(): void
}

const pistesInitiales = Object.fromEntries(INSTRUMENTS.map((i) => [i, { boucle: null, coupe: false, volume: 0 }])) as Record<Instrument, EtatPiste>

/**
 * Le moteur audio (Tone.js, environ un tiers du programme) est chargé à part : la page d'accueil
 * s'affiche sans lui, puis il est préchargé en arrière-plan. Une fois là, on l'appelle sans attendre,
 * pour que le son démarre dans le geste même du visiteur (exigence d'iOS).
 */
let moteur: typeof Moteur | null = null
let volumesDefaut: Record<Instrument, number> | null = null
let chargement: Promise<typeof Moteur> | null = null
export function chargerMoteur() {
  return (chargement ??= import('./moteur').then((m) => {
    moteur = m.moteur
    volumesDefaut = m.VOLUMES_DEFAUT
    return m.moteur
  }))
}
/** Le moteur, s'il est déjà chargé (null sinon). */
export const moteurCharge = () => moteur

/** Démarrage en cours (initialisation audio puis lecture), partagé par les appels simultanés. */
let lancement: Promise<void> | null = null

export const useAudio = create<EtatAudio>((set, get) => ({
  pret: false,
  enLecture: false,
  pistes: pistesInitiales,
  effetVoix: 'aucun',
  morceau: null,
  morceauFini: false,
  ambiance: AMBIANCE_DEFAUT,
  humeur: null,

  async choisirAmbiance(id) {
    const avant = ambianceCourante().id
    if (id === avant || get().morceau) return
    const jouait = get().enLecture
    if (jouait) get().arreter()
    changerAmbiance(id)
    set({ ambiance: id })
    for (const inst of INSTRUMENTS) {
      const actuelle = get().pistes[inst].boucle
      if (!actuelle) continue
      let nouvelle: string
      if (inst === 'chant' && estMaMelodie(actuelle)) {
        const m = boucle(actuelle).motif as MotifChant
        nouvelle = boucleMelodie({ mesures: m.melodie.map((l) => l.split(' ')), syllabe: (m.syllabe ?? 'la') as Syllabe })
      } else {
        const rang = bouclesDe(inst, avant).findIndex((b) => b.id === actuelle)
        const liste = bouclesDe(inst, id)
        nouvelle = liste[Math.max(0, rang)].id
      }
      get().choisirBoucle(inst, nouvelle)
    }
    if (jouait) await get().lancer()
  },

  choisirHumeur(id) {
    if (id === get().humeur || get().morceau) return
    changerHumeur(id)
    set({ humeur: id })
    // Chaque boucle est reprogrammée avec ses nouvelles notes (au début de la mesure suivante, en lecture).
    for (const inst of INSTRUMENTS) {
      const b = get().pistes[inst].boucle
      if (b) get().choisirBoucle(inst, b)
    }
  },

  lancer() {
    // Un seul démarrage à la fois : plusieurs touchers rapides ne doivent pas lancer deux fois la musique.
    if (lancement) return lancement
    if (get().enLecture) return Promise.resolve()
    lancement = (async () => {
      const moteur = moteurCharge() ?? (await chargerMoteur())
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
    moteur?.arret()
    set({ enLecture: false })
  },
  choisirBoucle(inst, id) {
    if (get().pret) moteur!.choisirBoucle(inst, id)
    set((e) => ({ pistes: { ...e.pistes, [inst]: { ...e.pistes[inst], boucle: id } } }))
  },
  basculerCoupe(inst) {
    const coupe = !get().pistes[inst].coupe
    if (get().pret) moteur!.couper(inst, coupe)
    set((e) => ({ pistes: { ...e.pistes, [inst]: { ...e.pistes[inst], coupe } } }))
  },
  /** `db` est relatif au réglage de mixage par défaut de la piste. */
  reglerVolume(inst, db) {
    if (get().pret) moteur!.volume(inst, db + volumesDefaut![inst])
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
  async jouerMorceau() {
    const choix = Object.fromEntries(INSTRUMENTS.map((i) => [i, get().pistes[i].coupe ? null : get().pistes[i].boucle]))
    if (!Object.values(choix).some(Boolean)) return
    if (lancement) await lancement
    const moteur = moteurCharge() ?? (await chargerMoteur())
    if (!get().pret) {
      // Initialise le moteur sans lancer la composition.
      await moteur.initialiser()
      for (const inst of INSTRUMENTS) {
        const p = get().pistes[inst]
        if (p.boucle) moteur.choisirBoucle(inst, p.boucle)
        moteur.couper(inst, p.coupe)
      }
      moteur.choisirEffetVoix(get().effetVoix)
      set({ pret: true })
    }
    // On garde le même arrangement quand on rejoue le morceau.
    const plan = get().morceau ?? arranger(choix)
    moteur.jouerMorceau(plan, () => set({ enLecture: false, morceauFini: true }))
    set({ morceau: plan, morceauFini: false, enLecture: true })
  },
  quitterMorceau() {
    moteur?.quitterMorceau()
    set({ morceau: null, morceauFini: false, enLecture: false })
  },
  choisirEffetVoix(effetVoix) {
    if (get().pret) moteur!.choisirEffetVoix(effetVoix)
    set({ effetVoix })
  },
}))
