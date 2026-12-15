// Éditeur de mélodie du chant : une grille par mesure (8 croches), numérotée de 1 à 4.
// On touche une case pour poser une note, on glisse le doigt vers la droite pour la tenir,
// on retouche le début d'une note pour l'effacer. Pour tous publics, aucun vocabulaire musical :
// ni nom d'accord ni nom de note, seulement « aigu / grave » et des notes éclairées (celles de l'accord,
// qui sonnent le mieux à cet endroit). Toutes les notes proposées sont dans la gamme : pas de fausse note.
import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { MESURES } from '../audio/catalogue'
import { midi } from '../audio/notes'
import { SYLLABES } from '../audio/voix'
import { useAudio } from '../audio/etat'
import { lireHorloge } from '../director/horloge'
import { CROCHES, NOTES, debutNote, estDansAccord, estMaMelodie, melodieVide, noteChantee, proposerMelodie, tenir, toucher, type Jeton, type Melodie } from '../director/melodie'
import { useMelodie } from './etatMelodie'
import { apercuNote } from './clic'
import { IconeDes, IconeGomme } from './Icones'


/** Croche en cours de lecture (−1 si la mélodie ne joue pas), suivie à chaque image. */
function useCrocheJouee() {
  const [croche, setCroche] = useState(-1)
  useEffect(() => {
    let id = 0
    const suivre = () => {
      const h = lireHorloge()
      const joue = h.enLecture && estMaMelodie(useAudio.getState().pistes.chant.boucle) && !useAudio.getState().pistes.chant.coupe
      const c = joue ? Math.floor(h.pas / 2) % (CROCHES * MESURES) : -1
      setCroche((avant) => (avant === c ? avant : c))
      id = requestAnimationFrame(suivre)
    }
    id = requestAnimationFrame(suivre)
    return () => cancelAnimationFrame(id)
  }, [])
  return croche
}

function GrilleMesure({ mesure, ligne, croche, changer, valider }: { mesure: number; ligne: Jeton[]; croche: number; changer: (l: Jeton[]) => void; valider: () => void }) {
  const geste = useRef<{ debut: number; ligne: Jeton[] } | null>(null)
  const zone = useRef<HTMLDivElement>(null)
  const position = (e: PointerEvent) => {
    const r = zone.current!.getBoundingClientRect()
    const col = Math.min(CROCHES - 1, Math.max(0, Math.floor(((e.clientX - r.left) / r.width) * CROCHES)))
    const rang = Math.min(NOTES.length - 1, Math.max(0, Math.floor(((e.clientY - r.top) / r.height) * NOTES.length)))
    return { col, rang }
  }
  const appui = (e: PointerEvent) => {
    if (e.button > 0) return
    const { col, rang } = position(e)
    const r = toucher(ligne, col, NOTES[rang])
    changer(r.ligne)
    if (r.action === 'pose') {
      apercuNote(midi(noteChantee(NOTES[rang])))
      geste.current = { debut: col, ligne: r.ligne }
      zone.current!.setPointerCapture(e.pointerId)
    } else valider()
  }
  const glisse = (e: PointerEvent) => {
    const g = geste.current
    if (!g) return
    changer(tenir(g.ligne, g.debut, Math.max(g.debut, position(e).col)))
  }
  const fin = () => {
    if (!geste.current) return
    geste.current = null
    valider()
  }
  return (
    <div className="mesure-melodie">
      <p className="nom-mesure">
        <span>{mesure + 1}</span>
      </p>
      <div className="grille-melodie">
        {/* Hauteur : aigu en haut, grave en bas ; un point éclairé = une note qui sonne bien ici. */}
        <div className="etiquettes" aria-hidden="true">
          {NOTES.map((n, rang) => (
            <span key={n} className={estDansAccord(n, mesure) ? 'eclairee' : ''}>
              {rang === 0 ? 'aigu' : rang === NOTES.length - 1 ? 'grave' : <i />}
            </span>
          ))}
        </div>
        <div
          ref={zone}
          className="cases"
          role="img"
          aria-label={`Partie ${mesure + 1} sur 4 de la mélodie`}
          onPointerDown={appui}
          onPointerMove={glisse}
          onPointerUp={fin}
          onPointerCancel={fin}
        >
          {NOTES.map((n, rang) =>
            ligne.map((_, col) => {
              const d = debutNote(ligne, col)
              const ici = d >= 0 && ligne[d] === n
              const classe = ['case', estDansAccord(n, mesure) && 'eclairee', ici && (d === col ? 'note' : 'tenue'), ici && ligne[col + 1] === '-' && 'suite', croche === col && 'lecture', col % 2 === 0 && 'temps']
                .filter(Boolean)
                .join(' ')
              return <i key={rang * CROCHES + col} className={classe} style={{ gridRow: rang + 1, gridColumn: col + 1 }} />
            }),
          )}
        </div>
      </div>
    </div>
  )
}

export function EditeurMelodie() {
  const { melodie, modifier, fermer } = useMelodie()
  // Brouillon affiché pendant qu'on dessine ; la mélodie n'est envoyée à Mellow qu'au lever du doigt.
  const [brouillon, setBrouillon] = useState<Melodie>(melodie)
  useEffect(() => setBrouillon(melodie), [melodie])
  const dernier = useRef(brouillon)
  dernier.current = brouillon
  const croche = useCrocheJouee()
  const mesureJouee = croche >= 0 ? Math.floor(croche / CROCHES) : -1
  const defilant = useRef<HTMLDivElement>(null)

  return (
    <div className="feuille-melodie" role="dialog" aria-label="Ma mélodie">
      <div className="panneau-titre">
        <div>
          <h2>
            Ma mélodie <em>· Mellow</em>
          </h2>
          <p>Touche pour poser une note, glisse pour la tenir. Les lignes éclairées sonnent le mieux à cet endroit.</p>
        </div>
        <button className="bouton contour petit" onClick={fermer}>
          Terminé
        </button>
      </div>

      <div className="defilant mesures-melodie" ref={defilant}>
        {brouillon.mesures.map((ligne, m) => (
          <GrilleMesure
            key={m}
            mesure={m}
            ligne={ligne}
            croche={mesureJouee === m ? croche % CROCHES : -1}
            changer={(l) => setBrouillon((b) => ({ ...b, mesures: b.mesures.map((x, i) => (i === m ? l : x)) }))}
            valider={() => setTimeout(() => modifier(dernier.current))}
          />
        ))}
      </div>

      <div className="effets-voix">
        <p>Chanter sur</p>
        <div className="defilant">
          {SYLLABES.map((s) => (
            <button key={s.id} className={'effet' + (brouillon.syllabe === s.id ? ' active' : '')} aria-pressed={brouillon.syllabe === s.id} onClick={() => modifier({ ...brouillon, syllabe: s.id })}>
              {s.nom}
            </button>
          ))}
        </div>
      </div>

      <div className="rangee-finale">
        <button className="bouton contour" onClick={() => modifier(melodieVide(brouillon.syllabe))}>
          <IconeGomme />
          Effacer
        </button>
        <button
          className="bouton neon generer"
          aria-label="Proposer une mélodie"
          onClick={() => {
            modifier(proposerMelodie(brouillon.syllabe))
            defilant.current?.scrollTo({ left: 0, behavior: 'smooth' })
          }}
        >
          <IconeDes />
          Proposer
        </button>
      </div>
    </div>
  )
}
