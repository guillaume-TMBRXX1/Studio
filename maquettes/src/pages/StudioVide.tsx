// Studio vide : fond bleu, le micro seul, couleurs en haut, instruments en bas.
import { SceneStudio } from '../three/Studio'
import { MICRO_LOCAL } from '../three/Groupe'
import { Micro } from '../three/Instruments'
import { STUDIOS, type StudioId } from '../theme'
import { INSTRUMENTS, IconeRetour } from '../ui/Icones'

const ACTIF: StudioId = 'bleu'
const FOND = STUDIOS[ACTIF].hex

export function SelecteurCouleur({ actif }: { actif: StudioId }) {
  return (
    <div className="pastilles" aria-label="Couleur du studio">
      {(Object.keys(STUDIOS) as StudioId[]).map((id) => (
        <span key={id} className={'pastille' + (id === actif ? ' active' : '')} style={{ background: STUDIOS[id].hex }} title={STUDIOS[id].nom} />
      ))}
    </div>
  )
}

export function PageStudioVide() {
  return (
    <div className="ecran" style={{ background: FOND }}>
      <SceneStudio
        className="plein"
        couleur={FOND}
        camera={{ position: [0, 1.7, 6.2], cible: [0, 1.35, 0], fov: 40 }}
      >
        {/* Seul le micro attend, au centre de la pièce */}
        <group position={[0, MICRO_LOCAL[1] - 0.35, 0]}>
          <Micro studio={FOND} />
        </group>
      </SceneStudio>

      <header className="barre-haut">
        <button className="rond petit" aria-label="Retour"><IconeRetour /></button>
        <SelecteurCouleur actif={ACTIF} />
      </header>

      <footer className="studio-bas">
        <p className="consigne">Choisis un instrument pour faire entrer un musicien.</p>
        <div className="rangee-instruments">
          {INSTRUMENTS.map(({ id, nom, Icone }) => (
            <div key={id} className="instrument">
              <button className="rond"><Icone /></button>
              <span>{nom}</span>
            </div>
          ))}
        </div>
      </footer>
    </div>
  )
}
