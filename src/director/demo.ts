// Démonstration de la page d'accueil : un morceau arrangé et réalisé à partir de boucles choisies,
// joué en silence (horloge imposée) pour que le visiteur voie tout de suite un clip qui tourne.
import type { Instrument } from '../audio/catalogue'
import { arranger, boucleA, type Plan } from './arrangeur'
import { realiser, type Tournage } from './realisateur'
import { imposerHorloge } from './horloge'
import type { SourceMusique } from './source'
import demo from '../data/demo.json'

/** Tirages reproductibles : la démo est la même à chaque visite. */
function graine(n: number) {
  let x = n >>> 0
  return () => {
    x = (x * 1664525 + 1013904223) >>> 0
    return x / 4294967296
  }
}

export interface Demo extends SourceMusique {
  plan: Plan
  tournage: Tournage
  /** Avance l'horloge de la démo (appelé à chaque image). */
  avancer(secondes: number): void
  arreter(): void
}

export function creerDemo(): Demo {
  const plan = arranger(demo.boucles as Record<Instrument, string>, graine(demo.graine))
  const tournage = realiser(plan, graine(demo.graine + 1))
  // Après le dernier accord, les musiciens saluent un instant, puis le clip recommence.
  const cycle = plan.secondes + demo.pauseFin
  let t = 0
  const d: Demo = {
    plan,
    tournage,
    morceau: plan,
    morceauFini: false,
    infoPiste(inst) {
      if (!plan.pistes[inst]) return null
      const mesure = Math.floor((t * plan.tempo) / 60 / 4)
      const enLecture = t < plan.secondes
      return { boucle: enLecture ? boucleA(plan, inst, mesure) : null, entree: 0, coupe: false, niveau: 0.55 }
    },
    avancer(secondes) {
      t = secondes % cycle
      d.morceauFini = t >= plan.secondes
      imposerHorloge({ secondes: t, enLecture: t < plan.secondes, tempo: plan.tempo })
    },
    arreter() {
      imposerHorloge(null)
    },
  }
  return d
}
