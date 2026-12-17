// Gestes des musiciens : fonctions pures qui calculent une pose à partir de la position musicale.
// Aucune dépendance à Three.js : faciles à tester (voir scripts/test-animation.mjs).
//
// Une pose dit où vont les mains (le coude se place tout seul, voir src/characters/rig.ts), comment
// le corps et la tête bougent, et pour la guitare et la basse, de combien le manche se lève.
// Trois couches s'additionnent :
//  1. le jeu, calé note à note sur la partition (médiator, touches, baguettes, chant) ;
//  2. le corps qui vit la musique (rebond, balancement, hochement), selon la personnalité du robot ;
//  3. une « figure » de scène qui change toutes les deux mesures (manche levé, crash, bras tendu…).
import type { Instrument } from '../audio/catalogue'
import type { EffetVoix } from '../audio/voix'
import { axeTrompette, BAGUETTE, BOITE_808, BOUTON_FILTRE, HARMONICA_D, HARMONICA_G, LEVRES, BOUCHE, EMBOUCHURE, LONG_TROMPETTE, CROSSFADER, DESSUS_TOUCHES, DISQUE_D, FRAPPE, MOLETTE_808, OREILLE_G, PADS, PADS_JOUES, POIGNEE_MICRO, POSTURES, postureDe, touche808, type Vec } from '../characters/postures'
import personnages from '../data/personnages.json'
import { derniere, PAS_BOUCLE, type Attaque, type Partition } from './partitions'

export type { Vec }

export interface Pose {
  /** Décalage vertical du corps (m) et facteur d'écrasement (1 = normal, < 1 = écrasé). */
  y: number
  ecrase: number
  /** Corps : penché avant/arrière (x), tourné (y), balancé sur le côté (z), en radians. */
  corpsX: number
  corpsY: number
  corpsZ: number
  teteX: number
  teteY: number
  teteZ: number
  /** Guitare, basse : le manche se lève (+) ou s'abaisse (−), en radians. */
  manche: number
  /** Platines : le disque que la main fait aller et venir (scratch), en radians. */
  disque: number
  /** Boîte à rythmes 808 : rotation de la molette de hauteur (glissés), en radians. */
  molette: number
  /** Cibles des mains (repère du sol, ou de l'instrument porté : voir postures.ts). */
  mainD: Vec
  mainG: Vec
  /** Direction des baguettes (batteur) ; sinon null : la main prolonge l'avant-bras. */
  pointeD: Vec | null
  pointeG: Vec | null
}

interface Personnage {
  robot: string
  rebond: number
  balancement: number
  hochement: number
  demiTemps: boolean
  retardTete: number
  figures: Record<string, number>
  /** Figures propres à un instrument de style (platines, pad de samples). */
  figuresMateriel?: Record<string, Record<string, number>>
}
const PERSONNAGES = personnages as unknown as Record<Instrument, Personnage>

// ——— Petits outils ———

/** Impulsion : 1 au moment de l'attaque, puis décroissance (vitesse en « par pas »). */
const impulsion = (depuis: number, vitesse: number) => Math.exp(-Math.max(0, depuis) * vitesse)
/** Courbe douce de 0 à 1. */
const lisse = (x: number) => {
  const t = Math.min(1, Math.max(0, x))
  return t * t * (3 - 2 * t)
}
const borne = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x))
const mixe = (a: number, b: number, t: number) => a + (b - a) * t
const mixeV = (a: Vec, b: Vec, t: number): Vec => [mixe(a[0], b[0], t), mixe(a[1], b[1], t), mixe(a[2], b[2], t)]
const plus = (a: Vec, b: Vec): Vec => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
/** Nombre pseudo-aléatoire stable (0 → 1) : même tirage à chaque lecture, et dans la vidéo exportée. */
const hasard = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453
  return x - Math.floor(x)
}
const positif = (p: number) => ((p % PAS_BOUCLE) + PAS_BOUCLE) % PAS_BOUCLE

/**
 * Dernière et prochaine attaque d'une voix qui vérifient `test` (par exemple : celles de la main droite).
 * `depuis` : pas écoulés depuis la dernière ; `dans` : pas avant la prochaine.
 */
function autour(liste: Attaque[] | undefined, pas: number, test: (a: Attaque) => boolean = () => true) {
  const d = derniere(liste, pas)
  if (!liste || !d) return null
  const n = liste.length
  const p = positif(pas)
  for (let k = 0; k < n; k++) {
    const a = liste[(d.attaque.rang - k + n) % n]
    if (!test(a)) continue
    for (let j = 1; j <= n; j++) {
      const b = liste[(a.rang + j) % n]
      if (!test(b)) continue
      const dans = positif(b.pas - p) || PAS_BOUCLE
      return { attaque: a, depuis: positif(p - a.pas), suivante: b, dans }
    }
  }
  return null
}

// ——— Figures de scène ———

const INDEX: Record<Instrument, number> = { batterie: 1, basse: 2, guitare: 3, piano: 4, chant: 5 }
/** Durée d'une phrase, en temps (deux mesures). */
const PHRASE = 8

const figuresDe = (instrument: Instrument, materiel?: string) =>
  (materiel && PERSONNAGES[instrument].figuresMateriel?.[materiel]) || PERSONNAGES[instrument].figures

function tirer(instrument: Instrument, phrase: number, materiel?: string): string {
  const poids = Object.entries(figuresDe(instrument, materiel))
  const total = poids.reduce((s, [, p]) => s + p, 0)
  let r = hasard(phrase * 7.13 + INDEX[instrument] * 101.7) * total
  for (const [nom, p] of poids) {
    if ((r -= p) < 0) return nom
  }
  return 'base'
}

