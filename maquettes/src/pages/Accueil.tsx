// Accueil mobile : le groupe qui joue sur fond pêche, titre, accroche, un seul bouton.
import { SceneStudio } from '../three/Studio'
import { Groupe } from '../three/Groupe'
import { STUDIOS } from '../theme'

const FOND = STUDIOS.peche.hex

export function PageAccueil() {
  return (
    <div className="ecran" style={{ background: FOND }}>
      {/* La scène occupe le haut de l'écran ; le fil du micro monte librement hors du cadre. */}
      <div className="accueil-scene">
        <SceneStudio couleur={FOND} camera={{ position: [0, 3.4, 15.5], cible: [0, 0.85, -0.2], fov: 31 }}>
          <Groupe studio={FOND} />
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
        <button className="bouton plein-encre large">Créer mon clip</button>
        <p className="mention">Un clip d’une minute, prêt à partager.</p>
      </footer>
    </div>
  )
}
