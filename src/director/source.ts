// D'où les musiciens tiennent la musique qu'ils jouent : du moteur audio (cas normal), ou de la
// démonstration silencieuse de la page d'accueil (aucun son avant que le visiteur touche l'écran).
import type { Instrument } from '../audio/catalogue'
import type { EffetVoix } from '../audio/instruments'
import { moteur } from '../audio/moteur'
import type { Plan } from './arrangeur'
import type { InfoPiste } from './animateur'

export interface SourceMusique {
  /** Morceau arrangé en cours, ou null (composition). */
  morceau: Plan | null
  /** Le morceau est fini : les musiciens restent saluer. */
  morceauFini: boolean
  effetVoix?: EffetVoix
  infoPiste(inst: Instrument): InfoPiste | null
}

let source: SourceMusique | null = null

/** Remplace le moteur par une autre source (null : retour au moteur). */
export function utiliserSource(s: SourceMusique | null) {
  source = s
}

export const sourceMusique = (): SourceMusique => source ?? moteur
