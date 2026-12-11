// Phase 3 : le studio et ses musiciens animés en rythme.
// Choisir un musicien le fait entrer en scène avec une boucle ; Lecture lance la musique.
// (L'interface de création complète viendra à la phase 4 ; celle-ci sert à tester les animations.)
import { useEffect, useRef, useState } from 'react'
import { Studio } from '../scene/Studio'
import { DecorNeon } from '../scene/Decor'
import { GroupeMusiciens } from '../scene/Groupe'
import { NEONS, NEON_DEFAUT, ROBOT_PAR_INSTRUMENT, type NeonId } from '../scene/config'
import { ORDRE, qualiteInitiale, type NiveauQualite } from '../scene/qualite'
import { ROBOTS } from '../characters/robots'
import { INSTRUMENTS, NOMS_INSTRUMENTS, bouclesDe, type Instrument } from '../audio/catalogue'
import { EFFETS_VOIX } from '../audio/instruments'
import { useAudio } from '../audio/etat'
import { lireHorloge } from '../director/horloge'
import { Secours3D } from './Secours3D'

const NOMS_QUALITE: Record<NiveauQualite, string> = { haute: 'haute', moyenne: 'moyenne', basse: 'basse' }
const robotDe = (inst: Instrument) => ROBOTS.find((r) => r.id === ROBOT_PAR_INSTRUMENT[inst])!

function useIps() {
  const [ips, setIps] = useState<number | null>(null)
  useEffect(() => {
    const id = setInterval(() => setIps((window as unknown as { __rendu?: { ips: number } }).__rendu?.ips ?? null), 1000)
    return () => clearInterval(id)
  }, [])
  return ips
}
function Ips() {
  return <b>{useIps() ?? '–'} i/s</b>
}

/** Temps de la mesure et numéro de mesure, lus sur l'horloge audible. */
function Pulsation() {
  const [h, setH] = useState(lireHorloge())
  useEffect(() => {
    let id = 0
    const boucle = () => {
      const n = lireHorloge()
      setH((a) => (a.enLecture === n.enLecture && Math.floor(a.temps) === Math.floor(n.temps) ? a : n))
      id = requestAnimationFrame(boucle)
    }
    id = requestAnimationFrame(boucle)
    return () => cancelAnimationFrame(id)
  }, [])
  const temps = Math.floor(h.temps) % 4
  return (
    <div className="pulsation" aria-hidden>
      {[0, 1, 2, 3].map((t) => (
        <i key={t} className={h.enLecture && temps === t ? 'actif' : ''} />
      ))}
      <span>{h.enLecture ? `Mesure ${h.mesure + 1}` : '100 BPM'}</span>
    </div>
  )
}

/** Boucles, coupure et effets de voix du musicien sélectionné. */
function Panneau({ inst, fermer }: { inst: Instrument; fermer: () => void }) {
  const piste = useAudio((e) => e.pistes[inst])
  const effet = useAudio((e) => e.effetVoix)
  const { choisirBoucle, basculerCoupe, choisirEffetVoix } = useAudio.getState()
  const robot = robotDe(inst)
  return (
    <section className="panneau-studio" style={{ ['--c' as string]: robot.c.neon }}>
      <header>
        <h2>
          {NOMS_INSTRUMENTS[inst]} <em>· {robot.nom}</em>
        </h2>
        <button className={'mini' + (piste.coupe ? ' actif' : '')} onClick={() => basculerCoupe(inst)}>
          {piste.coupe ? 'Rétablir' : 'Couper'}
        </button>
        <button
          className="mini"
          onClick={() => {
            choisirBoucle(inst, null)
            fermer()
          }}
        >
          Retirer
        </button>
      </header>
      <div className="defilant">
        {bouclesDe(inst).map((b) => (
          <button key={b.id} className={'boucle' + (piste.boucle === b.id ? ' active' : '')} onClick={() => choisirBoucle(inst, b.id)}>
            {b.nom}
          </button>
        ))}
      </div>
      {inst === 'chant' && (
        <div className="defilant">
          {EFFETS_VOIX.map((e) => (
            <button key={e.id} className={'effet' + (effet === e.id ? ' active' : '')} onClick={() => choisirEffetVoix(e.id)}>
              {e.nom}
            </button>
          ))}
        </div>
      )}
    </section>
  )
}

