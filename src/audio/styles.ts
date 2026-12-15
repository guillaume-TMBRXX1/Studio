// Styles musicaux et ambiances (sous-catégories) : lecture typée de src/data/styles.json.
// Une ambiance fixe le tempo, le swing, la grille d'accords, les sons par défaut et la couleur du
// mixage. Toutes ses boucles (src/data/ambiances/*.json) sont écrites sur sa grille.
// Humeur : le visiteur choisit une humeur (mélancolique, joyeuse…) sans jamais voir de vocabulaire musical.
// Une humeur transforme n'importe quel style sur plusieurs plans à la fois : accords (vraie tonalité majeure
// ou mineure), tempo, jeu de batterie et de basse, grain du son (filtre, salle, saturation).
// Module pur : aucune dépendance au moteur audio.
import donnees from '../data/styles.json'
import type { Accord, Instrument } from './catalogue'
import { midi, nomNote } from './notes'

export type SonBatterie = 'naturel' | 'poussiere' | 'feutre' | 'trap' | 'house'
export type SonBasse = 'mediator' | 'ronde' | '808' | 'synthe'
export type SonGuitare = 'clair' | 'crunch' | 'muet' | 'funk' | 'cuivres'
export type SonClavier = 'piano' | 'rhodes' | 'clavinet' | 'orgue' | 'synthe'

export interface Ambiance {
  id: string
  /** Style parent (« hiphop », « funk »…). */
  style: string
  nom: string
  description: string
  tempo: number
  /** 0 = droit ; 0,5 = balancé (les doubles-croches paires sont retardées). */
  swing: number
  /** Blues : le swing porte sur les croches (shuffle en triolets) et non sur les doubles-croches. */
  swingCroches?: boolean
  /** Grille d'origine (voix d'accords écrites à la main), jouée sans humeur. */
  grille: Accord[]
  /** Sorte d'accords de l'ambiance : choisit la suite de chaque humeur. */
  saveur: Saveur
  /** Son par défaut de chaque instrument (une boucle peut le changer). */
  sons: { batterie: SonBatterie; basse: SonBasse; guitare: SonGuitare; piano: SonClavier }
  /**
   * Couleur du mixage : filtre (Hz), craquements de vinyle et pleurage de cassette (0 → 1) ; salle
   * (réverbération) et grain (saturation), de 0 à 1, viennent de l'humeur.
   */
  couleur: { filtre: number; vinyle: number; bande: number; salle?: number; grain?: number }
  /** Instrument tenu sur scène quand il change avec le style (platines, pad de samples, micro vintage…). */
  materiel?: Partial<Record<Instrument, string>>
  /**
   * Toucher des musiciens (humain.ts) : flou et nuance multiplient l'imprécision de placement et de force
   * (0,3 = boîte à rythmes, 1,5 = très relâché) ; retardCaisse (s) = caisse claire jouée derrière le temps ;
   * fantomes = probabilité de chaque note fantôme de caisse claire, à chaque tour de boucle.
   */
  toucher: { flou: number; nuance: number; retardCaisse: number; fantomes: number }
}

export interface Style {
  id: string
  nom: string
  ambiances: string[]
}

export type Saveur = 'triades' | 'septiemes' | 'neuviemes' | 'blues'

/** Humeur proposée au visiteur : un mot simple, et tout ce qu'elle change dans la musique. */
export interface Humeur {
  id: string
  nom: string
  description: string
  /** Tempo : facteur appliqué à celui du style. */
  tempo: number
  /** Grain du son : filtre (coupure des aigus, Hz), salle (réverbération, 0 → 1), grain (saturation, 0 → 1). */
  son: { filtre: number; salle: number; grain: number }
  /** Jeu de batterie : douce, bondissante, flottante (demi-tempo), puissante. */
  batterie: 'douce' | 'bondissante' | 'flottante' | 'puissante'
  /** Jeu de basse : une note tenue par mesure, ou des croches qui poussent (sinon, la boucle telle quelle). */
  basse?: 'tenue' | 'pulsee'
  /** Les mélodies passent en majeur (do, fa et sol deviennent dièses : la majeur au lieu de la mineur). */
  gamme?: 'majeure'
  /** Suite d'accords selon la saveur de l'ambiance (« A E F#m D »). */
  suites: Record<Saveur, string>
}

export const AMBIANCES = donnees.ambiances as unknown as Ambiance[]
export const HUMEURS = donnees.humeurs as Humeur[]
export const STYLES = donnees.styles as Style[]
/** Styles prévus, pas encore disponibles (affichés « bientôt »). */
export const BIENTOT: string[] = donnees.bientot
export const AMBIANCE_DEFAUT = 'pop-neon'

export function ambiance(id: string): Ambiance {
  const a = AMBIANCES.find((x) => x.id === id)
  if (!a) throw new Error(`Ambiance inconnue : ${id}`)
  return a
}

export const styleDe = (a: Ambiance) => STYLES.find((s) => s.id === a.style)!

/** Nom complet affiché : « Hip-hop · Boom bap » (le style seul s'il n'a qu'une ambiance du même nom). */
export const nomComplet = (a: Ambiance) => `${styleDe(a).nom} · ${a.nom}`

// ——— Ambiance choisie dans le studio ———

let courante = AMBIANCE_DEFAUT
const abonnes = new Set<(a: Ambiance) => void>()

export const ambianceCourante = () => ambiance(courante)

export function changerAmbiance(id: string) {
  if (id === courante) return
  courante = ambiance(id).id
  abonnes.forEach((f) => f(ambiance(courante)))
}

