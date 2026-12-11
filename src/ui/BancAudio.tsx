// Phase 1 — banc d'essai du moteur audio : lecture, boucle par piste, coupure, volume,
// niveau en temps réel, effets de voix. Sera remplacé par l'interface de création (phase 4).
import { useEffect, useRef, useState } from 'react'
import { useAudio } from '../audio/etat'
import { moteur } from '../audio/moteur'
import { INSTRUMENTS, NOMS_INSTRUMENTS, bouclesDe, type Instrument } from '../audio/catalogue'
import { EFFETS_VOIX } from '../audio/instruments'
import * as catalogue from '../audio/catalogue'
import { rendreBoucle } from '../audio/verif'

// Accès pour les tests automatisés (scripts/test-audio.mjs).
;(window as unknown as Record<string, unknown>).__studio = { moteur, useAudio, catalogue, rendreBoucle }

const ACCORDS = ['Am', 'F', 'C', 'G']

/** Barre de niveau mise à jour à chaque image, sans re-rendu React. */
function Niveau({ inst }: { inst: Instrument }) {
  const ref = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    let id = 0
    const boucle = () => {
      if (ref.current) ref.current.style.transform = `scaleX(${moteur.niveau(inst).toFixed(3)})`
      id = requestAnimationFrame(boucle)
    }
    boucle()
    return () => cancelAnimationFrame(id)
  }, [inst])
  return (
    <div className="niveau">
      <span ref={ref} />
    </div>
  )
}

function Position() {
  const enLecture = useAudio((e) => e.enLecture)
  const [pos, setPos] = useState({ mesure: 0, mesureGrille: 0, temps: 0 })
  useEffect(() => {
    let id = 0
    const boucle = () => {
      if (moteur.enLecture) setPos(moteur.position())
      id = requestAnimationFrame(boucle)
    }
    boucle()
    return () => cancelAnimationFrame(id)
  }, [])
  return (
    <div className="position" aria-live="off">
      <div className="accords">
        {ACCORDS.map((a, i) => (
          <span key={a} className={enLecture && pos.mesureGrille === i ? 'actif' : ''}>{a}</span>
        ))}
      </div>
      <div className="temps">
        {[0, 1, 2, 3].map((t) => (
          <i key={t} className={enLecture && pos.temps === t ? 'actif' : ''} />
        ))}
      </div>
      <p>
        Mesure <b>{enLecture ? pos.mesure + 1 : '–'}</b> · 100 BPM · la mineur
      </p>
    </div>
  )
}

function Piste({ inst }: { inst: Instrument }) {
  const p = useAudio((e) => e.pistes[inst])
  const { choisirBoucle, basculerCoupe, reglerVolume } = useAudio.getState()
  return (
    <section className={'piste' + (p.coupe ? ' coupee' : '')} data-piste={inst}>
      <header>
        <h2>{NOMS_INSTRUMENTS[inst]}</h2>
        <Niveau inst={inst} />
        <label className="volume">
          <span>Volume</span>
          <input type="range" min={-24} max={6} step={1} value={p.volume} onChange={(e) => reglerVolume(inst, Number(e.target.value))} />
        </label>
        <button className={'bouton-coupe' + (p.coupe ? ' actif' : '')} onClick={() => basculerCoupe(inst)}>
          {p.coupe ? 'Coupée' : 'Couper'}
        </button>
      </header>
      <div className="boucles">
        {bouclesDe(inst).map((b) => (
          <button key={b.id} className={'boucle' + (p.boucle === b.id ? ' active' : '')} onClick={() => choisirBoucle(inst, p.boucle === b.id ? null : b.id)}>
            {b.nom}
            <span className="intensite" aria-label={`intensité ${b.intensite}`}>
              {[1, 2, 3].map((n) => <i key={n} className={n <= b.intensite ? 'plein' : ''} />)}
            </span>
          </button>
        ))}
      </div>
      {inst === 'chant' && <EffetsVoix />}
    </section>
  )
}

function EffetsVoix() {
  const effet = useAudio((e) => e.effetVoix)
  const choisir = useAudio((e) => e.choisirEffetVoix)
  return (
    <div className="effets">
      <span>Effet de voix</span>
      {EFFETS_VOIX.map((e) => (
        <button key={e.id} className={'effet' + (effet === e.id ? ' active' : '')} onClick={() => choisir(e.id)}>
          {e.nom}
        </button>
      ))}
    </div>
  )
}

export function BancAudio() {
  const { enLecture, lancer, arreter } = useAudio()
  return (
    <main className="banc">
      <header className="banc-entete">
        <div>
          <p className="surtitre">STUDIO · BANC AUDIO · <a className="lien-discret" href="#">Studio 3D →</a></p>
          <h1>Moteur audio</h1>
          <p className="aide">Boucles provisoires synthétisées. Un changement de boucle démarre au début de la mesure suivante.</p>
        </div>
        <button className="bouton-lecture" onClick={() => (enLecture ? arreter() : lancer())}>
          {enLecture ? 'Arrêter' : 'Lecture'}
        </button>
      </header>
      <Position />
      {INSTRUMENTS.map((i) => (
        <Piste key={i} inst={i} />
      ))}
    </main>
  )
}