const memoire = new Map<string, string>()
/** Figure jouée pendant une phrase : la première phrase est sobre, et jamais deux fois la même figure de suite. */
export function figureA(instrument: Instrument, phrase: number, materiel?: string): string {
  if (phrase <= 0) return 'base'
  const cle = instrument + (materiel ?? '') + phrase
  const connue = memoire.get(cle)
  if (connue) return connue
  let f = tirer(instrument, phrase, materiel)
  if (f !== 'base' && f === figureA(instrument, phrase - 1, materiel)) {
    const noms = Object.keys(figuresDe(instrument, materiel))
    f = noms[(noms.indexOf(f) + 1) % noms.length]
  }
  memoire.set(cle, f)
  return f
}

// ——— Poses ———

/** Pose de départ d'un musicien : mains à leur place sur l'instrument, corps droit. */
export function poseBase(instrument: Instrument, materiel?: string): Pose {
  const p = postureDe(instrument, materiel)
  return {
    y: 0, ecrase: 1, corpsX: 0, corpsY: 0, corpsZ: 0, teteX: 0, teteY: 0, teteZ: 0, manche: 0, disque: 0, molette: 0,
    mainD: [...p.mainD], mainG: [...p.mainG], pointeD: null, pointeG: null,
  }
}

/**
 * Coup de baguette : main au-dessus du point de frappe, baguette qui pointe dessus (levée = 0),
 * ou main remontée et baguette relevée (levée = 1).
 */
export function baguette(frappe: Vec, levee: number): { main: Vec; pointe: Vec } {
  const contact: Vec = [frappe[0], frappe[1] + 0.13, frappe[2] - 0.24]
  const k = BAGUETTE / Math.hypot(0.13, 0.24)
  return {
    main: plus(contact, [0, 0.12 * levee, -0.04 * levee]),
    pointe: mixeV([0, -0.13 * k, 0.24 * k], [0, 0.2, 0.2], levee),
  }
}

/** Hauteur de baguette entre deux coups : elle rebondit après le coup et redescend juste avant le suivant. */
const levee = (depuis: number, dans: number, haut: number) => haut * Math.min(1 - Math.exp(-depuis * 1.1), lisse(dans / 1.6))

/** En attente (ou piste coupée) : immobile, à part une respiration à peine visible. */
export function poseAttente(instrument: Instrument, secondes: number, materiel?: string): Pose {
  const p = poseBase(instrument, materiel)
  const souffle = Math.sin(secondes * 1.9)
  p.ecrase = 1 + 0.006 * souffle
  p.teteX = 0.012 * souffle
  if (instrument === 'batterie' && (!materiel || materiel === 'kit')) {
    const d = baguette(FRAPPE.caisseClaire, 0.55)
    const g = baguette(FRAPPE.basse, 0.55)
    p.mainD = d.main
    p.pointeD = d.pointe
    p.mainG = g.main
    p.pointeG = g.pointe
  }
  // Micro à la main : tenu le long du corps, capsule vers le haut. Trompette : tenue basse, pavillon vers le sol.
  if (materiel === 'micro-main') p.pointeD = [0.1, 1, 0.25]
  if (materiel === 'trompette') p.pointeD = [0, -0.7, 0.7]
  return p
}

export interface Contexte {
  instrument: Instrument
  partition: Partition
  /** Position dans la boucle, en pas (décimale). */
  pas: number
  /** Position en temps (noires) depuis le début, décimale. */
  temps: number
  /** Niveau sonore de la piste, 0 → 1. */
  niveau: number
  effetVoix?: EffetVoix
  /** Instrument tenu selon le style (src/director/materiel.ts) : « platines », « pads »… */
  materiel?: string
}

