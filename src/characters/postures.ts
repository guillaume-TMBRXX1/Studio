// Mesures partagées entre le dessin des robots (robots.tsx) et leurs gestes (src/director/gestes.ts) :
// épaules, longueur des bras, position des instruments et posture de base de chaque musicien.
// Aucune dépendance à Three.js : de simples nombres, en mètres, dans le repère du robot
// (x vers la gauche du robot, y vers le haut, z vers le public).
import type { Instrument } from '../audio/catalogue'

export type Vec = [number, number, number]

/** Épaules (droite du robot = côté x négatif). */
export const EPAULE_D: Vec = [-0.3, 0.98, 0]
export const EPAULE_G: Vec = [0.3, 0.98, 0]
/** Bras : épaule → coude, coude → main ; le poignet est un peu avant la main. */
export const BRAS = { haut: 0.25, bas: 0.23, poignet: 0.075 }

/** Repère d'un instrument porté (guitare, basse) : position du corps de l'instrument, inclinaison, taille. */
export interface Porte { position: Vec; angle: number; echelle: number }
export const T_GUITARE: Porte = { position: [-0.06, 0.68, 0.275], angle: 0.42, echelle: 1.22 }
export const T_BASSE: Porte = { position: [-0.05, 0.66, 0.28], angle: 0.5, echelle: 1.2 }

/** Clavier posé devant Teddy (tourné : touches côté musicien). */
export const CLAVIER = { y: 0.7, z: 0.42, largeur: 0.86 }
/** Hauteur du dessus des touches. */
export const DESSUS_TOUCHES = CLAVIER.y + 0.02
/**
 * Synthé (house) : gros bouton du filtre, sur un module à gauche du clavier (côté x positif, main gauche),
 * dans le repère du musicien. Il tourne quand le filtre s'ouvre.
 */
export const BOUTON_FILTRE: Vec = [CLAVIER.largeur / 2 + 0.09, CLAVIER.y + 0.04, CLAVIER.z - 0.06]
/**
 * Harmonica (blues) : mains en coupe juste sous la bouche (repère du musicien) ; l'harmonica est posé
 * contre les lèvres (LEVRES), sur un support autour du cou.
 */
export const HARMONICA_D: Vec = [-0.08, 1.1, 0.31]
export const HARMONICA_G: Vec = [0.08, 1.08, 0.33]
export const LEVRES: Vec = [0, 1.19, 0.37]

/**
 * Batterie de Tito, calée sur le modèle Tripo (inversé gauche-droite : caisse claire et cymbale crash à la droite
 * du robot, x négatif ; tom basse à sa gauche). Le modèle est agrandi de `echelle` puis décalé de (x, 0, z) ;
 * `surKit` passe d'un point mesuré sur le modèle au repère du robot.
 */
export const KIT_MODELE = { echelle: 1.8, x: -0.05, z: 0.6 }
const surKit = (x: number, y: number, z: number): Vec => [
  Math.round((x * KIT_MODELE.echelle + KIT_MODELE.x) * 1000) / 1000,
  Math.round(y * KIT_MODELE.echelle * 1000) / 1000,
  Math.round((z * KIT_MODELE.echelle + KIT_MODELE.z) * 1000) / 1000,
]
/** Centre des fûts et des cymbales (pour la batterie dessinée en code, en attendant le modèle). */
export const KIT = {
  grosse: surKit(0.072, 0.18, 0.169),
  caisseClaire: surKit(-0.156, 0.357, -0.1),
  tom: surKit(-0.056, 0.44, 0.1),
  basse: surKit(0.28, 0.34, -0.175),
  cymbaleD: surKit(-0.26, 0.6, 0.075),
  cymbaleG: surKit(0.306, 0.6, 0.056),
}
/** Point de frappe (dessus de la peau, côté musicien) de chaque fût et de la crash. */
export const FRAPPE = {
  caisseClaire: surKit(-0.156, 0.394, -0.137),
  tom: surKit(-0.056, 0.482, 0.067),
  basse: surKit(0.26, 0.41, -0.15),
  cymbaleD: surKit(-0.24, 0.592, -0.02),
}
/** Longueur utile d'une baguette (de la main à la pointe). */
export const BAGUETTE = 0.28

