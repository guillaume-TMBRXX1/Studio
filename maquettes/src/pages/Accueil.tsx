// Accueil mobile : le groupe de robots joue sur scène de nuit, titre, accroche, un seul bouton.
import { SceneStudio } from '../three/Studio'
import { GroupeRobots, DecorNeon } from '../three/Scene'
import { NEONS, NUIT } from '../theme'

const NEON = NEONS.ambre.hex

export function PageAccueil() {
  return (
    <div className="ecran nuit" style={{ background: NUIT, ['--neon' as string]: NEON }}>
      <div className="accueil-scene">
        <SceneStudio couleur={NUIT} refletForce={0.6} camera={{ position: [0, 4.6, 13.6], cible: [0, 1.25, -0.5], fov: 33 }}>
          <DecorNeon neon={NEON} />
          <GroupeRobots neon={NEON} />
        </SceneStudio>
      </div>

      <section className="accueil-texte">
        <h1 className="titre-studio">STUDIO</h1>
        <p className="accroche">
          Compose un morceau en quelques gestes.
          <br />
          Ton groupe le joue, la caméra filme.
        </p>
      </section>

      <footer className="accueil-bas">
        <button className="bouton neon large">Créer mon clip</button>
        <p className="mention">Un clip d’une minute, prêt à partager.</p>
      </footer>
    </div>
  )
}