/** Pose d'un musicien qui joue. */
export function poseJoue(c: Contexte): Pose {
  const p = poseBase(c.instrument, c.materiel)
  const perso = PERSONNAGES[c.instrument]
  const v = c.partition.voix
  // Amplitude : intensité de la boucle (1 à 3) et niveau sonore réel de la piste.
  const amp = (0.7 + 0.2 * c.partition.intensite) * (0.75 + 0.35 * Math.min(1, c.niveau * 1.4))

  // ——— Couche 2 : le corps vit la musique ———
  const fracTemps = c.temps - Math.floor(c.temps)
  const surLeTemps = impulsion(fracTemps * 4, 1.4)
  p.ecrase = 1 - 0.045 * amp * perso.rebond * surLeTemps
  p.y = 0.022 * amp * perso.rebond * Math.sin(Math.PI * fracTemps)
  p.corpsZ = 0.035 * amp * perso.balancement * Math.sin(Math.PI * c.temps)
  // Hochement de tête, un peu en retard sur le temps (souplesse), sur chaque temps ou un sur deux.
  const periode = perso.demiTemps ? 2 : 1
  const phaseTete = ((c.temps / periode - perso.retardTete) % 1 + 1) % 1
  const hoche = impulsion(phaseTete * 4 * periode, 1.1 / periode)
  p.teteX = 0.09 * amp * perso.hochement * hoche - 0.02
  p.teteZ = 0.04 * amp * perso.balancement * Math.sin(Math.PI * c.temps + 0.6)

  // ——— Couche 3 : figure de la phrase, avec entrée et sortie en douceur ———
  const phrase = Math.floor(c.temps / PHRASE)
  const u = c.temps - phrase * PHRASE
  const f = figureA(c.instrument, phrase, c.materiel)
  const w = lisse(u / 0.75) * lisse((PHRASE - u) / 0.75)
  const sens = hasard(phrase * 3.7 + INDEX[c.instrument]) < 0.5 ? -1 : 1
  const temps4 = c.temps % 4 // position dans la mesure

  // ——— Couche 1 : le jeu ———
  if (c.instrument === 'batterie' && c.materiel === 'platines') {
    jeuPlatines(p, c, f, w, amp, fracTemps)
    return p
  }
  if (c.instrument === 'batterie' && c.materiel === 'pads') {
    jeuPads(p, c, f, w, amp, fracTemps)
    return p
  }
  if (c.instrument === 'basse' && c.materiel === 'boite-808') {
    jeuBoite808(p, c, f, w, amp, sens)
    return p
  }
  if (c.instrument === 'guitare' && c.materiel === 'trompette') {
    jeuTrompette(p, c, f, w, amp, sens)
    return p
  }
  if (c.instrument === 'chant' && c.materiel === 'harmonica') {
    jeuHarmonica(p, c, f, w, amp)
    return p
  }
  if (c.instrument === 'chant' && c.materiel === 'micro-main') {
    jeuMicroMain(p, c, f, w, amp, fracTemps)
    return p
  }
  switch (c.instrument) {
    case 'guitare':
    case 'basse': {
      const basse = c.instrument === 'basse'
      const n = autour(v.note, c.pas)
      // Main gauche : glisse le long du manche selon la hauteur de la note, un peu avant de la jouer.
      const case_ = (h: number) => (basse ? 0.58 - borne((h - 28) / 22, 0, 1) * 0.24 : 0.5 - borne((h - 45) / 27, 0, 1) * 0.2)
      if (n) {
        const x = mixe(case_(n.attaque.hauteur), case_(n.suivante.hauteur), lisse(1 - n.dans / 1.2))
        p.mainG = [x, -0.005, 0.075 - 0.012 * impulsion(n.depuis, 2)]
      }
      // Glissé au bottleneck (slide) : la main part de plus bas sur le manche et glisse jusqu'à la note.
      if (n?.attaque.glissando && n.attaque.tire) {
        const depart = case_(n.attaque.hauteur - n.attaque.tire)
        p.mainG = [mixe(depart, case_(n.attaque.hauteur), lisse(n.depuis / 1.5)), p.mainG[1], p.mainG[2]]
        p.teteZ += 0.08 * (1 - lisse(n.depuis / 3))
      }
      // Note tirée (blues) : le doigt pousse la corde pendant le bend et la tient ; la tête accompagne.
      else if (n?.attaque.tire && n.depuis < n.attaque.duree + 1) {
        const pousse = n.depuis < n.attaque.duree ? lisse(n.depuis / 0.7) : 1 - lisse(n.depuis - n.attaque.duree)
        p.mainG = [p.mainG[0], p.mainG[1] + POUSSE_CORDE * pousse, p.mainG[2]]
        p.teteZ += 0.12 * pousse
        p.teteX -= 0.06 * pousse
      }
      if (!basse) {
        // Médiator : coups alternés vers le bas puis vers le haut ; la main reste là où le coup l'a amenée.
        let s = 0.02
        if (n) {
          const bas = n.attaque.rang % 2 === 0
          const de = bas ? 0.075 : -0.06
          const vers = bas ? -0.06 : 0.075
          s = mixe(de, vers, 1 - impulsion(n.depuis, 3.5))
        }
        p.mainD = [-0.05, 0.03 + s, 0.07 + 0.015 * Math.abs(s)]
      } else if (n) {
        // Basse : le doigt tire la corde vers le haut, puis revient.
        const e = impulsion(n.depuis, 1.6) * n.attaque.velocite
        p.mainD = [-0.02, 0.02 - 0.04 * e, 0.075 + 0.025 * e]
      }
      // Figures
      if (f === 'manche-leve') {
        p.manche += 0.16 * w
        p.corpsX -= 0.08 * w
        p.teteX -= 0.12 * w
      } else if (f === 'headbang') {
        p.teteX += 0.22 * w * amp * impulsion(fracTemps * 4, 0.9)
        p.corpsX += 0.07 * w
      } else if (f === 'saut') {
        // Un saut sur le premier temps de chaque mesure, réception écrasée.
        const t = temps4 / 1.2
        if (t < 1) p.y += 0.14 * w * Math.sin(Math.PI * t)
        else p.ecrase -= 0.06 * w * impulsion((temps4 - 1.2) * 4, 1.2)
      } else if (f === 'pivot') {
        p.corpsY += 0.28 * w * sens
        p.teteY += 0.15 * w * sens
      } else if (f === 'lourd') {
        p.corpsZ += 0.07 * w * Math.sin((Math.PI * c.temps) / 2)
        p.y -= 0.025 * w
        p.manche -= 0.08 * w
      } else if (f === 'plie') {
        p.y -= 0.04 * w * (0.5 + 0.5 * surLeTemps)
        p.ecrase -= 0.03 * w * surLeTemps
        p.corpsX += 0.05 * w
      } else if (f === 'regard') {
        p.corpsY += 0.22 * w * sens
        p.teteY += 0.28 * w * sens
        p.teteX -= 0.05 * w
      }
      break
    }

    case 'piano': {
      const base = POSTURES.piano
      // Chaque note va à une main : les aiguës à droite (côté x négatif), les graves à gauche ; un accord aux deux.
      const touche = (h: number) => borne(-(h - 60) * 0.017, -0.36, 0.36)
      const droite = (a: Attaque) => a.notes >= 3 || a.hauteur >= 60
      const gauche = (a: Attaque) => a.notes >= 3 || a.hauteur < 60
      const envolee = f === 'envolee' ? w : 0
      const main = (rep: Vec, test: (a: Attaque) => boolean, decalage: number): Vec => {
        const n = autour(v.note, c.pas, test)
        if (!n) return rep
        const x = mixe(touche(n.attaque.hauteur + decalage), touche(n.suivante.hauteur + decalage), lisse(1 - n.dans / 1.2))
        // Appuie pendant la note, se relâche, puis se soulève un peu juste avant la suivante.
        const appui = n.depuis < n.attaque.duree ? 1 : impulsion(n.depuis - n.attaque.duree, 2)
        const souleve = (1 - lisse(n.dans / 1.2)) * (1 - appui)
        const libre = 1 - appui
        const y = DESSUS_TOUCHES + 0.05 - 0.022 * appui * n.attaque.velocite + 0.03 * souleve + 0.12 * envolee * libre * lisse(n.dans / 2)
        return [x, y, rep[2] - 0.04 * envolee * libre]
      }
      p.mainD = main(base.mainD, droite, 0)
      p.mainG = main(base.mainG, gauche, -12)
      // Les mains ne se croisent pas.
      if (p.mainD[0] > p.mainG[0] - 0.12) {
        const m = (p.mainD[0] + p.mainG[0]) / 2
        p.mainD[0] = m - 0.06
        p.mainG[0] = m + 0.06
      }
      // Synthé : sur une boucle à balayage, la main gauche tourne le gros bouton du filtre au fil de la boucle
      // (la droite joue les accords) ; il revient en arrière d'un coup quand la boucle recommence.
      if (c.materiel === 'synthe' && v.note?.some((a) => a.filtre !== undefined)) {
        const ouverture = borne(c.pas / 63, 0, 1)
        p.molette = -BALAYAGE_BOUTON * ouverture
        const tourne = 0.012 * Math.sin(c.pas * 0.8)
        const surBouton: Vec = [BOUTON_FILTRE[0] - 0.01, BOUTON_FILTRE[1] + 0.06, BOUTON_FILTRE[2] + tourne]
        p.mainG = surBouton
      }
      p.teteZ += 0.06 * amp * Math.sin((Math.PI * c.temps) / 2)
      // Le corps suit un peu les mains le long du clavier.
      p.corpsY += -0.35 * ((p.mainD[0] + p.mainG[0]) / 2 + 0.03)
      if (f === 'concentre') {
        p.corpsX += 0.1 * w
        p.teteX += 0.14 * w
      } else if (f === 'tete-balance') {
        p.teteZ += 0.16 * w * Math.sin((Math.PI * c.temps) / 2)
        p.corpsZ += 0.04 * w * Math.sin((Math.PI * c.temps) / 2)
        p.teteX -= 0.06 * w
      } else if (f === 'envolee') {
        p.corpsX -= 0.05 * w
        p.teteX -= 0.08 * w
      }
      break
    }

    case 'batterie': {
      // Charleston : main droite sur la caisse claire ; caisse claire : main gauche sur le tom ;
      // grosse caisse : tout le corps. Roulement : les deux mains descendent les futs.
      const roulement = f === 'roulement' && c.temps % PHRASE >= PHRASE - 2
      const coup = (liste: Attaque[] | undefined, test: (a: Attaque) => boolean, haut: number) => {
        const n = autour(liste, c.pas, test)
        return n ? { n, l: levee(n.depuis, n.dans, haut * (0.6 + 0.4 * n.attaque.velocite) * (0.8 + 0.2 * amp)) } : null
      }
      let d, g
      if (roulement) {
        const futs = [FRAPPE.caisseClaire, FRAPPE.tom, FRAPPE.basse]
        const cd = coup(v.mains, (a) => a.rang % 2 === 0, 1)
        const cg = coup(v.mains, (a) => a.rang % 2 === 1, 1)
        d = baguette(cd ? futs[Math.floor(cd.n.attaque.rang / 2) % 2] : FRAPPE.caisseClaire, cd?.l ?? 0.6)
        g = baguette(cg ? futs[1 + (Math.floor(cg.n.attaque.rang / 2) % 2)] : FRAPPE.tom, cg?.l ?? 0.6)
      } else {
        const cd = coup(v.hihat, () => true, 0.55)
        const cg = coup(v.snare, () => true, 1)
        d = baguette(FRAPPE.caisseClaire, cd?.l ?? 0.5)
        g = baguette(FRAPPE.basse, cg?.l ?? 0.8)
        if (f === 'crash') {
          // Grand coup de cymbale sur le premier temps de chaque mesure.
          const avant = 4 - temps4
          const k = w * (avant < 0.6 ? lisse(1 - avant / 0.6) : temps4 < 1.2 ? 1 - lisse((temps4 - 0.5) / 0.7) : 0)
          if (k > 0) {
            const l = levee(temps4 * 4, avant * 4, 1.3)
            const cy = baguette(FRAPPE.cymbaleD, l)
            d = { main: mixeV(d.main, cy.main, k), pointe: mixeV(d.pointe, cy.pointe, k) }
          }
        }
      }
      p.mainD = d.main
      p.pointeD = d.pointe
      p.mainG = g.main
      p.pointeG = g.pointe
      const grosse = derniere(v.kick, c.pas)
      const eK = grosse ? impulsion(grosse.depuis, 1.5) * grosse.attaque.velocite : 0
      p.ecrase -= 0.04 * eK
      p.teteX += 0.12 * eK
      if (f === 'tete-folle') {
        p.teteX += 0.16 * w * amp * impulsion(fracTemps * 4, 0.8)
        p.teteZ += 0.12 * w * Math.sin(Math.PI * c.temps)
      }
      if (roulement) p.corpsX += 0.06 * w
      break
    }

    case 'chant': {
      // Pendant une note : penché vers le micro, tête levée ; les bras s'ouvrent sur les notes longues.
      const n = derniere(v.note, c.pas)
      const tenue = n ? (n.depuis < n.attaque.duree ? 1 : impulsion(n.depuis - n.attaque.duree, 0.8)) : 0
      const longue = n ? Math.min(1, n.attaque.duree / 6) : 0
      const ouvre = tenue * longue
      p.corpsX += 0.09 * tenue * amp
      p.teteX += -0.12 * tenue
      p.teteY += 0.08 * sens
      // Base : une main vient devant la poitrine quand il chante ; l'autre s'ouvre vers le public
      // sur les notes longues (côté qui change d'une phrase à l'autre).
      const proche = (x: number): Vec => [x * 0.3, 0.78, 0.26]
      const ouverte = (x: number): Vec => [x * 0.5, 0.95, 0.32]
      const cote = sens // −1 : la main droite s'ouvre ; 1 : la gauche
      let d = mixeV(POSTURES.chant.mainD, cote < 0 ? ouverte(-1) : proche(-1), cote < 0 ? ouvre : tenue * 0.6)
      let g = mixeV(POSTURES.chant.mainG, cote > 0 ? ouverte(1) : proche(1), cote > 0 ? ouvre : tenue * 0.6)
      if (f === 'micro') {
        // Il prend le micro de la main droite, en se penchant ; la gauche se lève sur les notes longues.
        p.corpsX += 0.14 * w
        d = mixeV(d, POIGNEE_MICRO, w)
        g = mixeV(g, [0.45, 1.0, 0.3], w * ouvre)
      } else if (f === 'bras-tendu') {
        // Bras gauche tendu vers le public, main droite sur le cœur.
        g = mixeV(g, [0.34, 1.05, 0.44], w * Math.max(tenue, 0.4))
        d = mixeV(d, [-0.12, 0.88, 0.26], w)
        p.teteY += 0.12 * w
      } else if (f === 'balance') {
        // Grand balancement souple, mains basses qui marquent les temps 2 et 4.
        p.corpsZ += 0.07 * w * Math.sin((Math.PI * c.temps) / 2)
        p.corpsY += 0.12 * w * Math.sin((Math.PI * c.temps) / 4)
        const claque = impulsion(((c.temps + 1) % 2) * 4, 1.2) * w
        d = plus(d, [0.05 * claque, 0.08 * claque, 0.08 * claque])
        g = plus(g, [-0.05 * claque, 0.08 * claque, 0.08 * claque])
      }
      p.mainD = d
      p.mainG = g
      break
    }
  }
  return p
}

