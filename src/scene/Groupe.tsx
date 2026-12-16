// Le groupe : un musicien par instrument, à sa place du demi-cercle. Un musicien est sur scène
// dès que sa piste a une boucle ; le metteur en scène (src/director/animateur.ts) l'anime à chaque image.
import { memo, Suspense, useMemo, useRef, useState, type ReactNode } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { MatieresRiches, Robot, ROBOTS, type DefRobot, type RefsRobot } from '../characters/robots'
import { modeleDe, prechargerModeles, useHabillage, useInstrumentModele, type FichiersModele, type Habillage } from '../characters/modeles'
import { T_BASSE, T_GUITARE } from '../characters/postures'
import { INSTRUMENTS, type Instrument } from '../audio/catalogue'
import { useAudio } from '../audio/etat'
import { sourceMusique } from '../director/source'
import { lireHorloge, type Horloge } from '../director/horloge'
import { Animateur, type ExtrasChant } from '../director/animateur'
import { presentA } from '../director/arrangeur'
import { materielDe, type Materiel } from '../director/materiel'
import { PLACES, ROBOT_PAR_INSTRUMENT, type IdRobot } from './config'
import { halo } from './Decor'

export const TOUS: IdRobot[] = ['tito', 'bruno', 'rico', 'teddy', 'nola', 'sonny']

prechargerModeles()

/**
 * Robot habillé de son modèle importé. Pendant le téléchargement, le robot en code est affiché à sa place
 * (le Suspense de Musicien). `relais.habillage` est lu par Musicien pour recopier les gestes à chaque image.
 */
function RobotModele({ def, refs, materiel, fichiers, relais }: { def: DefRobot; refs: RefsRobot; materiel: Materiel; fichiers: FichiersModele; relais: { habillage: Habillage | null } }) {
  const habillage = useHabillage(fichiers.corps)
  relais.habillage = habillage
  const corps = <primitive object={habillage.objet} scale={habillage.echelle} />
  if (fichiers.porte) return <RobotModelePorte def={def} refs={refs} materiel={materiel} url={fichiers.porte} habillage={habillage} corps={corps} />
  return <Robot def={def} pose="joue" refs={refs} materiel={materiel} habillage={{ corps }} />
}

/** Même chose avec l'instrument porté importé (guitare, basse). */
function RobotModelePorte({ def, refs, materiel, url, habillage, corps }: { def: DefRobot; refs: RefsRobot; materiel: Materiel; url: string; habillage: Habillage; corps: ReactNode }) {
  const instrument = useInstrumentModele(url)
  // L'instrument est avancé si son dos rentrerait dans le ventre du modèle (plus épais que le robot en code).
  const t = def.instrument === 'basse' ? T_BASSE : T_GUITARE
  const avance = Math.max(0, habillage.devant + 0.01 - (t.position[2] + instrument.dos * t.echelle))
  const porte = <primitive object={instrument.objet} scale={instrument.echelle} position={instrument.position} />
  return <Robot def={def} pose="joue" refs={refs} materiel={materiel} habillage={{ corps, porte, avancePorte: avance }} />
}

// L'horloge est lue une seule fois par image, puis partagée par les musiciens.
let horlogeImage: { image: number; h: Horloge } = { image: -1, h: lireHorloge() }
function horloge(image: number) {
  if (horlogeImage.image !== image) horlogeImage = { image, h: lireHorloge() }
  return horlogeImage.h
}

/** Informations exposées pour les tests (window.__anim). */
const suivi: Record<string, { etat: string; vivacite: number; pose: object; figure?: string; materiel?: string }> = {}
;(window as unknown as { __anim: typeof suivi }).__anim = suivi

/** Anneaux d'écho et aura du chanteur (invisibles tant que l'effet de voix ne les demande pas). */
function EffetsChant({ couleur, hauteur, extras }: { couleur: string; hauteur: number; extras: ExtrasChant }) {
  return (
    <group position={[0, hauteur, 0.05]}>
      {[0, 1, 2].map((i) => (
        <mesh key={i} ref={(m) => void (m && (extras.anneaux[i] = m))} visible={false}>
          <torusGeometry args={[0.42, 0.012, 8, 64]} />
          <meshBasicMaterial color={couleur} transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
        </mesh>
      ))}
      <sprite ref={(s) => void (extras.aura = s)} position={[0, -0.2, -0.45]} scale={[2.8, 3.2, 1]} visible={false}>
        <spriteMaterial map={halo()} color={couleur} transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </sprite>
    </group>
  )
}

/**
 * La piste de guitare a deux musiciens : Rico à la guitare, et Sonny qui ne monte sur scène que pour
 * la trompette (boucles de cuivres). Pour chacun, l'instrument tenu est retouché en conséquence.
 */
const sonny = (): Materiel => 'trompette'
const rico = (m: Materiel, precedent: Materiel | null): Materiel => (m === 'trompette' ? (precedent ?? 'guitare') : m)

