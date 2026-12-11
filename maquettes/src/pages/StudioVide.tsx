// Studio vide : scène de nuit, un pied de micro qui attend, couleur des néons en haut, instruments en bas.
import { SceneStudio } from '../three/Studio'
import { DecorNeon } from '../three/Scene'
import { MicroSeul } from '../three/Robots'
import { NEONS, NUIT, type NeonId } from '../theme'
import { INSTRUMENTS, IconeRetour } from '../ui/Icones'

const ACTIF: NeonId = 'bleu'
const NEON = NEONS[ACTIF].hex

/** Choix de la couleur des néons du studio. */
export function SelecteurNeon({ actif }: { actif: NeonId }) {
  return (
    <div className="pastilles" aria-label="Couleur des néons">
      {(Object.keys(NEONS) as NeonId[]).map((id) => (
        <span key={id} className={'pastille' + (id === actif ? ' active' : '')} style={{ background: NEONS[id].hex }} title={NEONS[id].nom} />
      ))}
    </div>
  )
}

export function PageStudioVide() {
  return (
    <div className="ecran nuit" style={{ background: NUIT, ['--neon' as string]: NEON }}>
      <SceneStudio className="plein" couleur={NUIT} refletForce={0.6} camera={{ position: [0, 1.9, 7.4], cible: [0, 1.15, 0], fov: 42 }}>
        <DecorNeon neon={NEON} rayon={3.6} devant={2.2} />
        <MicroSeul neon={NEON} />
      </SceneStudio>

      <header className="barre-haut">
        <button className="rond petit" aria-label="Retour"><IconeRetour /></button>
        <SelecteurNeon actif={ACTIF} />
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