/** Grosse caisse : tout le corps s'écrase un peu et la tête plonge (batterie, platines, pads). */
function grosseCaisse(p: Pose, c: Contexte) {
  const grosse = derniere(c.partition.voix.kick, c.pas)
  const e = grosse ? impulsion(grosse.depuis, 1.5) * grosse.attaque.velocite : 0
  p.ecrase -= 0.04 * e
  p.teteX += 0.12 * e
}

/** Direction du geste de scratch : tangente au disque, au point où la main le touche. */
const TANGENTE: Vec = [0.77, 0, 0.64]
/** Rayon du point de contact (centre du disque → main) : la main qui glisse de d fait tourner le disque de d / rayon. */
const RAYON_MAIN = 0.078

/**
 * Platines (boom bap) : la main droite scratche le disque sur chaque caisse claire (aller-retour),
 * la main gauche coupe le son au crossfader sur le charleston. Figures : écoute au casque, scratch rapide.
 */
function jeuPlatines(p: Pose, c: Contexte, f: string, w: number, amp: number, fracTemps: number) {
  const v = c.partition.voix
  // Petit aller-retour du disque sur 3 pas après chaque caisse claire.
  const sn = derniere(v.snare, c.pas)
  let s = 0
  if (sn && sn.depuis < 3) s = 0.45 * Math.sin((2 * Math.PI * sn.depuis) / 3) * (1 - sn.depuis / 3) * (0.6 + 0.4 * sn.attaque.velocite)
  // Figure « scratch » : aller-retour à chaque croche, comme un scratch « bébé » continu.
  if (f === 'scratch') s = mixe(s, Math.sin((Math.PI * c.pas) / 2), w)
  // Scratch entendu (mesures 2 et 4 des boucles boom bap) : grands allers-retours, une croche chacun.
  const sc = derniere(v.scratch, c.pas)
  const enScratch = !!sc && sc.depuis < sc.attaque.duree
  if (sc && enScratch) s = Math.sin(Math.PI * sc.depuis) * (0.8 + 0.2 * sc.attaque.velocite)
  const d = 0.045 * s * (0.8 + 0.2 * amp)
  p.mainD = [DISQUE_D[0] + TANGENTE[0] * d, DISQUE_D[1] - 0.012 * Math.abs(s), DISQUE_D[2] + TANGENTE[2] * d]
  p.disque = -d / RAYON_MAIN
  // Crossfader : à chaque charleston, la main passe d'un côté à l'autre.
  const h = autour(v.hihat, c.pas)
  if (sc && enScratch) {
    // Pendant le scratch, le crossfader coupe le son à chaque aller-retour.
    p.mainG = [CROSSFADER[0] + 0.03 * Math.sign(Math.sin(Math.PI * sc.depuis + 0.4)), CROSSFADER[1], CROSSFADER[2]]
  } else if (h) {
    const cote = (a: Attaque) => (a.rang % 2 === 0 ? -0.03 : 0.03)
    const x = mixe(cote(h.attaque), cote(h.suivante), lisse(1 - h.dans / 0.8))
    p.mainG = [CROSSFADER[0] + x, CROSSFADER[1], CROSSFADER[2]]
  }
  if (f === 'casque') {
    // Main gauche sur le casque, tête inclinée vers elle : il écoute le disque suivant.
    p.mainG = mixeV(p.mainG, OREILLE_G, w)
    p.teteZ -= 0.16 * w
    p.teteY += 0.1 * w
  }
  p.corpsX += 0.05
  p.corpsY += -0.12 * Math.abs(s) // l'épaule suit le scratch
  grosseCaisse(p, c)
  if (f === 'tete-folle') {
    p.teteX += 0.16 * w * amp * impulsion(fracTemps * 4, 0.8)
    p.teteZ += 0.12 * w * Math.sin(Math.PI * c.temps)
  }
}