/**
 * Platines de Tito (boom bap) : une table, deux platines et une table de mixage au milieu.
 * `dessus` : hauteur du plateau des disques ; la main droite (x négatif) scratche sur la platine droite.
 */
export const PLATINES = { table: 0.66, dessus: 0.745, z: 0.44, ecart: 0.3, rayon: 0.125 }
/** Point de la main sur le disque droit et sur le crossfader. */
export const DISQUE_D: Vec = [-PLATINES.ecart + 0.05, PLATINES.dessus + 0.05, PLATINES.z - 0.06]
export const CROSSFADER: Vec = [0, PLATINES.dessus + 0.045, PLATINES.z - 0.08]
/** Oreille gauche (main posée sur le casque) : dans le repère du robot, à hauteur de la tête. */
export const OREILLE_G: Vec = [0.42, 1.42, 0.02]

/** Pad de samples de Tito (lo-fi) : 4 × 4 pads sur un pied. `dessus` : hauteur des pads. */
export const PADS = { dessus: 0.76, z: 0.42, pas: 0.085 }
/** Centre d'un pad (colonne 0 → 3 de droite à gauche du robot, rangée 0 → 3 du musicien vers le public). */
export const pad = (colonne: number, rangee: number): Vec => [(colonne - 1.5) * PADS.pas, PADS.dessus, PADS.z + (rangee - 1.5) * PADS.pas]
/** Pads joués : grosse caisse et caisse claire à gauche, charleston à droite. */
export const PADS_JOUES = { kick: pad(3, 0), snare: pad(2, 1), hihat: [pad(0, 2), pad(1, 2)] as Vec[] }

/**
 * Boîte à rythmes de Bruno (rap, basse 808) : 16 touches de pas en ligne côté musicien (la première à
 * sa gauche), molette de hauteur au milieu, côté public, pour les glissés.
 */
export const BOITE_808 = { dessus: 0.76, z: 0.42, pas: 0.036 }
export const touche808 = (i: number): Vec => [(7.5 - i) * BOITE_808.pas, BOITE_808.dessus, BOITE_808.z - 0.07]
export const MOLETTE_808: Vec = [-0.06, BOITE_808.dessus + 0.03, BOITE_808.z + 0.05]

/** Micro tenu à la main (Nola en rap) : la capsule arrive devant le bas du visage, sous l'écran. */
export const BOUCHE: Vec = [0, 1.21, 0.38]

/**
 * Trompette de Rico (soul) : l'embouchure est posée devant le bas du visage ; la main droite tient les
 * pistons, à LONG_TROMPETTE de l'embouchure, dans l'axe de l'instrument.
 */
export const EMBOUCHURE: Vec = [0, 1.2, 0.33]
export const LONG_TROMPETTE = 0.14
/** Axe de la trompette (de l'embouchure vers le pavillon) ; `leve` relève le pavillon (0 → 1). */
export const axeTrompette = (leve: number): Vec => {
  const v: Vec = [-0.35, -0.32 + 0.4 * leve, 0.85]
  const n = Math.hypot(...v)
  return [v[0] / n, v[1] / n, v[2] / n]
}

/** Pied de micro de Nola : base et poignée du micro. */
export const PIED_MICRO = { x: 0.02, z: 0.5, hauteur: 1.08 }
export const POIGNEE_MICRO: Vec = [0.02, 1.13, 0.46]

/**
 * Où sont exprimées les cibles des mains :
 * - « sol » : dans le repère du robot (instruments posés au sol, qui ne bougent pas avec lui) ;
 * - « porte » : dans le repère de l'instrument porté (guitare, basse), avant mise à l'échelle.
 */
export type Ancrage = 'sol' | 'porte'

export interface Posture {
  ancrage: Ancrage
  /** Mains au repos (prêtes à jouer). */
  mainD: Vec
  mainG: Vec
  /** Direction vers laquelle plie chaque coude. */
  poleD: Vec
  poleG: Vec
  /** Inclinaison de base de la tête (x, y, z). */
  tete: Vec
}