export function PageStudio() {
  const [neon, setNeon] = useState<NeonId>(NEON_DEFAUT)
  const [qualite, setQualite] = useState<NiveauQualite>(qualiteInitiale)
  const [auto, setAuto] = useState(false)
  const [selection, setSelection] = useState<Instrument | null>(null)
  const pistes = useAudio((e) => e.pistes)
  const enLecture = useAudio((e) => e.enLecture)
  const { lancer, arreter, choisirBoucle } = useAudio.getState()
  const hex = NEONS[neon].hex

  // Le groupe est cadré entre l'en-tête et les commandes : il reste visible, panneau ouvert ou non.
  const haut = useRef<HTMLElement>(null)
  const bas = useRef<HTMLElement>(null)
  const [marges, setMarges] = useState({ haut: 0, bas: 0 })
  useEffect(() => {
    const mesurer = () => setMarges({ haut: haut.current?.offsetHeight ?? 0, bas: bas.current?.offsetHeight ?? 0 })
    const ro = new ResizeObserver(mesurer)
    if (haut.current) ro.observe(haut.current)
    if (bas.current) ro.observe(bas.current)
    return () => ro.disconnect()
  }, [])

  // Les ombres de contact figées (téléphone) sont recalculées une fois les entrées et sorties terminées.
  const presents = INSTRUMENTS.filter((i) => pistes[i].boucle).join()
  const [cleOmbres, setCleOmbres] = useState(presents)
  useEffect(() => {
    const id = setTimeout(() => setCleOmbres(presents), 900)
    return () => clearTimeout(id)
  }, [presents])

  // Pas de baisse automatique si la qualité est imposée dans l'adresse (?qualite=…, utile pour les captures).
  const ralentissement = () =>
    !new URLSearchParams(location.search).has('qualite') &&
    setQualite((q) => {
      const suivante = ORDRE[Math.min(ORDRE.indexOf(q) + 1, ORDRE.length - 1)]
      if (suivante !== q) setAuto(true)
      return suivante
    })
  const qualiteSuivante = () => {
    setAuto(false)
    setQualite((q) => ORDRE[(ORDRE.indexOf(q) + 1) % ORDRE.length])
  }
  const toucherMusicien = (inst: Instrument) => {
    // Un musicien absent entre en scène avec sa première boucle.
    if (!pistes[inst].boucle) choisirBoucle(inst, bouclesDe(inst)[0].id)
    setSelection((s) => (s === inst && pistes[inst].boucle ? null : inst))
  }

  return (
    <div className="page-studio" style={{ ['--neon' as string]: hex }}>
      <div className="zone-scene">
        <Secours3D>
          <Studio qualite={qualite} surRalentissement={ralentissement} cleOmbres={cleOmbres} marges={marges}>
            <DecorNeon neon={hex} />
            <GroupeMusiciens contreJour={qualite !== 'basse'} matieresRiches={qualite === 'haute'} />
          </Studio>
        </Secours3D>
      </div>

      <header className="studio-haut" ref={haut}>
        <div>
          <p className="surtitre">STUDIO · PHASE 3</p>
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

      <footer className="studio-bas" ref={bas}>
        {selection && pistes[selection].boucle && <Panneau inst={selection} fermer={() => setSelection(null)} />}
        <div className="choix-robots">
          {INSTRUMENTS.map((inst) => {
            const def = robotDe(inst)
            const present = !!pistes[inst].boucle
            return (
              <button
                key={inst}
                className={'choix-robot' + (present ? ' present' : '') + (selection === inst ? ' choisi' : '')}
                style={{ ['--c' as string]: def.c.neon }}
                aria-pressed={present}
                onClick={() => toucherMusicien(inst)}
              >
                <i />
                <span>{def.nom}</span>
                <small>{def.role}</small>
              </button>
            )
          })}
        </div>
        <div className="barre-lecture">
          <button className="bouton-lecture" onClick={() => (enLecture ? arreter() : lancer())}>
            {enLecture ? 'Arrêter' : 'Lecture'}
          </button>
          <Pulsation />
          <button className="qualite" onClick={qualiteSuivante} title="Changer la qualité du rendu">
            Qualité {NOMS_QUALITE[qualite]}
            {auto && ' (auto)'}
            <Ips />
          </button>
        </div>
      </footer>
    </div>
  )
}