/** Pad touché par une attaque de batterie sur le pad de samples. */
function padDe(a: Attaque): Vec {
  if (a.voix === 'hihat') return PADS_JOUES.hihat[a.rang % 2]
  return a.voix === 'kick' ? PADS_JOUES.kick : PADS_JOUES.snare
}

/** Doigt qui frappe des pads : au-dessus du pad, appuie sur l'attaque, se déplace vers le pad suivant juste avant. */
function doigt(liste: Attaque[] | undefined, c: Contexte, repos: Vec): Vec {
  const n = autour(liste, c.pas)
  if (!n) return repos
  const de = padDe(n.attaque)
  const vers = padDe(n.suivante)
  const t = lisse(1 - n.dans / 1.2)
  const appui = impulsion(n.depuis, 2.2) * (0.6 + 0.4 * n.attaque.velocite)
  const souleve = (1 - lisse(n.dans / 1.2)) * (1 - appui)
  return [mixe(de[0], vers[0], t), PADS.dessus + 0.05 - 0.024 * appui + 0.03 * souleve, mixe(de[2], vers[2], t) - 0.03]
}

/** Pad de samples (lo-fi) : grosse caisse et caisse claire sous la main gauche, charleston sous la droite. */
function jeuPads(p: Pose, c: Contexte, f: string, w: number, amp: number, fracTemps: number) {
  const base = postureDe('batterie', 'pads')
  p.mainD = doigt(c.partition.voix.hihat, c, base.mainD)
  p.mainG = doigt(c.partition.voix.frappes, c, base.mainG)
  p.corpsX += 0.06
  p.teteZ += 0.05 * amp * Math.sin((Math.PI * c.temps) / 2)
  grosseCaisse(p, c)
  if (f === 'concentre') {
    p.corpsX += 0.1 * w
    p.teteX += 0.14 * w
  } else if (f === 'tete-balance') {
    p.teteZ += 0.16 * w * Math.sin((Math.PI * c.temps) / 2)
    p.corpsZ += 0.04 * w * Math.sin((Math.PI * c.temps) / 2)
  } else if (f === 'tete-folle') {
    p.teteX += 0.14 * w * amp * impulsion(fracTemps * 4, 0.8)
  }
}

