// Phase 2 : le studio de nuit et les 5 robots en plan fixe.
// Choix de la couleur des néons, présence de chaque robot, qualité du rendu (avec mesure de fluidité).
import { useEffect, useState } from 'react'
import { Studio } from '../scene/Studio'
import { DecorNeon } from '../scene/Decor'
import { GroupeRobots, TOUS } from '../scene/Groupe'
import { NEONS, NEON_DEFAUT, type IdRobot, type NeonId } from '../scene/config'
import { ORDRE, qualiteInitiale, type NiveauQualite } from '../scene/qualite'
import { ROBOTS } from '../characters/robots'
import { Secours3D } from './Secours3D'

const NOMS_QUALITE: Record<NiveauQualite, string> = { haute: 'Haute', moyenne: 'Moyenne', basse: 'Basse' }

/** Lit périodiquement la mesure de fluidité écrite par la scène (composant isolé : seul lui se redessine). */
function Ips() {
  return <b>{useIps() ?? '–'} i/s</b>
}
function useIps() {
  const [ips, setIps] = useState<number | null>(null)
  useEffect(() => {
    const id = setInterval(() => setIps((window as unknown as { __rendu?: { ips: number } }).__rendu?.ips ?? null), 1000)
    return () => clearInterval(id)
  }, [])
  return ips
}

export function PageStudio() {
  const [neon, setNeon] = useState<NeonId>(NEON_DEFAUT)
  const [membres, setMembres] = useState<IdRobot[]>(TOUS)
  const [qualite, setQualite] = useState<NiveauQualite>(qualiteInitiale)
  const [auto, setAuto] = useState(false)
  const hex = NEONS[neon].hex

  const basculer = (id: IdRobot) => setMembres((m) => (m.includes(id) ? m.filter((x) => x !== id) : TOUS.filter((x) => x === id || m.includes(x))))
  // Baisse automatique d'un cran quand l'appareil peine (jamais de remontée automatique, pour éviter les va-et-vient).
  const ralentissement = () =>
    setQualite((q) => {
      const suivante = ORDRE[Math.min(ORDRE.indexOf(q) + 1, ORDRE.length - 1)]
      if (suivante !== q) setAuto(true)
      return suivante
    })
  const qualiteSuivante = () => {
    setAuto(false)
    setQualite((q) => ORDRE[(ORDRE.indexOf(q) + 1) % ORDRE.length])
  }

  return (
    <div className="page-studio" style={{ ['--neon' as string]: hex }}>
      <div className="zone-scene">
        <Secours3D>
        <Studio qualite={qualite} surRalentissement={ralentissement} cleOmbres={membres.join()}>
          <DecorNeon neon={hex} />
          <GroupeRobots membres={membres} contreJour={qualite !== 'basse'} matieresRiches={qualite === 'haute'} />
        </Studio>
        </Secours3D>
      </div>

      <header className="studio-haut">
        <div>
          <p className="surtitre">STUDIO · PHASE 2</p>
          <a className="lien-discret" href="#audio">Banc audio →</a>
        </div>
        <div className="pastilles-neon" role="radiogroup" aria-label="Couleur des néons">
          {(Object.keys(NEONS) as NeonId[]).map((id) => (
            <button
              key={id}
              role="radio"
              aria-checked={neon === id}
              aria-label={NEONS[id].nom}
              title={NEONS[id].nom}
              className={'pastille-neon' + (neon === id ? ' active' : '')}
              style={{ ['--c' as string]: NEONS[id].hex }}
              onClick={() => setNeon(id)}
            />
          ))}
        </div>
      </header>

      <footer className="studio-bas">
        <div className="choix-robots">
          {TOUS.map((id) => {
            const def = ROBOTS.find((r) => r.id === id)!
            const present = membres.includes(id)
            return (
              <button
                key={id}
                className={'choix-robot' + (present ? ' present' : '')}
                style={{ ['--c' as string]: def.c.neon }}
                aria-pressed={present}
                onClick={() => basculer(id)}
              >
                <i />
                <span>{def.nom}</span>
                <small>{def.role}</small>
              </button>
            )
          })}
        </div>
        <button className="qualite" onClick={qualiteSuivante} title="Changer la qualité du rendu">
          Qualité {NOMS_QUALITE[qualite].toLowerCase()}
          {auto && ' (auto)'}
          <Ips />
        </button>
      </footer>
    </div>
  )
}
