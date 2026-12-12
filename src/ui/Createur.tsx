// Phase 4 : l'interface de création.
// Parcours : couleur des néons → toucher un instrument (le musicien entre et joue tout de suite)
// → choisir sa boucle parmi 10 → écouter → générer le clip. « Surprends-moi » compose un mélange entier.
import { useEffect, useRef, useState } from 'react'
import { Studio, type Marges } from '../scene/Studio'
import { DecorNeon } from '../scene/Decor'
import { GroupeMusiciens } from '../scene/Groupe'
import { NEONS, ROBOT_PAR_INSTRUMENT, type NeonId } from '../scene/config'
import { ORDRE, qualiteInitiale, type NiveauQualite } from '../scene/qualite'
import { ROBOTS } from '../characters/robots'
import { INSTRUMENTS, NOMS_INSTRUMENTS, bouclesDe, type Instrument } from '../audio/catalogue'
import { EFFETS_VOIX } from '../audio/instruments'
import { useAudio } from '../audio/etat'
import { moteur } from '../audio/moteur'
import { surprendre } from '../director/surprise'
import { useStudio } from './etatStudio'
import { Secours3D } from './Secours3D'
import { INSTRUMENTS as ICONES, IconeDes, IconeLecture, IconePause, IconeSon, IconeSortie, IconeSourdine } from './Icones'

const robotDe = (inst: Instrument) => ROBOTS.find((r) => r.id === ROBOT_PAR_INSTRUMENT[inst])!
const DIAGNOSTIC = new URLSearchParams(location.search).has('diag')

/** Bouton rond Écouter / Pause, en haut à gauche. */
function BoutonEcoute() {
  const enLecture = useAudio((e) => e.enLecture)
  const vide = useAudio((e) => INSTRUMENTS.every((i) => !e.pistes[i].boucle))
  const { lancer, arreter } = useAudio.getState()
  return (
    <button
      className="rond petit"
      aria-label={enLecture ? 'Mettre en pause' : 'Écouter'}
      title={enLecture ? 'Pause' : 'Écouter'}
      disabled={vide}
      onClick={() => (enLecture ? arreter() : lancer())}
    >
      {enLecture ? <IconePause /> : <IconeLecture />}
    </button>
  )
}

function SelecteurNeon() {
  const neon = useStudio((e) => e.neon)
  const choisir = useStudio((e) => e.choisirNeon)
  return (
    <div className="pastilles-neon" role="radiogroup" aria-label="Couleur des néons">
      {(Object.keys(NEONS) as NeonId[]).map((id) => (
        <button
          key={id}
          role="radio"
          aria-checked={neon === id}
          aria-label={`Néons ${NEONS[id].nom.toLowerCase()}`}
          title={NEONS[id].nom}
          className={'pastille-neon' + (neon === id ? ' active' : '')}
          style={{ ['--c' as string]: NEONS[id].hex }}
          onClick={() => choisir(id)}
        />
      ))}
    </div>
  )
}

/** Les cinq instruments. Un instrument présent porte un anneau qui s'allume au rythme de sa piste. */
function RangeeInstruments() {
  const pistes = useAudio((e) => e.pistes)
  const selection = useStudio((e) => e.selection)
  const selectionner = useStudio((e) => e.selectionner)
  const ajouter = useAudio((e) => e.ajouterInstrument)
  const boutons = useRef<Partial<Record<Instrument, HTMLButtonElement | null>>>({})
  // Lueur proportionnelle au niveau sonore, mise à jour sans redessiner React.
  useEffect(() => {
    let id = 0
    const boucle = () => {
      for (const inst of INSTRUMENTS) boutons.current[inst]?.style.setProperty('--niveau', moteur.niveau(inst).toFixed(2))
      id = requestAnimationFrame(boucle)
    }
    id = requestAnimationFrame(boucle)
    return () => cancelAnimationFrame(id)
  }, [])
  const toucher = (inst: Instrument) => {
    if (!pistes[inst].boucle) {
      ajouter(inst)
      selectionner(inst)
    } else selectionner(selection === inst ? null : inst)
  }
  return (
    <div className="rangee-instruments">
      {ICONES.map(({ id, nom, Icone }) => {
        const present = !!pistes[id].boucle
        return (
          <div key={id} className="instrument">
            <button
              ref={(b) => void (boutons.current[id] = b)}
              className={'rond' + (present ? ' present' : '') + (selection === id ? ' actif' : '') + (pistes[id].coupe ? ' coupe' : '')}
              aria-pressed={present}
              aria-label={`${nom}${present ? ` (${robotDe(id).nom} joue)` : ''}`}
              onClick={() => toucher(id)}
            >
              <Icone />
            </button>
            <span>{nom}</span>
          </div>
        )
      })}
    </div>
  )
}

