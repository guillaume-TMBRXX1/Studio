// Metteur en scène d'un musicien : états (absent → entrée → attente → joue → sortie),
// gestes calés sur sa piste, clignements des yeux, et transformations du chanteur selon l'effet de voix.
// Appelé à chaque image ; ne passe jamais par React (aucun rendu déclenché).
import * as THREE from 'three'
import type { Instrument } from '../audio/catalogue'
import type { EffetVoix } from '../audio/voix'
import type { RefsRobot } from '../characters/robots'
import type { Horloge } from './horloge'
import { partition, PAS_BOUCLE } from './partitions'
import { figureA, lumieres808, lumieresPads, melanger, poseAttente, poseBase, poseJoue, silhouetteVoix, type Pose, type Vec } from './gestes'
import { materielDe, type Materiel } from './materiel'
import { derniere } from './partitions'
import { EPAULE_D, EPAULE_G, postureDe, T_BASSE, T_GUITARE } from '../characters/postures'
import { poserBras } from '../characters/rig'

export type EtatMusicien = 'absent' | 'entree' | 'attente' | 'joue' | 'sortie'

/** Ce que le moteur audio dit de la piste à cet instant. */
export interface InfoPiste {
  boucle: string | null
  /** Mesure où la boucle courante commence (avant : l'ancienne boucle joue encore). */
  entree: number
  coupe: boolean
  niveau: number
}

/** Pièces facultatives propres au chanteur (effets visuels de la voix). */
export interface ExtrasChant {
  anneaux: THREE.Mesh[]
  aura: THREE.Sprite | null
}

const DUREE_ENTREE = 0.7
const DUREE_SORTIE = 0.4
/** Changement d'instrument (nouveau style) : petit saut, et le nouvel instrument sort de terre. */
const DUREE_BASCULE = 0.65
/** Vitesse des platines : 33 tours par minute. */
const TOURS_PAR_SECONDE = 33 / 60
const SECONDES_PAR_PAS = 60 / 100 / 4

/** Courbe « rebond » : dépasse un peu puis se pose (entrée en scène). */
const sortieDeBoite = (t: number) => {
  const c = 1.9
  return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2)
}

/**
 * Ressort amorti (sans rebond) : la valeur rejoint sa cible avec souplesse. `raideur` en rad/s :
 * grande = suit vite (mains), petite = suit avec retard (tête, corps), ce qui donne des mouvements liés.
 * Solution exacte, stable quel que soit le pas de temps (30 images/s dans la vidéo exportée).
 */
class Ressort {
  v = 0
  constructor(public x: number) {}
  suivre(cible: number, raideur: number, dt: number) {
    const d = this.x - cible
    const e = Math.exp(-raideur * dt)
    const k = (this.v + raideur * d) * dt
    this.x = cible + (d + k) * e
    this.v = (this.v - raideur * k) * e
    return this.x
  }
}

/** Raideur de chaque partie : les mains suivent vite, la tête et le corps avec un peu de retard. */
const RAIDEUR = { corps: 22, tete: 16, rebond: 40, mains: 38, manche: 14 }
const SCALAIRES = { y: 'rebond', ecrase: 'rebond', corpsX: 'corps', corpsY: 'corps', corpsZ: 'corps', teteX: 'tete', teteY: 'tete', teteZ: 'tete', manche: 'manche', disque: 'mains', molette: 'mains' } as const

// Vecteurs de travail.
const V_EPAULE_D = new THREE.Vector3(...EPAULE_D)
const V_EPAULE_G = new THREE.Vector3(...EPAULE_G)
const cibleD = new THREE.Vector3()
const cibleG = new THREE.Vector3()
const poleD = new THREE.Vector3()
const poleG = new THREE.Vector3()
const pointeD = new THREE.Vector3()
const pointeG = new THREE.Vector3()
const inverse = new THREE.Matrix4()

export class Animateur {
  etat: EtatMusicien = 'absent'
  private progression = 0
  /** 0 = attente, 1 = joue ; lissé pour passer d'un état à l'autre sans à-coup. */
  vivacite = 0
  private secondes = 0
  private prochainClin = 1 + Math.random() * 3
  private clin = 0
  private boucleCourante: string | null = null
  private bouclePrecedente: string | null = null
  private silhouette: [number, number] = [1, 1]
  private effetApplique: EffetVoix | undefined
  pose: Pose
  /** Figure de scène en cours (pour les tests). */
  figure = 'base'
  /** Instrument tenu (il change avec le style) ; null avant la première image. */
  materiel: Materiel | null = null
  /** Avancement du changement d'instrument (1 = terminé). */
  private bascule = 1
  /** Angle des deux disques (platines). */
  private disques = [0, 0]
  /** Angle des pavillons du haut-parleur tournant (orgue). */
  private rotor = 0
  /** Pose réellement affichée : la pose calculée, adoucie par des ressorts. */
  private ressorts: Record<string, Ressort> = {}
  private mains: { d: Ressort[]; g: Ressort[]; pd: Ressort[]; pg: Ressort[] }

