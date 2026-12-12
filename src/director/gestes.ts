// Gestes des musiciens : fonctions pures qui calculent une pose à partir de la position musicale.
// Aucune dépendance à Three.js : faciles à tester (voir scripts/test-animation.mjs).
import type { Instrument } from '../audio/catalogue'
import type { EffetVoix } from '../audio/instruments'
import { derniere, PAS_BOUCLE, type Partition } from './partitions'

export interface Pose {
  /** Décalage vertical du corps (m) et facteur d'écrasement (1 = normal, < 1 = écrasé). */
  y: number
  ecrase: number
  /** Inclinaisons du corps : avant/arrière (x) et balancement latéral (z), en radians. */
  corpsX: number
  corpsZ: number
  teteX: number
  teteZ: number
  /** Rotations des bras autour des épaules : x = vers le bas (+) / le haut (−), z = écarté. */
  brasDX: number
  brasDZ: number
  brasGX: number
  brasGZ: number
}

export const POSE_NEUTRE: Pose = { y: 0, ecrase: 1, corpsX: 0, corpsZ: 0, teteX: 0, teteZ: 0, brasDX: 0, brasDZ: 0, brasGX: 0, brasGZ: 0 }

/** Impulsion : 1 au moment de l'attaque, puis décroissance (vitesse en « par pas »). */
const impulsion = (depuis: number, vitesse: number) => Math.exp(-Math.max(0, depuis) * vitesse)

/** En attente (ou piste coupée) : immobile, à part une respiration à peine visible. */
export function poseAttente(secondes: number): Pose {
  const souffle = Math.sin(secondes * 1.9)
  return { ...POSE_NEUTRE, ecrase: 1 + 0.006 * souffle, teteX: 0.012 * souffle }
}

export interface Contexte {
  instrument: Instrument
  partition: Partition
  /** Position dans la boucle, en pas (décimale). */
  pas: number
  /** Position en temps (noires), décimale. */
  temps: number
  /** Niveau sonore de la piste, 0 → 1. */
  niveau: number
  effetVoix?: EffetVoix
}

/** Pose d'un musicien qui joue. */
export function poseJoue(c: Contexte): Pose {
  const p: Pose = { ...POSE_NEUTRE }
  // Amplitude : intensité de la boucle (1 à 3) et niveau sonore réel de la piste.
  const amp = (0.7 + 0.2 * c.partition.intensite) * (0.75 + 0.35 * Math.min(1, c.niveau * 1.4))
  const fracTemps = c.temps - Math.floor(c.temps)
  // Couche commune : rebond sur chaque temps (écrasé sur le temps, léger saut entre deux)
  // et balancement latéral sur deux temps.
  const surLeTemps = impulsion(fracTemps * 4, 1.4)
  p.ecrase = 1 - 0.045 * amp * surLeTemps
  p.y = 0.022 * amp * Math.sin(Math.PI * fracTemps)
  p.corpsZ = 0.035 * amp * Math.sin(Math.PI * c.temps)
  p.teteZ = 0.04 * amp * Math.sin(Math.PI * c.temps + 0.6)

  const v = c.partition.voix
  switch (c.instrument) {
    case 'batterie': {
      // Caisse claire : main gauche ; charleston : main droite ; grosse caisse : tout le corps.
      const caisse = derniere(v.snare, c.pas)
      const charley = derniere(v.hihat, c.pas)
      const grosse = derniere(v.kick, c.pas)
      const eC = caisse ? impulsion(caisse.depuis, 1.3) * caisse.attaque.velocite : 0
      const eH = charley ? impulsion(charley.depuis, 1.8) * charley.attaque.velocite : 0
      const eK = grosse ? impulsion(grosse.depuis, 1.5) * grosse.attaque.velocite : 0
      // Baguettes levées au repos, qui frappent vers le bas à chaque coup.
      p.brasGX = -0.2 + 0.42 * eC
      p.brasDX = -0.1 + 0.22 * eH
      p.ecrase -= 0.04 * eK
      p.teteX = 0.12 * eK
      break
    }
    case 'basse': {
      // Gros hochement de tête sur chaque temps, pincement de corde à chaque note.
      p.teteX = 0.17 * amp * surLeTemps - 0.03
      const note = derniere(v.note, c.pas)
      const e = note ? impulsion(note.depuis, 1.6) : 0
      p.brasDX = 0.1 * e
      p.ecrase -= 0.015 * amp * surLeTemps
      break
    }
    case 'guitare': {
      // Médiator : coups alternés vers le bas puis vers le haut ; la main reste là où le coup l'a amenée.
      const note = derniere(v.note, c.pas)
      if (note) {
        const bas = note.attaque.rang % 2 === 0
        const avant = bas ? -0.1 : 0.16
        const apres = bas ? 0.16 : -0.1
        const t = 1 - impulsion(note.depuis, 6)
        p.brasDX = avant + (apres - avant) * t
      }
      p.teteX = 0.06 * amp * surLeTemps
      break
    }
    case 'piano': {
      // Les mains appuient : les deux sur un accord, en alternance sur un arpège.
      const note = derniere(v.note, c.pas)
      if (note) {
        const e = impulsion(note.depuis, 1.7) * note.attaque.velocite
        if (note.attaque.notes >= 3) {
          p.brasDX = 0.14 * e
          p.brasGX = 0.14 * e
        } else if (note.attaque.rang % 2 === 0) p.brasDX = 0.16 * e
        else p.brasGX = 0.16 * e
      }
      p.teteZ = 0.08 * amp * Math.sin((Math.PI * c.temps) / 2)
      p.teteX = 0.08
      break
    }
    case 'chant': {
      // Pendant une note : penché vers le micro, tête levée, bras qui s'ouvrent sur les notes longues.
      const note = derniere(v.note, c.pas)
      if (note) {
        const tenue = note.depuis < note.attaque.duree ? 1 : impulsion(note.depuis - note.attaque.duree, 0.8)
        const longue = Math.min(1, note.attaque.duree / 6)
        p.corpsX = 0.09 * tenue * amp
        p.teteX = -0.12 * tenue
        p.brasDZ = -0.22 * tenue * longue
        p.brasGZ = 0.22 * tenue * longue
        p.brasDX = -0.12 * tenue * longue
        p.brasGX = -0.12 * tenue * longue
      }
      break
    }
  }
  return p
}

/** Mélange de deux poses (t = 0 → a, t = 1 → b). */
export function melanger(a: Pose, b: Pose, t: number): Pose {
  const r = { ...a }
  for (const k of Object.keys(a) as (keyof Pose)[]) r[k] = a[k] + (b[k] - a[k]) * t
  return r
}

/** Silhouette du chanteur selon l'effet de voix : [largeur, hauteur]. */
export function silhouetteVoix(e: EffetVoix | undefined): [number, number] {
  if (e === 'aigu') return [0.92, 1.12]
  if (e === 'grave') return [1.1, 0.86]
  return [1, 1]
}

export { PAS_BOUCLE }