/**
 * Lumière de chaque pad (16 valeurs, 0 → 1) : le pad frappé s'allume puis s'éteint doucement.
 * Index : rangée × 4 + colonne (voir pad() dans postures.ts).
 */
export function lumieresPads(partition: Contexte['partition'], pas: number): number[] {
  const l = new Array(16).fill(0)
  const allume = (liste: Attaque[] | undefined, pour: (a: Attaque) => Vec) => {
    const d = derniere(liste, pas)
    if (!d) return
    const pos = pour(d.attaque)
    const col = Math.round(pos[0] / PADS.pas + 1.5)
    const rang = Math.round((pos[2] - PADS.z) / PADS.pas + 1.5)
    const i = rang * 4 + col
    l[i] = Math.max(l[i], impulsion(d.depuis, 0.9) * (0.5 + 0.5 * d.attaque.velocite))
  }
  allume(partition.voix.kick, () => PADS_JOUES.kick)
  allume(partition.voix.snare, () => PADS_JOUES.snare)
  allume(partition.voix.hihat, (a) => PADS_JOUES.hihat[a.rang % 2])
  return l
}

/** Touche de pas d'une note de basse sur la boîte à rythmes : sa position dans la mesure. */
const toucheDe = (a: Attaque) => touche808(a.pas % 16)
/** Main qui frappe une note : la gauche pour la première moitié de la mesure, la droite pour la seconde. */
const aGauche = (a: Attaque) => a.pas % 16 < 8

/**
 * Boîte à rythmes 808 (rap) : chaque note de basse est une touche de pas frappée du doigt ; un glissé
 * (^, _) fait tourner la molette de hauteur à la main droite. Bruno, massif, plie sur chaque note.
 */
function jeuBoite808(p: Pose, c: Contexte, f: string, w: number, amp: number, sens: number) {
  const base = postureDe('basse', 'boite-808')
  const v = c.partition.voix.note
  const doigt = (test: (a: Attaque) => boolean, repos: Vec): Vec => {
    const n = autour(v, c.pas, (a) => !a.glisse && test(a))
    if (!n) return repos
    const de = toucheDe(n.attaque)
    const vers = toucheDe(n.suivante)
    const t = lisse(1 - n.dans / 1.5)
    const appui = impulsion(n.depuis, 2) * (0.6 + 0.4 * n.attaque.velocite)
    const souleve = (1 - lisse(n.dans / 1.5)) * (1 - appui)
    return [mixe(de[0], vers[0], t), BOITE_808.dessus + 0.045 - 0.022 * appui + 0.035 * souleve, de[2] - 0.01]
  }
  p.mainG = doigt(aGauche, base.mainG)
  p.mainD = doigt((a) => !aGauche(a), base.mainD)
  // Glissé : la main droite rejoint la molette un peu avant, la tourne pendant la note, puis revient.
  const g = autour(v, c.pas, (a) => !!a.glisse)
  if (g) {
    const pendant = g.depuis < g.attaque.duree ? 1 : impulsion(g.depuis - g.attaque.duree, 1.2)
    const k = Math.max(pendant, 1 - lisse(g.dans / 2))
    const monte = g.attaque.hauteur >= precedenteHauteur(v!, g.attaque)
    p.mainD = mixeV(p.mainD, MOLETTE_808, k)
    p.molette = (monte ? 1 : -1) * 1.2 * pendant * lisse(g.depuis / 1.2)
  }
  // Le corps plie sur chaque note grave, la tête suit lourdement.
  const n = derniere(v, c.pas)
  const e = n ? impulsion(n.depuis, 1.1) * n.attaque.velocite : 0
  p.ecrase -= 0.035 * e * amp
  p.teteX += 0.1 * e
  p.corpsX += 0.07
  if (f === 'lourd') {
    p.corpsZ += 0.07 * w * Math.sin((Math.PI * c.temps) / 2)
    p.y -= 0.03 * w
  } else if (f === 'concentre') {
    p.corpsX += 0.08 * w
    p.teteX += 0.14 * w
  } else if (f === 'regard') {
    p.corpsY += 0.2 * w * sens
    p.teteY += 0.3 * w * sens
  }
}