  /**
   * `choix` : retouche l'instrument tenu (Sonny ne tient que la trompette ; Rico garde sa guitare
   * pendant que Sonny joue).
   */
  constructor(
    readonly instrument: Instrument,
    private readonly choix?: (m: Materiel, precedent: Materiel | null) => Materiel,
  ) {
    this.pose = poseBase(instrument)
    for (const k of Object.keys(SCALAIRES)) this.ressorts[k] = new Ressort(this.pose[k as keyof typeof SCALAIRES])
    const r = (v: Vec | null) => (v ?? [0, 0, 1]).map((x) => new Ressort(x))
    this.mains = { d: r(this.pose.mainD), g: r(this.pose.mainG), pd: r(null), pg: r(null) }
  }

  /** Adoucit la pose calculée (ressorts) ; au premier affichage, on part directement de la pose. */
  private adoucir(cible: Pose, dt: number, direct: boolean): Pose {
    const r: Pose = { ...cible }
    for (const [k, partie] of Object.entries(SCALAIRES)) {
      const ressort = this.ressorts[k]
      const c = cible[k as keyof typeof SCALAIRES]
      if (direct) ressort.x = c
      r[k as keyof typeof SCALAIRES] = ressort.suivre(c, RAIDEUR[partie], dt)
    }
    const suivre = (rs: Ressort[], v: Vec): Vec => rs.map((s, i) => (direct ? (s.x = v[i]) : s.suivre(v[i], RAIDEUR.mains, dt))) as Vec
    r.mainD = suivre(this.mains.d, cible.mainD)
    r.mainG = suivre(this.mains.g, cible.mainG)
    if (cible.pointeD) r.pointeD = suivre(this.mains.pd, cible.pointeD)
    if (cible.pointeG) r.pointeG = suivre(this.mains.pg, cible.pointeG)
    return r
  }