function Musicien({ instrument, id, contreJour }: { instrument: Instrument; id: IdRobot; contreJour: boolean }) {
  const def = ROBOTS.find((r) => r.id === id)!
  const { p, ry } = PLACES[id]
  // Sur la piste de guitare, chacun des deux musiciens ne joue que son instrument.
  const partage = instrument === 'guitare'
  const estLeSien = (boucle: string | null) => !partage || (materielDe(instrument, boucle) === 'trompette') === (id === 'sonny')
  // En composition : sur scène dès que la piste a une boucle (la sienne). En mode morceau : selon le plan,
  // recalculé à chaque image (voir presentA).
  const piste = useAudio((e) => e.pistes[instrument].boucle !== null)
  const present = useAudio((e) => e.pistes[instrument].boucle !== null && estLeSien(e.pistes[instrument].boucle))
  const [monte, setMonte] = useState(present)
  const choix = partage ? (id === 'sonny' ? sonny : rico) : undefined
  // Instrument tenu (il change avec le style) : suivi par le metteur en scène, image par image.
  const [materiel, setMateriel] = useState<Materiel>(() => {
    const m = materielDe(instrument, useAudio.getState().pistes[instrument].boucle)
    return choix ? choix(m, null) : m
  })
  if (present && !sourceMusique().morceau && !monte) setMonte(true)

  const refs = useMemo<RefsRobot>(() => ({}), [])
  const extras = useMemo<ExtrasChant>(() => ({ anneaux: [], aura: null }), [])
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const animateur = useMemo(() => new Animateur(instrument, choix), [instrument, id])
  // Boucle entendue (l'ancienne joue jusqu'à la mesure d'entrée de la nouvelle) : Rico et Sonny se
  // relaient quand le son change vraiment, pas dès qu'on choisit la boucle.
  const ecoute = useMemo(() => ({ courante: null as string | null, precedente: null as string | null }), [])
  const fichiers = modeleDe(id)
  const relais = useMemo<{ habillage: Habillage | null }>(() => ({ habillage: null }), [])
  const racine = useRef<THREE.Group>(null)
  const presentRef = useRef(piste)
  presentRef.current = piste

  useFrame((etat, dt) => {
    const h = horloge(etat.gl.info.render.frame)
    const src = sourceMusique()
    const plan = src.morceau
    let ici = plan ? presentA(plan, instrument, h.pas, src.morceauFini) : presentRef.current
    const info = src.infoPiste(instrument)
    if (partage && info) {
      if (info.boucle !== ecoute.courante) {
        ecoute.precedente = ecoute.courante
        ecoute.courante = info.boucle
      }
      const entendue = h.mesure < info.entree ? ecoute.precedente : ecoute.courante
      ici = ici && estLeSien(entendue ?? ecoute.courante)
    }
    if (!monte) {
      if (ici) setMonte(true)
      return
    }
    if (!racine.current) return
    const reste = animateur.image(dt, ici, info, h, refs, racine.current, src.effetVoix, instrument === 'chant' ? extras : undefined)
    // Modèle importé : il prend la pose que le metteur en scène vient de donner au robot en code.
    if (fichiers && relais.habillage) relais.habillage.recopier(refs)
    suivi[id] = { etat: animateur.etat, vivacite: animateur.vivacite, pose: animateur.pose, figure: animateur.figure, materiel: animateur.materiel ?? undefined }
    if (animateur.materiel && animateur.materiel !== materiel) setMateriel(animateur.materiel)
    if (!reste) setMonte(false)
  })

  if (!monte) {
    suivi[id] = { etat: 'absent', vivacite: 0, pose: {} }
    return null
  }
  const hauteurTete = (1.16 + def.tete[1] / 2) * def.gabarit[1]
  return (
    <group position={p} rotation={[0, ry, 0]}>
      <group ref={racine} scale={0.001}>
        {fichiers ? (
          <Suspense fallback={<Robot def={def} pose="joue" refs={refs} materiel={materiel} />}>
            <RobotModele def={def} refs={refs} materiel={materiel} fichiers={fichiers} relais={relais} />
          </Suspense>
        ) : (
          <Robot def={def} pose="joue" refs={refs} materiel={materiel} />
        )}
        {instrument === 'chant' && <EffetsChant couleur={def.c.neon} hauteur={hauteurTete} extras={extras} />}
      </group>
      {/* Petit contre-jour à la couleur du robot */}
      {contreJour && <pointLight position={[0, 1.6, -0.8]} color={def.c.neon} intensity={3} distance={2.5} decay={2} />}
    </group>
  )
}

/** Mémorisé : le groupe ne se reconstruit que si ses réglages changent. */
export const GroupeMusiciens = memo(function GroupeMusiciens({
  contreJour = true,
  matieresRiches = true,
}: {
  /** Petite lumière à la couleur de chaque robot, derrière lui (retirée en qualité basse). */
  contreJour?: boolean
  /** Vernis et velours sur ordinateur ; matières simples sur téléphone. */
  matieresRiches?: boolean
}) {
  return (
    <MatieresRiches.Provider value={matieresRiches}>
      {INSTRUMENTS.map((inst) => (
        <Musicien key={inst} instrument={inst} id={ROBOT_PAR_INSTRUMENT[inst]} contreJour={contreJour} />
      ))}
      <Musicien instrument="guitare" id="sonny" contreJour={contreJour} />
    </MatieresRiches.Provider>
  )
})