export const POSTURES: Record<Instrument, Posture> = {
  guitare: { ancrage: 'porte', mainD: [-0.05, 0.03, 0.07], mainG: [0.48, 0, 0.075], poleD: [-0.6, -0.7, -0.4], poleG: [0.4, -1, 0.2], tete: [0.12, -0.12, 0.08] },
  basse: { ancrage: 'porte', mainD: [-0.02, 0.02, 0.075], mainG: [0.5, 0, 0.075], poleD: [-0.6, -0.7, -0.4], poleG: [0.4, -1, 0.2], tete: [0.12, -0.12, 0.08] },
  piano: { ancrage: 'sol', mainD: [-0.2, DESSUS_TOUCHES + 0.05, CLAVIER.z - 0.03], mainG: [0.14, DESSUS_TOUCHES + 0.05, CLAVIER.z - 0.01], poleD: [-1, -0.3, -0.2], poleG: [1, -0.3, -0.2], tete: [0.22, 0.1, -0.05] },
  batterie: { ancrage: 'sol', mainD: [-0.3, 0.8, 0.17], mainG: [0.06, 0.88, 0.25], poleD: [-1, -0.6, -0.3], poleG: [1, -0.5, -0.4], tete: [0.1, 0, -0.1] },
  chant: { ancrage: 'sol', mainD: [-0.4, 0.6, 0.12], mainG: [0.4, 0.6, 0.12], poleD: [-0.3, -1, -0.4], poleG: [0.3, -1, -0.4], tete: [-0.12, 0, 0.06] },
}

/** Postures propres aux instruments qui changent avec le style (le clavier et le micro sur pied gardent les leurs). */
export const POSTURES_MATERIEL: Record<string, Posture> = {
  platines: { ancrage: 'sol', mainD: DISQUE_D, mainG: CROSSFADER, poleD: [-1, -0.4, -0.3], poleG: [1, -0.4, -0.3], tete: [0.24, 0.12, -0.04] },
  pads: { ancrage: 'sol', mainD: [-0.07, PADS.dessus + 0.05, PADS.z], mainG: [0.08, PADS.dessus + 0.05, PADS.z - 0.04], poleD: [-1, -0.3, -0.2], poleG: [1, -0.3, -0.2], tete: [0.26, 0, -0.03] },
  'boite-808': { ancrage: 'sol', mainD: [-0.12, BOITE_808.dessus + 0.05, BOITE_808.z - 0.08], mainG: [0.12, BOITE_808.dessus + 0.05, BOITE_808.z - 0.08], poleD: [-1, -0.3, -0.2], poleG: [1, -0.3, -0.2], tete: [0.24, 0, -0.03] },
  trompette: { ancrage: 'sol', mainD: [-0.25, 0.85, 0.25], mainG: [0.35, 0.65, 0.1], poleD: [-0.8, -1, -0.2], poleG: [0.8, -1, -0.2], tete: [-0.04, 0, 0] },
  // Harmonica : les deux mains en coupe sous la bouche, l'harmonica dans l'axe de la main droite.
  harmonica: { ancrage: 'sol', mainD: HARMONICA_D, mainG: HARMONICA_G, poleD: [-0.8, -1, -0.3], poleG: [0.8, -1, -0.3], tete: [-0.1, 0, 0] },
  'micro-main': { ancrage: 'sol', mainD: [-0.3, 0.78, 0.2], mainG: [0.4, 0.6, 0.12], poleD: [-0.6, -1, -0.2], poleG: [0.3, -1, -0.4], tete: [-0.06, 0, 0.04] },
}

/** Posture d'un musicien selon son matériel (celle de l'instrument si le matériel n'en a pas de propre). */
export const postureDe = (instrument: Instrument, materiel?: string): Posture => (materiel && POSTURES_MATERIEL[materiel]) || POSTURES[instrument]

/** Nom d'instrument côté robot (dessin) → côté musique. */
export const INSTRUMENT_DU_ROBOT = { guitare: 'guitare', basse: 'basse', clavier: 'piano', batterie: 'batterie', micro: 'chant' } as const