  /**
   * Une image. `present` : la piste a une boucle. Renvoie false quand la sortie est terminée
   * (le musicien peut alors être retiré de la scène).
   */
  image(dt: number, present: boolean, piste: InfoPiste | null, h: Horloge, refs: RefsRobot, racine: THREE.Object3D, effet?: EffetVoix, extras?: ExtrasChant): boolean {
    dt = Math.min(dt, 0.1)
    this.secondes += dt

    // ——— États ———
    if (present && (this.etat === 'absent' || this.etat === 'sortie')) {
      this.etat = 'entree'
      if (this.progression >= 1) this.progression = 0
    }
    if (!present && this.etat !== 'absent' && this.etat !== 'sortie') this.etat = 'sortie'
    if (this.etat === 'entree') {
      this.progression = Math.min(1, this.progression + dt / DUREE_ENTREE)
      if (this.progression >= 1) this.etat = 'attente'
    }
    if (this.etat === 'sortie') {
      this.progression = Math.max(0, this.progression - dt / DUREE_SORTIE)
      if (this.progression <= 0) {
        this.etat = 'absent'
        this.effetApplique = undefined // les matières seront neuves au prochain montage
        return false
      }
    }

    // Suivi des changements de boucle : l'ancienne joue jusqu'à la mesure d'entrée de la nouvelle.
    if (piste && piste.boucle !== this.boucleCourante) {
      this.bouclePrecedente = this.boucleCourante
      this.boucleCourante = piste.boucle
    }
    const avantEntree = piste ? h.mesure < piste.entree : false
    const boucleEntendue = avantEntree ? this.bouclePrecedente : this.boucleCourante
    // Instrument tenu : celui du style de la boucle entendue. Quand il change, petit saut de bascule.
    const calcule = materielDe(this.instrument, boucleEntendue ?? this.boucleCourante)
    const materiel = this.choix ? this.choix(calcule, this.materiel) : calcule
    if (materiel !== this.materiel) {
      if (this.materiel !== null && this.etat !== 'entree' && this.etat !== 'absent') this.bascule = 0
      this.materiel = materiel
    }
    this.bascule = Math.min(1, this.bascule + dt / DUREE_BASCULE)
    const joue = this.etat !== 'entree' && this.etat !== 'sortie' && present && h.enLecture && !!piste && !piste.coupe && !!boucleEntendue
    if (this.etat === 'attente' || this.etat === 'joue') this.etat = joue ? 'joue' : 'attente'
    this.vivacite += ((joue ? 1 : 0) - this.vivacite) * Math.min(1, dt * (joue ? 8 : 5))

    // ——— Pose ———
    // Effet « robot » : mouvements saccadés (la pose n'avance que par croches).
    const saccade = this.instrument === 'chant' && effet === 'robot'
    let pas = h.pas, temps = h.temps
    if (saccade) {
      pas = Math.floor(pas / 2) * 2
      temps = Math.floor(temps * 2) / 2
    }
    const repos = poseAttente(this.instrument, this.secondes, materiel)
    let pose = repos
    this.figure = 'base'
    if (this.vivacite > 0.001 && boucleEntendue) {
      const enJeu = poseJoue({ instrument: this.instrument, partition: partition(boucleEntendue), pas: pas % PAS_BOUCLE, temps, niveau: piste?.niveau ?? 0, effetVoix: effet, materiel })
      pose = melanger(repos, enJeu, this.vivacite)
      this.figure = figureA(this.instrument, Math.floor(temps / 8), materiel)
    }
    // Pendant l'entrée en scène, la pose est prise telle quelle (le robot apparaît déjà en place).
    // Bascule vers un autre instrument : il saute (le nouvel instrument apparaît pendant le saut).
    if (this.bascule < 1) {
      const t = this.bascule
      pose = { ...pose, y: pose.y + 0.13 * Math.sin(Math.PI * Math.min(1, t / 0.7)), corpsY: pose.corpsY + 0.25 * Math.sin(Math.PI * t) }
    }
    pose = this.adoucir(pose, dt, this.etat === 'entree' && this.progression < 0.05)
    this.pose = pose

    // ——— Application aux pièces du robot ———
    const entreeEchelle = this.etat === 'entree' ? sortieDeBoite(this.progression) : this.etat === 'sortie' ? this.progression * this.progression : 1
    const cible = this.instrument === 'chant' ? silhouetteVoix(effet) : ([1, 1] as [number, number])
    this.silhouette[0] += (cible[0] - this.silhouette[0]) * Math.min(1, dt * 6)
    this.silhouette[1] += (cible[1] - this.silhouette[1]) * Math.min(1, dt * 6)
    const e = Math.max(0.001, entreeEchelle)
    racine.scale.set(e * this.silhouette[0], e * this.silhouette[1], e * this.silhouette[0])
    racine.visible = this.etat !== 'absent'

    if (refs.corps) {
      refs.corps.position.y = pose.y
      const largeur = 1 / Math.sqrt(pose.ecrase)
      refs.corps.scale.set(largeur, pose.ecrase, largeur)
      refs.corps.rotation.set(pose.corpsX, pose.corpsY, pose.corpsZ)
      refs.corps.updateMatrix()
    }
    refs.tete?.rotation.set(pose.teteX, pose.teteY, pose.teteZ)
    this.placerMains(refs, pose)
    if (refs.sol) {
      const k = Math.max(0.001, this.bascule < 1 ? sortieDeBoite(this.bascule) : 1)
      refs.sol.scale.set(k, k, k)
    }
    // Platines : les disques tournent à 33 tours ; le scratch fait aller et venir le disque droit.
    if (refs.disques) {
      const vitesse = 2 * Math.PI * TOURS_PAR_SECONDE * this.vivacite * dt
      this.disques[0] -= vitesse
      this.disques[1] -= vitesse
      refs.disques[0]?.rotation.set(0, this.disques[0] + pose.disque, 0)
      refs.disques[1]?.rotation.set(0, this.disques[1], 0)
    }
    // Pad de samples : le pad frappé s'allume.
    if (refs.pads?.length) {
      const l = boucleEntendue && this.vivacite > 0.5 ? lumieresPads(partition(boucleEntendue), pas % PAS_BOUCLE) : null
      refs.pads.forEach((m, i) => {
        const mat = m.material as THREE.MeshBasicMaterial
        const base = (mat.userData.base ??= mat.color.clone()) as THREE.Color
        mat.color.copy(base).multiplyScalar(0.28 + 0.9 * (l ? l[i] : 0))
      })
    }

    // Boîte à rythmes 808 : le pas en cours défile, la touche jouée s'allume ; la molette tourne sur les glissés.
    if (refs.touches808?.length) {
      const l = boucleEntendue && this.vivacite > 0.5 ? lumieres808(partition(boucleEntendue), pas % PAS_BOUCLE) : null
      refs.touches808.forEach((m, i) => {
        const mat = m.material as THREE.MeshBasicMaterial
        const base = (mat.userData.base ??= mat.color.clone()) as THREE.Color
        mat.color.copy(base).multiplyScalar(0.22 + 0.95 * (l ? l[i] : 0))
      })
    }
    refs.molette?.rotation.set(0, pose.molette, 0)
    // Orgue : les pavillons du haut-parleur tournant tournent vite pendant le jeu, ralentissent au repos.
    if (refs.rotor) {
      this.rotor += 2 * Math.PI * (0.25 + 1.4 * this.vivacite) * dt
      refs.rotor.rotation.set(0, this.rotor, 0)
    }

    // Yeux : expression « joue » ou « repos », et clignements aléatoires.
    if (refs.yeuxJoue && refs.yeuxRepos) {
      refs.yeuxJoue.visible = this.vivacite > 0.5
      refs.yeuxRepos.visible = this.vivacite <= 0.5
    }
    this.prochainClin -= dt
    if (this.prochainClin <= 0) {
      this.clin = 0.14
      this.prochainClin = 2.2 + Math.random() * 4
    }
    this.clin = Math.max(0, this.clin - dt)
    if (refs.paupieres) refs.paupieres.scale.y = this.clin > 0 ? 0.12 : 1

    // ——— Chanteur : effets de voix ———
    if (this.instrument === 'chant') {
      if (effet !== this.effetApplique) {
        metalliser(racine, effet === 'robot')
        this.effetApplique = effet
      }
      if (extras) this.effetsChant(extras, effet, boucleEntendue, pas)
    }
    return true
  }

