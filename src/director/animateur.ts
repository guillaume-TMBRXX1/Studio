// Metteur en scène d'un musicien : états (absent → entrée → attente → joue → sortie),
// gestes calés sur sa piste, clignements des yeux, et transformations du chanteur selon l'effet de voix.
// Appelé à chaque image ; ne passe jamais par React (aucun rendu déclenché).
import * as THREE from 'three'
import type { Instrument } from '../audio/catalogue'
import type { EffetVoix } from '../audio/instruments'
import type { RefsRobot } from '../characters/robots'
import type { Horloge } from './horloge'
import { partition, PAS_BOUCLE } from './partitions'
import { melanger, poseAttente, poseJoue, silhouetteVoix, POSE_NEUTRE, type Pose } from './gestes'
import { derniere } from './partitions'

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
const SECONDES_PAR_PAS = 60 / 100 / 4

/** Courbe « rebond » : dépasse un peu puis se pose (entrée en scène). */
const sortieDeBoite = (t: number) => {
  const c = 1.9
  return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2)
}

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
  pose: Pose = POSE_NEUTRE

  constructor(readonly instrument: Instrument) {}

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
    const repos = poseAttente(this.secondes)
    let pose = repos
    if (this.vivacite > 0.001 && boucleEntendue) {
      const enJeu = poseJoue({ instrument: this.instrument, partition: partition(boucleEntendue), pas: pas % PAS_BOUCLE, temps, niveau: piste?.niveau ?? 0, effetVoix: effet })
      pose = melanger(repos, enJeu, this.vivacite)
    }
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
      refs.corps.rotation.set(pose.corpsX, 0, pose.corpsZ)
    }
    refs.tete?.rotation.set(pose.teteX, 0, pose.teteZ)
    refs.brasD?.rotation.set(pose.brasDX, 0, pose.brasDZ)
    refs.brasG?.rotation.set(pose.brasGX, 0, pose.brasGZ)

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
