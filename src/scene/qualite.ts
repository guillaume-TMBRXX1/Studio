// Niveaux de qualité du rendu 3D. Le téléphone démarre en « moyenne » ; si l'image ralentit,
// on descend automatiquement d'un cran (voir PerformanceMonitor dans Studio.tsx).
import { renduLogiciel } from './rendu'

export type NiveauQualite = 'haute' | 'moyenne' | 'basse'

export interface ReglagesQualite {
  /** Densité de pixels maximale (2 = écran « retina » plein, coûteux). */
  dpr: number
  /** Vrai reflet du décor au sol (re-rend toute la scène). Coupé partout depuis le studio clair : sur un sol beige, les reflets faisaient des fantômes autour de la scène. */
  reflet: boolean
  /** Ombres portées par la lumière principale (taille de la carte d'ombre, 0 = aucune). */
  ombres: number
  /**
   * Ombres de contact sous les pieds : résolution, et nombre d'images calculées (Infinity = en continu ;
   * 1 = calculées une fois, puis recalculées seulement quand le groupe change).
   */
  contact: { resolution: number; images: number }
  antialias: boolean
}

export const QUALITES: Record<NiveauQualite, ReglagesQualite> = {
  haute: { dpr: 2, reflet: false, ombres: 2048, contact: { resolution: 1024, images: Infinity }, antialias: true },
  moyenne: { dpr: 1.5, reflet: false, ombres: 1024, contact: { resolution: 512, images: 1 }, antialias: true },
  basse: { dpr: 1, reflet: false, ombres: 0, contact: { resolution: 256, images: 1 }, antialias: false },
}

export const ORDRE: NiveauQualite[] = ['haute', 'moyenne', 'basse']

/** Qualité de départ : on suppose un téléphone si l'écran est tactile et étroit. */
export function qualiteInitiale(): NiveauQualite {
  const forcee = new URLSearchParams(location.search).get('qualite')
  if (forcee === 'haute' || forcee === 'moyenne' || forcee === 'basse') return forcee
  // Sans carte graphique, même la qualité basse est lourde : on y va directement.
  if (renduLogiciel()) return 'basse'
  const tactile = matchMedia('(pointer: coarse)').matches
  const petit = Math.min(screen.width, screen.height) < 820
  return tactile && petit ? 'moyenne' : 'haute'
}