/** Prévient quand l'ambiance change (renvoie la fonction de désabonnement). */
export function surAmbiance(f: (a: Ambiance) => void) {
  abonnes.add(f)
  return () => void abonnes.delete(f)
}

/** Son par défaut d'un instrument dans une ambiance. */
export function sonParDefaut(a: Ambiance, inst: Instrument): string | undefined {
  return inst === 'chant' ? undefined : a.sons[inst]
}

/** Subdivision sur laquelle porte le swing : les croches (shuffle du blues) ou les doubles-croches. */
export const subdivisionSwing = (a: Ambiance) => (a.swingCroches ? '8n' : '16n')

// ——— Humeur choisie dans le studio ———

/** Intervalles (demi-tons) de chaque sorte d'accord, depuis sa fondamentale. */
const SORTES: Record<string, number[]> = {
  '': [0, 4, 7],
  m: [0, 3, 7],
  '6': [0, 4, 7, 9],
  '7': [0, 4, 7, 10],
  m7: [0, 3, 7, 10],
  maj7: [0, 4, 7, 11],
  '9': [0, 4, 7, 10, 14],
  m9: [0, 3, 7, 10, 14],
  maj9: [0, 4, 7, 11, 14],
}
/** Registre des accords joués (mi3 → sol4) et de la fondamentale de la basse (mi1 → ré dièse 2). */
const BAS = midi('E3'), HAUT = midi('G4'), BASSE = midi('E1')

/**
 * Accords d'une suite (« Am F C G ») : fondamentale de la basse, et notes jouées par la guitare et le piano,
 * placées chacune au plus près de l'accord précédent (les voix bougent peu, comme sous les doigts).
 * Les accords de neuvième laissent la fondamentale à la basse.
 */
export function accords(suite: string): Accord[] {
  let precedent: number[] = [60]
  return suite.split(/\s+/).map((nom) => {
    const m = /^([A-G][#b]?)(.*)$/.exec(nom)
    const sorte = m && SORTES[m[2]]
    if (!sorte) throw new Error(`Accord inconnu : ${nom}`)
    const racine = midi(m[1] + '0') % 12
    const classes = (sorte.length === 5 ? sorte.slice(1) : sorte).map((i) => (racine + i) % 12)
    // Chaque note peut prendre une ou deux octaves dans le registre : on garde la combinaison la plus proche
    // de l'accord précédent, sur moins d'une octave et demie.
    const choix = classes.map((c) => [...Array(HAUT - BAS + 1).keys()].map((k) => BAS + k).filter((n) => n % 12 === c))
    let meilleur: number[] = []
    let ecart = Infinity
    const essayer = (i: number, pris: number[]) => {
      if (i === choix.length) {
        const tri = [...pris].sort((a, b) => a - b)
        if (tri[tri.length - 1] - tri[0] > 16) return
        const centre = (l: number[]) => l.reduce((s, n) => s + n, 0) / l.length
        const e = tri.reduce((s, n) => s + Math.min(...precedent.map((p) => Math.abs(p - n))), 0) + Math.abs(centre(tri) - centre(precedent))
        if (e < ecart) [ecart, meilleur] = [e, tri]
        return
      }
      for (const n of choix[i]) essayer(i + 1, [...pris, n])
    }
    essayer(0, [])
    precedent = meilleur
    return { nom, fondamentale: nomNote(BASSE + ((racine - BASSE) % 12 + 12) % 12), notes: meilleur.map(nomNote) }
  })
}

let humeurChoisie: string | null = null
const abonnesHumeur = new Set<(h: string | null) => void>()
const grilles = new Map<string, Accord[]>()

/** Humeur jouée (null = chaque style tel qu'il est écrit). */
export const humeurCourante = (): Humeur | null => HUMEURS.find((h) => h.id === humeurChoisie) ?? null
/** Identifiant de l'humeur jouée, pour les caches (« origine » sans humeur). */
export const cleHumeur = () => humeurChoisie ?? 'origine'

/** Grille d'accords jouée dans une ambiance, selon l'humeur. */
export function grilleDe(a: Ambiance): Accord[] {
  const h = humeurCourante()
  if (!h) return a.grille
  const cle = a.saveur + '|' + h.id
  let g = grilles.get(cle)
  if (!g) grilles.set(cle, (g = accords(h.suites[a.saveur])))
  return g
}

/** Tempo joué dans une ambiance (celui du style, accéléré ou ralenti par l'humeur). */
export const tempoDe = (a: Ambiance) => Math.round(a.tempo * (humeurCourante()?.tempo ?? 1))

/** L'ambiance telle qu'elle sonne avec l'humeur : tempo et couleur du mixage. */
export function ambianceJouee(a: Ambiance): Ambiance {
  const h = humeurCourante()
  if (!h) return a
  return { ...a, tempo: tempoDe(a), couleur: { ...a.couleur, filtre: Math.min(a.couleur.filtre, h.son.filtre), salle: h.son.salle, grain: h.son.grain } }
}

export function changerHumeur(id: string | null) {
  if (id === humeurChoisie) return
  if (id && !HUMEURS.some((h) => h.id === id)) throw new Error(`Humeur inconnue : ${id}`)
  humeurChoisie = id
  abonnesHumeur.forEach((f) => f(id))
}

/** Prévient quand l'humeur change (renvoie la fonction de désabonnement). */
export function surHumeur(f: (h: string | null) => void) {
  abonnesHumeur.add(f)
  return () => void abonnesHumeur.delete(f)
}
