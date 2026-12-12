// D'où les musiciens tiennent la musique qu'ils jouent : du moteur audio (cas normal), ou de la
// démonstration silencieuse de la page d'accueil (aucun son avant que le visiteur touche l'écran).
import type { Instrument } from '../audio/catalogue'
import type { EffetVoix } from '../audio/voix'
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

/** Avant le chargement du moteur audio : personne ne joue. */
const SILENCE: SourceMusique = { morceau: null, morceauFini: false, infoPiste: () => null }
let parDefaut: SourceMusique = SILENCE
let source: SourceMusique | null = null

/** Le moteur audio se déclare comme source normale dès qu'il est chargé. */
export function brancherSourceParDefaut(s: SourceMusique) {
  parDefaut = s
}

/** Remplace le moteur par une autre source (null : retour au moteur). */
export function utiliserSource(s: SourceMusique | null) {
  source = s
}

export const sourceMusique = (): SourceMusique => source ?? parDefaut