/** Hauteur de la note jouée avant `a` (pour savoir si un glissé monte ou descend). */
function precedenteHauteur(liste: Attaque[], a: Attaque) {
  return liste[(a.rang - 1 + liste.length) % liste.length].hauteur
}

/**
 * Lumière des 16 touches de la boîte à rythmes (0 → 1) : le pas en cours défile, la touche de la
 * note de basse jouée s'allume fort puis s'éteint.
 */
export function lumieres808(partition: Contexte['partition'], pas: number): number[] {
  const l = new Array(16).fill(0)
  l[Math.floor(positif(pas)) % 16] = 0.35
  const d = derniere(partition.voix.note, pas)
  if (d) {
    const i = d.attaque.pas % 16
    l[i] = Math.max(l[i], impulsion(d.depuis, 0.7) * (0.5 + 0.5 * d.attaque.velocite))
  }
  return l
}

/**
 * Micro à la main (rap) : la main droite garde le micro contre la bouche pendant les phrases et
 * l'abaisse dans les silences ; la main gauche ponctue chaque syllabe d'un petit coup sec, et se lève
 * bien haut sur chaque ad-lib. Le corps rebondit sur tous les temps.
 */
function jeuMicroMain(p: Pose, c: Contexte, f: string, w: number, amp: number, fracTemps: number) {
  const v = c.partition.voix
  const n = derniere(v.note, c.pas)
  const tenue = n ? (n.depuis < n.attaque.duree ? 1 : impulsion(n.depuis - n.attaque.duree, 0.45)) : 0
  const ad = derniere(v.adlib, c.pas)
  const adlib = ad && ad.depuis < 7 ? lisse(ad.depuis / 0.7) * lisse((7 - ad.depuis) / 2.5) : 0
  // Micro : à la bouche quand il rappe (ou lance un ad-lib), sinon un peu plus bas.
  const contre: Vec = [BOUCHE[0] - 0.1, BOUCHE[1] - 0.2, BOUCHE[2] - 0.02]
  const abaisse: Vec = [-0.22, 0.88, 0.26]
  p.mainD = mixeV(abaisse, contre, Math.max(tenue, adlib))
  p.pointeD = [BOUCHE[0] - p.mainD[0], BOUCHE[1] - p.mainD[1], BOUCHE[2] - p.mainD[2]]
  // Main gauche : un petit coup vers le bas sur chaque syllabe (le geste des rappeurs).
  const s = autour(v.note, c.pas)
  let g: Vec = [0.3, 0.86, 0.3]
  if (s) {
    const e = impulsion(s.depuis, 1.6) * s.attaque.velocite
    const prepare = 1 - lisse(s.dans / 1.2)
    g = [0.3 - 0.03 * e, 0.92 - 0.08 * e + 0.04 * prepare * (1 - e), 0.3 + 0.05 * e]
  }
  if (f === 'bras-leve') g = mixeV(g, [0.32 + 0.06 * Math.sin(Math.PI * c.temps), 1.42, 0.2], w)
  p.mainG = mixeV(g, [0.36, 1.5, 0.22], adlib)
  // Rebond du rappeur : sur chaque temps, tête qui plonge franchement.
  const temps = impulsion(fracTemps * 4, 1.2)
  p.teteX += 0.08 * amp * temps
  p.y -= 0.015 * amp * temps
  p.corpsX += 0.04 + 0.05 * tenue
  p.teteY += 0.12 * adlib
  if (f === 'penche') {
    p.corpsX += 0.12 * w
    p.teteX -= 0.04 * w
  } else if (f === 'rebond') {
    p.y += 0.045 * w * Math.abs(Math.sin(Math.PI * c.temps))
    p.ecrase -= 0.03 * w * temps
  }
}

/** Distance parcourue par le doigt qui pousse la corde pendant un bend (repère de la guitare). */
const POUSSE_CORDE = 0.025

/**
 * Harmonica (blues) : les deux mains en coupe contre la bouche pendant les phrases, plus bas dans les silences ;
 * sur les notes longues la main gauche s'ouvre et se ferme (le « wah » des harmonicistes) ; sur une note tirée,
 * la tête part en arrière.
 */
