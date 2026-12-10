// Studio complet : les 5 musiciens jouent, la batterie est sélectionnée, choix des boucles.
import { SceneStudio } from '../three/Studio'
import { Groupe } from '../three/Groupe'
import { STUDIOS, type StudioId } from '../theme'
import { INSTRUMENTS, IconeRetour, IconeDes } from '../ui/Icones'
import { SelecteurCouleur } from './StudioVide'

const ACTIF: StudioId = 'bleu'
const FOND = STUDIOS[ACTIF].hex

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
    <div className="ecran" style={{ background: FOND }}>
      <div className="zone-scene">
        <SceneStudio
          couleur={FOND}
          camera={{ position: [0, 4.4, 12.6], cible: [0, 0.6, -0.3], fov: 37 }}
        >
          <Groupe studio={FOND} selection="batterie" />
        </SceneStudio>
      </div>

      <header className="barre-haut">
        <button className="rond petit" aria-label="Retour"><IconeRetour /></button>
        <SelecteurCouleur actif={ACTIF} />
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
            <h2>Batterie</h2>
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
        <button className="bouton plein-encre large generer">Générer le clip</button>
      </section>
    </div>
  )
}
