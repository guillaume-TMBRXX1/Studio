// Studio complet : les 5 robots jouent, la batterie est sélectionnée, choix des boucles.
import { SceneStudio } from '../three/Studio'
import { GroupeRobots, DecorNeon } from '../three/Scene'
import { NEONS, NUIT, type NeonId } from '../theme'
import { INSTRUMENTS, IconeRetour, IconeDes } from '../ui/Icones'
import { SelecteurNeon } from './StudioVide'

const ACTIF: NeonId = 'bleu'
const NEON = NEONS[ACTIF].hex

const BOUCLES = [
  'Groove du dimanche',
  'Pluie fine',
  'Cœur battant',
  'Marche lente',
  'Petit galop',
  'Ressac',
  'Tambour de ville',
  'Nuit claire',
  'Pas chassés',
  'Grand air',
]

export function PageStudioComplet() {
  return (
    <div className="ecran nuit" style={{ background: NUIT, ['--neon' as string]: NEON }}>
      <div className="zone-scene">
        <SceneStudio couleur={NUIT} refletForce={0.6} camera={{ position: [0, 4.9, 11.8], cible: [0, 0.65, -0.4], fov: 39 }}>
          <DecorNeon neon={NEON} />
          <GroupeRobots neon={NEON} selection="pogo" />
        </SceneStudio>
      </div>

      <header className="barre-haut">
        <button className="rond petit" aria-label="Retour"><IconeRetour /></button>
        <SelecteurNeon actif={ACTIF} />
      </header>

      <div className="rangee-instruments flottante">
        {INSTRUMENTS.map(({ id, nom, Icone }) => (
          <div key={id} className="instrument">
            <button className={'rond' + (id === 'batterie' ? ' actif' : '')}><Icone /></button>
            <span>{nom}</span>
          </div>
        ))}
      </div>

      <section className="panneau">
        <div className="panneau-titre">
          <div>
            <h2>Batterie <em>· Pogo</em></h2>
            <p>Choisis une boucle</p>
          </div>
          <button className="bouton contour petit"><IconeDes />Surprends-moi</button>
        </div>
        <div className="boucles">
          {BOUCLES.map((b, i) => (
            <button key={b} className={'boucle' + (i === 0 ? ' active' : '')}>
              {i === 0 && <span className="point" />}
              {b}
            </button>
          ))}
        </div>
        <button className="bouton neon large generer">Générer le clip</button>
      </section>
    </div>
  )
}
