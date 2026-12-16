// Icônes simples au trait fin (24 × 24), une par instrument.
import type { Instrument } from '../audio/catalogue'

const trait = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round', strokeLinejoin: 'round' } as const

export function IconeBatterie() {
  return (
    <svg viewBox="0 0 24 24" {...trait}>
      <ellipse cx="12" cy="10" rx="7" ry="2.6" />
      <path d="M5 10v6c0 1.4 3.1 2.6 7 2.6s7-1.2 7-2.6v-6" />
      <path d="M8 3.5l3 5M16 3.5l-3 5" />
    </svg>
  )
}

export function IconeBasse() {
  return (
    <svg viewBox="0 0 24 24" {...trait}>
      <path d="M9.6 13.2c-1.9-.6-4 .2-4.6 2.2-.7 2 .5 4.2 2.6 4.8 2 .6 3.6-.3 4.4-1.8.5-1 1.6-1.4 2.6-1.4.9-1.6-.3-3.6-2.1-3.9" />
      <path d="M11.5 12.4L19.5 3" />
      <path d="M18.2 2.6l2.2 1.8" />
      <circle cx="8.6" cy="16.6" r="0.6" fill="currentColor" />
    </svg>
  )
}

export function IconeGuitare() {
  return (
    <svg viewBox="0 0 24 24" {...trait}>
      <path d="M10.5 11.5c-2.6-1-5.4.1-6.3 2.8-.9 2.7.7 5.5 3.4 6.3 2.4.7 4.4-.4 5.2-2.2.4-.9 1.3-1.3 2.2-1.4 1.6-.1 2.6-1.7 2-3.2-.5-1.3-1.9-1.9-3.2-1.5" />
      <path d="M12 12l6.5-6.5" />
      <path d="M17.6 4.4l2 2 1.4-1.4-2-2z" />
      <circle cx="9" cy="15.5" r="1.3" />
    </svg>
  )
}

export function IconePiano() {
  return (
    <svg viewBox="0 0 24 24" {...trait}>
      <rect x="3" y="6" width="18" height="12" rx="2.5" />
      <path d="M7.5 6v12M12 6v12M16.5 6v12" />
      <path d="M7.5 6v6M12 6v6M16.5 6v6" strokeWidth={3} />
    </svg>
  )
}

export function IconeMicro() {
  return (
    <svg viewBox="0 0 24 24" {...trait}>
      <path d="M12 2v5" />
      <rect x="9.5" y="7" width="5" height="10" rx="2.5" />
      <path d="M9.5 13h5" />
    </svg>
  )
}

export function IconeRetour() {
  return (
    <svg viewBox="0 0 24 24" {...trait}>
      <path d="M14.5 5.5L8 12l6.5 6.5" />
    </svg>
  )
}

export function IconeLecture() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor">
      <path d="M8 5.5v13l10.5-6.5z" />
    </svg>
  )
}

export function IconePartager() {
  return (
    <svg viewBox="0 0 24 24" {...trait}>
      <path d="M12 3.5v11M7.5 8L12 3.5 16.5 8" />
      <path d="M5.5 12.5v5.5a2 2 0 002 2h9a2 2 0 002-2v-5.5" />
    </svg>
  )
}

export function IconeTelecharger() {
  return (
    <svg viewBox="0 0 24 24" {...trait}>
      <path d="M12 4v11M7.5 10.5L12 15l4.5-4.5" />
      <path d="M5 19.5h14" />
    </svg>
  )
}

export function IconeDes() {
  return (
    <svg viewBox="0 0 24 24" {...trait}>
      <rect x="4" y="4" width="16" height="16" rx="4" />
      <circle cx="9" cy="9" r="0.9" fill="currentColor" />
      <circle cx="15" cy="15" r="0.9" fill="currentColor" />
      <circle cx="15" cy="9" r="0.9" fill="currentColor" />
      <circle cx="9" cy="15" r="0.9" fill="currentColor" />
    </svg>
  )
}

export const INSTRUMENTS: { id: Instrument; nom: string; Icone: () => JSX.Element }[] = [
  { id: 'batterie', nom: 'Batterie', Icone: IconeBatterie },
  { id: 'basse', nom: 'Basse', Icone: IconeBasse },
  { id: 'guitare', nom: 'Guitare', Icone: IconeGuitare },
  { id: 'piano', nom: 'Piano', Icone: IconePiano },
  { id: 'chant', nom: 'Chant', Icone: IconeMicro },
]

export function IconePause() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor">
      <rect x="6.5" y="5.5" width="4" height="13" rx="1.2" />
      <rect x="13.5" y="5.5" width="4" height="13" rx="1.2" />
    </svg>
  )
}

export function IconeSourdine() {
  return (
    <svg viewBox="0 0 24 24" {...trait}>
      <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" />
      <path d="M16 9.5l5 5M21 9.5l-5 5" />
    </svg>
  )
}

export function IconeSon() {
  return (
    <svg viewBox="0 0 24 24" {...trait}>
      <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" />
      <path d="M15.5 9a4 4 0 010 6M18 6.5a7.5 7.5 0 010 11" />
    </svg>
  )
}

export function IconeSortie() {
  return (
    <svg viewBox="0 0 24 24" {...trait}>
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  )
}

/** Crayon : composer sa mélodie. */
export function IconeCrayon() {
  return (
    <svg viewBox="0 0 24 24" {...trait}>
      <path d="M5 19l1-4L15.5 5.5a2.1 2.1 0 013 3L9 18l-4 1z" />
      <path d="M13.5 7.5l3 3" />
    </svg>
  )
}

/** Gomme : effacer la grille. */
export function IconeGomme() {
  return (
    <svg viewBox="0 0 24 24" {...trait}>
      <path d="M9 19.5h10" />
      <path d="M5.2 14.8l8.6-8.6a2 2 0 012.8 0l2.2 2.2a2 2 0 010 2.8L12.2 17.8a2 2 0 01-1.4.6H8.6a2 2 0 01-1.4-.6l-2-2a2 2 0 010-1z" />
      <path d="M9.5 10.5l5 5" />
    </svg>
  )
}

/** Style musical : un disque vinyle. */
export function IconeStyle() {
  return (
    <svg viewBox="0 0 24 24" {...trait}>
      <circle cx="12" cy="12" r="8.5" />
      <circle cx="12" cy="12" r="2.2" />
      <path d="M12 6.2a5.8 5.8 0 015.8 5.8" />
    </svg>
  )
}

export function IconeFermer() {
  return (
    <svg viewBox="0 0 24 24" {...trait}>
      <path d="M6.5 6.5l11 11M17.5 6.5l-11 11" />
    </svg>
  )
}