function jeuHarmonica(p: Pose, c: Contexte, f: string, w: number, amp: number) {
  const v = c.partition.voix
  const n = autour(v.note, c.pas)
  let joue = 0
  let longue = 0
  let tire = 0
  if (n) {
    const pendant = n.depuis < n.attaque.duree ? 1 : impulsion(n.depuis - n.attaque.duree, 0.4)
    joue = Math.max(pendant, 1 - lisse((n.dans - 1) / 3))
    longue = pendant * Math.min(1, n.attaque.duree / 6)
    if (n.attaque.tire && n.depuis < n.attaque.duree) tire = lisse(n.depuis / 1.2)
  }
  const bas = (x: number): Vec => [x * 0.2, 0.86, 0.26]
  p.mainD = mixeV(bas(-1), HARMONICA_D, joue)
  // Wah : la main gauche s'écarte puis revient en rythme sur les notes longues (plus franchement en figure « mains »).
  const wah = (longue * 0.6 + (f === 'mains' ? w : 0)) * (0.5 + 0.5 * Math.sin((Math.PI * c.pas) / 2))
  const g: Vec = [HARMONICA_G[0] + 0.05 * wah, HARMONICA_G[1] - 0.02 * wah, HARMONICA_G[2] - 0.03 * wah]
  p.mainG = mixeV(bas(1), g, joue)
  // Mains en coupe, tournées vers la bouche (l'harmonica est sur son support).
  p.pointeD = [LEVRES[0] - p.mainD[0], LEVRES[1] - p.mainD[1], LEVRES[2] - p.mainD[2]]
  p.teteX = p.teteX * 0.4 - 0.1 * tire * joue
  p.corpsX += 0.04 + 0.04 * joue * amp
  if (f === 'balance') {
    p.corpsZ += 0.06 * w * Math.sin((Math.PI * c.temps) / 2)
    p.y -= 0.02 * w * Math.abs(Math.sin((Math.PI * c.temps) / 2))
  } else if (f === 'penche') {
    p.corpsX += 0.1 * w
  }
}

/** Tour du bouton de filtre du synthé, du filtre fermé au filtre ouvert (radians). */
const BALAYAGE_BOUTON = 4.2

/** Rotation du buste quand la trompette est à la bouche (radians). */
const TORSION_TROMPETTE = 0.5

/**
 * Trompette (soul) : à la bouche pendant les phrases, baissée dans les silences ; les doigts enfoncent les
 * pistons à chaque note ; le pavillon se relève sur les notes longues, et le corps se cambre un peu.
 */
function jeuTrompette(p: Pose, c: Contexte, f: string, w: number, amp: number, sens: number) {
  const v = c.partition.voix.note
  const n = autour(v, c.pas)
  // À la bouche : pendant une note, et un peu avant la suivante (il reprend son souffle).
  let bouche = 0
  let longue = 0
  let piston = 0
  if (n) {
    const pendant = n.depuis < n.attaque.duree ? 1 : impulsion(n.depuis - n.attaque.duree, 0.35)
    bouche = Math.max(pendant, 1 - lisse((n.dans - 1) / 3))
    longue = pendant * Math.min(1, n.attaque.duree / 8)
    piston = impulsion(n.depuis, 2.5) * n.attaque.velocite
  }
  const leve = borne(0.6 * longue + (f === 'pavillon-leve' ? 0.6 * w : 0), 0, 1)
  const axe = axeTrompette(leve)
  const tenue: Vec = [EMBOUCHURE[0] + LONG_TROMPETTE * axe[0], EMBOUCHURE[1] + LONG_TROMPETTE * axe[1] - 0.008 * piston, EMBOUCHURE[2] + LONG_TROMPETTE * axe[2]]
  const base = postureDe('guitare', 'trompette')
  p.mainD = mixeV(base.mainD, tenue, bouche)
  p.pointeD = mixeV([0, -0.7, 0.7], axe, bouche)
  // Main gauche sous les pistons pendant le jeu, le long du corps sinon.
  p.mainG = mixeV(base.mainG, [tenue[0] + 0.1, tenue[1] - 0.07, tenue[2] - 0.08], 0.85 * bouche)
  p.teteX = p.teteX * 0.3 - 0.06 * leve * bouche // la tête suit l'embouchure, elle ne hoche presque plus
  p.corpsX -= 0.06 * leve * bouche
  // De trois quarts : l'épaule droite avance pour que la main atteigne la bouche ; la tête reste face au public.
  p.corpsY += TORSION_TROMPETTE * bouche
  p.teteY -= TORSION_TROMPETTE * bouche
  if (f === 'balance') {
    p.corpsZ += 0.06 * w * Math.sin((Math.PI * c.temps) / 2)
    p.corpsY += 0.1 * w * Math.sin((Math.PI * c.temps) / 4)
  } else if (f === 'pivot') {
    p.corpsY += 0.25 * w * sens
  }
  p.ecrase -= 0.01 * amp * (1 - bouche)
}

/** Mélange de deux poses (t = 0 → a, t = 1 → b). */
export function melanger(a: Pose, b: Pose, t: number): Pose {
  const r = { ...a }
  for (const k of ['y', 'ecrase', 'corpsX', 'corpsY', 'corpsZ', 'teteX', 'teteY', 'teteZ', 'manche', 'disque', 'molette'] as const) r[k] = a[k] + (b[k] - a[k]) * t
  r.mainD = mixeV(a.mainD, b.mainD, t)
  r.mainG = mixeV(a.mainG, b.mainG, t)
  r.pointeD = a.pointeD && b.pointeD ? mixeV(a.pointeD, b.pointeD, t) : b.pointeD ?? a.pointeD
  r.pointeG = a.pointeG && b.pointeG ? mixeV(a.pointeG, b.pointeG, t) : b.pointeG ?? a.pointeG
  return r
}

/** Silhouette du chanteur selon l'effet de voix : [largeur, hauteur]. */
export function silhouetteVoix(e: EffetVoix | undefined): [number, number] {
  if (e === 'aigu') return [0.92, 1.12]
  if (e === 'grave') return [1.1, 0.86]
  return [1, 1]
}

export { PAS_BOUCLE }