function BoutonSurprise() {
  const appliquer = useAudio((e) => e.appliquerMelange)
  const selectionner = useStudio((e) => e.selectionner)
  return (
    <button
      className="bouton contour surprise"
      onClick={() => {
        const actuel = Object.fromEntries(INSTRUMENTS.map((i) => [i, useAudio.getState().pistes[i].boucle]))
        appliquer(surprendre(actuel))
        selectionner(null)
      }}
    >
      <IconeDes />
      Surprends-moi
    </button>
  )
}

/** Panneau du musicien sélectionné : ses 10 boucles, couper, faire sortir, effet de voix. */
function PanneauMusicien({ inst }: { inst: Instrument }) {
  const piste = useAudio((e) => e.pistes[inst])
  const effet = useAudio((e) => e.effetVoix)
  const { choisirBoucle, basculerCoupe, choisirEffetVoix } = useAudio.getState()
  const selectionner = useStudio((e) => e.selectionner)
  const robot = robotDe(inst)
  return (
    <>
      <div className="panneau-titre">
        <div>
          <h2>
            {NOMS_INSTRUMENTS[inst]} <em>· {robot.nom}</em>
          </h2>
          <p>Choisis une boucle</p>
        </div>
        <div className="actions-musicien">
          <button className="rond petit" aria-label={piste.coupe ? 'Remettre le son' : 'Couper le son'} title={piste.coupe ? 'Remettre le son' : 'Couper le son'} aria-pressed={piste.coupe} onClick={() => basculerCoupe(inst)}>
            {piste.coupe ? <IconeSon /> : <IconeSourdine />}
          </button>
          <button
            className="rond petit"
            aria-label={`Faire sortir ${robot.nom}`}
            title={`Faire sortir ${robot.nom}`}
            onClick={() => {
              choisirBoucle(inst, null)
              selectionner(null)
            }}
          >
            <IconeSortie />
          </button>
        </div>
      </div>
      <div className="boucles defilant" role="radiogroup" aria-label={`Boucles de ${NOMS_INSTRUMENTS[inst].toLowerCase()}`}>
        {bouclesDe(inst).map((b) => (
          <button key={b.id} role="radio" aria-checked={piste.boucle === b.id} className={'boucle' + (piste.boucle === b.id ? ' active' : '')} onClick={() => choisirBoucle(inst, b.id)}>
            {piste.boucle === b.id && <span className="point" />}
            {b.nom}
          </button>
        ))}
      </div>
      {inst === 'chant' && (
        <div className="effets-voix">
          <p>Effet de voix</p>
          <div className="defilant">
            {EFFETS_VOIX.map((e) => (
              <button key={e.id} className={'effet' + (effet === e.id ? ' active' : '')} aria-pressed={effet === e.id} onClick={() => choisirEffetVoix(e.id)}>
                {e.nom}
              </button>
            ))}
          </div>
        </div>
      )}
    </>
  )
}

