// Partage : aperçu du clip terminé, durée, boutons Partager et Télécharger.
import { ImageClip } from './Clip'
import { NEONS, NUIT } from '../theme'
import { IconeLecture, IconePartager, IconeTelecharger, IconeRetour } from '../ui/Icones'

export function PagePartage() {
  return (
    <div className="ecran nuit partage" style={{ background: NUIT, ['--neon' as string]: NEONS.ambre.hex }}>
      <header className="partage-haut">
        <button className="rond petit" aria-label="Retour"><IconeRetour /></button>
        <p>Ton clip est prêt</p>
        <span style={{ width: 46 }} />
      </header>

      <div className="apercu">
        <ImageClip plan={0} signature={false} />
        <div className="lecture"><IconeLecture /></div>
        <span className="duree">1:02</span>
      </div>

      <footer className="partage-bas">
        <button className="bouton neon large"><IconePartager />Partager</button>
        <button className="bouton contour large"><IconeTelecharger />Télécharger</button>
      </footer>
    </div>
  )
}