  /**
   * Bras : les cibles des mains sont ramenées dans le repère du corps (qui bouge), puis chaque bras
   * est articulé pour les atteindre. Guitare, basse : les cibles suivent l'instrument et son manche.
   */
  private placerMains(refs: RefsRobot, pose: Pose) {
    if (!refs.corps || !refs.brasD || !refs.brasG) return
    const posture = postureDe(this.instrument, this.materiel ?? undefined)
    cibleD.set(...pose.mainD)
    cibleG.set(...pose.mainG)
    if (posture.ancrage === 'porte' && refs.porte) {
      const t = this.instrument === 'basse' ? T_BASSE : T_GUITARE
      refs.porte.rotation.z = t.angle + pose.manche
      refs.porte.updateMatrix()
      cibleD.multiplyScalar(t.echelle).applyMatrix4(refs.porte.matrix)
      cibleG.multiplyScalar(t.echelle).applyMatrix4(refs.porte.matrix)
    } else {
      inverse.copy(refs.corps.matrix).invert()
      cibleD.applyMatrix4(inverse)
      cibleG.applyMatrix4(inverse)
    }
    poleD.set(...posture.poleD)
    poleG.set(...posture.poleG)
    const pD = pose.pointeD ? pointeD.set(...pose.pointeD).transformDirection(inverse) : null
    const pG = pose.pointeG ? pointeG.set(...pose.pointeG).transformDirection(inverse) : null
    poserBras(refs.brasD, V_EPAULE_D, cibleD, poleD, pD)
    poserBras(refs.brasG, V_EPAULE_G, cibleG, poleG, pG)
  }

  /** Écho : anneaux qui partent de la tête à chaque note, puis se répètent. Cathédrale : aura lumineuse. */
  private effetsChant(x: ExtrasChant, effet: EffetVoix | undefined, boucleId: string | null, pas: number) {
    const note = boucleId && this.vivacite > 0.5 ? derniere(partition(boucleId).voix.note, pas % PAS_BOUCLE) : null
    const depuisSec = note ? note.depuis * SECONDES_PAR_PAS : Infinity
    x.anneaux.forEach((a, i) => {
      const age = depuisSec - i * 0.3 // même cadence que le retard de l'écho (environ 0,3 s)
      const actif = effet === 'echo' && age > 0 && age < 0.9
      a.visible = actif
      if (!actif) return
      const s = 0.45 + age * 1.6
      a.scale.set(s, s, s)
      ;(a.material as THREE.MeshBasicMaterial).opacity = 0.7 * (1 - age / 0.9) * Math.pow(0.7, i)
    })
    if (x.aura) {
      const tenue = note ? (note.depuis < note.attaque.duree ? 1 : Math.exp(-(note.depuis - note.attaque.duree) * 0.5)) : 0
      const cible = effet === 'cathedrale' ? 0.25 + 0.35 * tenue : 0
      const m = x.aura.material as THREE.SpriteMaterial
      m.opacity += (cible - m.opacity) * 0.1
      x.aura.visible = m.opacity > 0.01
    }
  }
}

/** Effet « robot » : reflets métalliques sur tout le personnage (et retour aux matières d'origine). */
function metalliser(racine: THREE.Object3D, actif: boolean) {
  racine.traverse((o) => {
    const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined
    if (!m || !('metalness' in m)) return
    const orig = (m.userData.origine ??= { metalness: m.metalness, roughness: m.roughness })
    m.metalness = actif ? 0.85 : orig.metalness
    m.roughness = actif ? Math.min(orig.roughness, 0.28) : orig.roughness
  })
}
