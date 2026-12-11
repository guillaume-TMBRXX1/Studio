// Le groupe : chaque robot présent est placé à sa place du demi-cercle, tourné vers la caméra.
import { memo } from 'react'
import { MatieresRiches, Robot, ROBOTS, type PoseRobot } from '../characters/robots'
import { PLACES, type IdRobot } from './config'

export const TOUS: IdRobot[] = ['pogo', 'brutus', 'nebule', 'pixel', 'mellow']

/** Mémorisé : le groupe ne se reconstruit (et ne se refusionne) que si ses réglages changent. */
export const GroupeRobots = memo(function GroupeRobots({
  membres = TOUS,
  pose = 'joue',
  contreJour = true,
  matieresRiches = true,
}: {
  membres?: IdRobot[]
  pose?: PoseRobot
  /** Petite lumière à la couleur de chaque robot, derrière lui (retirée en qualité basse). */
  contreJour?: boolean
  /** Vernis et velours sur ordinateur ; matières simples sur téléphone. */
  matieresRiches?: boolean
}) {
  return (
    <MatieresRiches.Provider value={matieresRiches}>
      {membres.map((id) => {
        const def = ROBOTS.find((r) => r.id === id)!
        const { p, ry } = PLACES[id]
        return (
          <group key={id} position={p} rotation={[0, ry, 0]}>
            <Robot def={def} pose={pose} />
            {contreJour && <pointLight position={[0, 1.6, -0.8]} color={def.c.neon} intensity={3} distance={2.5} decay={2} />}
          </group>
        )
      })}
    </MatieresRiches.Provider>
  )
})