/** Fenêtre affichée par « Générer le clip » tant que les phases 5 à 7 ne sont pas faites. */
function AvisClip({ fermer }: { fermer: () => void }) {
  // On lit les pistes puis on calcule : un sélecteur qui renverrait un nouveau tableau à chaque lecture
  // ferait boucler Zustand.
  const pistes = useAudio((e) => e.pistes)
  const noms = INSTRUMENTS.filter((i) => pistes[i].boucle).map((i) => robotDe(i).nom)
  return (
    <div className="voile" role="dialog" aria-modal="true" aria-labelledby="avis-titre" onClick={fermer}>
      <div className="avis" onClick={(e) => e.stopPropagation()}>
        <h2 id="avis-titre">Ton mélange est prêt</h2>
        <p>
          {noms.length > 1 ? `${noms.slice(0, -1).join(', ')} et ${noms[noms.length - 1]} jouent ensemble.` : `${noms[0]} joue.`} La fabrication du clip (morceau d'une minute, caméra, export vidéo) arrive aux prochaines étapes du prototype.
        </p>
        <button className="bouton neon large" onClick={fermer} autoFocus>
          Continuer à composer
        </button>
      </div>
    </div>
  )
}

function Diagnostic({ qualite, auto, changer }: { qualite: NiveauQualite; auto: boolean; changer: () => void }) {
  const [ips, setIps] = useState<number | null>(null)
  useEffect(() => {
    const id = setInterval(() => setIps((window as unknown as { __rendu?: { ips: number } }).__rendu?.ips ?? null), 1000)
    return () => clearInterval(id)
  }, [])
  return (
    <button className="qualite diagnostic" onClick={changer}>
      Qualité {qualite}
      {auto && ' (auto)'} <b>{ips ?? '–'} i/s</b>
    </button>
  )
}

export function Createur() {
  const neon = useStudio((e) => e.neon)
  const selection = useStudio((e) => e.selection)
  const pistes = useAudio((e) => e.pistes)
  const hex = NEONS[neon].hex
  const [qualite, setQualite] = useState<NiveauQualite>(qualiteInitiale)
  const [auto, setAuto] = useState(false)
  const [avis, setAvis] = useState(false)
  const vide = INSTRUMENTS.every((i) => !pistes[i].boucle)

  // Baisse automatique de qualité si l'appareil peine (sauf qualité imposée dans l'adresse).
  const ralentissement = () =>
    !new URLSearchParams(location.search).has('qualite') &&
    setQualite((q) => {
      const suivante = ORDRE[Math.min(ORDRE.indexOf(q) + 1, ORDRE.length - 1)]
      if (suivante !== q) setAuto(true)
      return suivante
    })

  // Le groupe est cadré entre la barre du haut et la rangée d'instruments.
  const haut = useRef<HTMLElement>(null)
  const bas = useRef<HTMLDivElement>(null)
  const [marges, setMarges] = useState<Marges>({ haut: 0, bas: 0 })
  useEffect(() => {
    const mesurer = () => {
      const h = haut.current?.getBoundingClientRect()
      const b = bas.current?.getBoundingClientRect()
      setMarges({ haut: h ? h.bottom : 0, bas: b ? window.innerHeight - b.top : 0 })
    }
    const ro = new ResizeObserver(mesurer)
    if (haut.current) ro.observe(haut.current)
    if (bas.current) ro.observe(bas.current)
    addEventListener('resize', mesurer)
    return () => {
      ro.disconnect()
      removeEventListener('resize', mesurer)
    }
  }, [])

  // Ombres de contact figées (téléphone) : recalculées une fois les entrées et sorties terminées.
  const presents = INSTRUMENTS.filter((i) => pistes[i].boucle).join()
  const [cleOmbres, setCleOmbres] = useState(presents)
  useEffect(() => {
    const id = setTimeout(() => setCleOmbres(presents), 900)
    return () => clearTimeout(id)
  }, [presents])

  const panneauMusicien = selection && pistes[selection].boucle ? selection : null
  return (
    <div className="createur" style={{ ['--neon' as string]: hex }}>
      <div className="zone-scene">
        <Secours3D>
          <Studio qualite={qualite} surRalentissement={ralentissement} cleOmbres={cleOmbres} marges={marges}>
            <DecorNeon neon={hex} />
            <GroupeMusiciens contreJour={qualite !== 'basse'} matieresRiches={qualite === 'haute'} />
          </Studio>
        </Secours3D>
      </div>

      <header className="barre-haut" ref={haut}>
        <BoutonEcoute />
        <SelecteurNeon />
      </header>

      <div className="bas-createur" ref={bas}>
        <RangeeInstruments />
        <section className={'panneau' + (panneauMusicien === 'chant' ? ' panneau-chant' : '')} aria-live="polite">
          {panneauMusicien ? (
            <PanneauMusicien inst={panneauMusicien} />
          ) : (
            <div className="panneau-accueil">
              <p className="consigne">{vide ? 'Choisis un instrument pour faire entrer un musicien.' : 'Touche un instrument pour changer sa boucle, ou ajoute un musicien.'}</p>
            </div>
          )}
          <div className="rangee-finale">
            <BoutonSurprise />
            <button className="bouton neon generer" disabled={vide} onClick={() => setAvis(true)}>
              Générer le clip
            </button>
          </div>
        </section>
      </div>

      {DIAGNOSTIC && <Diagnostic qualite={qualite} auto={auto} changer={() => (setAuto(false), setQualite((q) => ORDRE[(ORDRE.indexOf(q) + 1) % ORDRE.length]))} />}
      {avis && <AvisClip fermer={() => setAvis(false)} />}
    </div>
  )
}
