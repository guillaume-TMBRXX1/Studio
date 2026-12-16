// Phases 4 et 5 : l'interface de création, puis l'écoute du morceau arrangé.
// Phase 8 : page d'accueil (un clip de démonstration tourne derrière, un seul bouton « Créer mon clip »).
// Phase 9 : choix du style et de l'ambiance (tempo, accords, sons et boucles changent avec lui).
// Parcours : style → couleur des néons → toucher un instrument (le musicien entre et joue tout de suite)
// → choisir sa boucle parmi 10 → écouter → générer le clip. « Surprends-moi » compose un mélange entier.
// « Générer le clip » arrange les boucles en un morceau d'une minute (src/director/arrangeur.ts).
import { useEffect, useMemo, useRef, useState } from 'react'
import { Studio, type Marges } from '../scene/Studio'
import { DecorNeon } from '../scene/Decor'
import { GroupeMusiciens } from '../scene/Groupe'
import { NEONS, idMusicien, type NeonId } from '../scene/config'
import { ORDRE, qualiteInitiale, type NiveauQualite } from '../scene/qualite'
import { renduLogiciel } from '../scene/rendu'
import { ROBOTS } from '../characters/robots'
import { INSTRUMENTS, NOMS_INSTRUMENTS, bouclesDe, type Instrument } from '../audio/catalogue'
import { EFFETS_VOIX } from '../audio/voix'
import { BIENTOT, STYLES, ambiance, nomComplet, type Ambiance } from '../audio/styles'
import { MATERIEL_DEFAUT, NOMS_MATERIEL, materielAmbiance, materielDe, type Materiel } from '../director/materiel'
import { moteurCharge, useAudio } from '../audio/etat'
import { surprendre } from '../director/surprise'
import { jouentA, presentA, sectionA, type Plan } from '../director/arrangeur'
import { lireHorloge } from '../director/horloge'
import { creerDemo, type Demo } from '../director/demo'
import { sourceMusique, utiliserSource } from '../director/source'
import { useFrame } from '@react-three/fiber'
import { NOMS_PLANS, realiser } from '../director/realisateur'
import type { Cadre } from '../scene/CameraRealisee'
import { useExport } from '../export/etatExport'
import { enregistreurPlateforme, messageRefus, peutPartagerFichier, telechargerFichier } from '../export/enregistrer'
import { useStudio } from './etatStudio'
import { useMelodie } from './etatMelodie'
import { EditeurMelodie } from './EditeurMelodie'
import { estMaMelodie } from '../director/melodie'
import { Secours3D } from './Secours3D'
import { INSTRUMENTS as ICONES, IconeDes, IconeLecture, IconePartager, IconePause, IconeRetour, IconeSon, IconeSortie, IconeSourdine, IconeTelecharger, IconeCrayon, IconeStyle, IconeFermer } from './Icones'

/** Musicien d'une piste (Sonny quand la guitare joue de la trompette). */
const robotDe = (inst: Instrument, materiel?: Materiel | null) => ROBOTS.find((r) => r.id === idMusicien(inst, materiel))!

/** Musiciens qui changent d'instrument dans une ambiance : « Tito aux platines, Sonny à la trompette ». */
const changementsScene = (a: Ambiance) =>
  INSTRUMENTS.filter((i) => materielAmbiance(i, a) !== MATERIEL_DEFAUT[i])
    .map((i) => `${robotDe(i, materielAmbiance(i, a)).nom} ${NOMS_MATERIEL[materielAmbiance(i, a)]}`)
    .join(', ')
const DIAGNOSTIC = new URLSearchParams(location.search).has('diag')

/** Bouton rond Écouter / Pause, en haut à gauche (Retour en mode morceau). */
function BoutonEcoute() {
  const morceau = useAudio((e) => e.morceau)
  const enLecture = useAudio((e) => e.enLecture)
  const vide = useAudio((e) => INSTRUMENTS.every((i) => !e.pistes[i].boucle))
  const { lancer, arreter, quitterMorceau } = useAudio.getState()
  if (morceau)
    return (
      <button
        className="rond petit"
        aria-label="Revenir au studio"
        title="Revenir au studio"
        onClick={() => {
          useExport.getState().fermer()
          quitterMorceau()
        }}
      >
        <IconeRetour />
      </button>
    )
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
      for (const inst of INSTRUMENTS) boutons.current[inst]?.style.setProperty('--niveau', (moteurCharge()?.niveau(inst) ?? 0).toFixed(2))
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
              aria-label={`${nom}${present ? ` (${robotDe(id, materielDe(id, pistes[id].boucle)).nom} joue)` : ''}`}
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

/** Pastille du style en cours, au-dessus des instruments : ouvre le choix du style. */
function PastilleStyle({ ouvrir }: { ouvrir: () => void }) {
  const id = useAudio((e) => e.ambiance)
  return (
    <button className="pastille-style" onClick={ouvrir} aria-label={`Style : ${nomComplet(ambiance(id))}. Changer de style`}>
      <IconeStyle />
      <span>{nomComplet(ambiance(id))}</span>
      <small>{ambiance(id).tempo} BPM</small>
    </button>
  )
}

/** Choix du style puis de l'ambiance. Les musiciens restent sur scène et changent de boucle. */
function PanneauStyle({ fermer }: { fermer: () => void }) {
  const actuelle = useAudio((e) => e.ambiance)
  const choisir = useAudio((e) => e.choisirAmbiance)
  const a = ambiance(actuelle)
  return (
    <>
      <div className="panneau-titre">
        <div>
          <h2>
            Style <em>· {nomComplet(a)}</em>
          </h2>
          <p>
            {a.description} · {a.tempo} BPM
          </p>
        </div>
        <button className="bouton contour petit" onClick={fermer}>
          Terminé
        </button>
      </div>
      <div className="liste-styles">
        {changementsScene(a) && <p className="scene-style">Sur scène : {changementsScene(a)}</p>}
        {STYLES.map((st) => (
          <div key={st.id} className="ligne-style">
            <h3>{st.nom}</h3>
            <div className="boucles" role="radiogroup" aria-label={`Ambiances ${st.nom}`}>
              {st.ambiances.map((id) => (
                <button key={id} role="radio" aria-checked={actuelle === id} className={'boucle' + (actuelle === id ? ' active' : '')} onClick={() => choisir(id)}>
                  {actuelle === id && <span className="point" />}
                  {ambiance(id).nom}
                </button>
              ))}
            </div>
          </div>
        ))}
        {BIENTOT.length > 0 && (
          <div className="ligne-style bientot">
            <h3>Bientôt</h3>
            <div className="boucles">
              {BIENTOT.map((nom) => (
                <span key={nom} className="boucle">
                  {nom}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>
    </>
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
  const materiel = materielDe(inst, piste.boucle)
  const robot = robotDe(inst, materiel)
  return (
    <>
      <div className="panneau-titre">
        <div>
          <h2>
            {NOMS_INSTRUMENTS[inst]} <em>· {robot.nom}</em>
          </h2>
          <p>
            {materiel !== MATERIEL_DEFAUT[inst] ? `${robot.nom} ${NOMS_MATERIEL[materiel]} · choisis une boucle` : 'Choisis une boucle'}
          </p>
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
        {inst === 'chant' && (
          <button role="radio" aria-checked={estMaMelodie(piste.boucle)} className={'boucle ma-melodie' + (estMaMelodie(piste.boucle) ? ' active' : '')} onClick={() => useMelodie.getState().ouvrir()}>
            <IconeCrayon />
            Ma mélodie
          </button>
        )}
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

const minutes = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`

/**
 * Panneau du morceau : section en cours, frise (instruments × mesures, aux couleurs des robots)
 * avec tête de lecture, bouton Écouter / Arrêter, et « Créer la vidéo » (export MP4).
 */
function PanneauMorceau({ plan }: { plan: Plan }) {
  const enLecture = useAudio((e) => e.enLecture)
  const fini = useAudio((e) => e.morceauFini)
  const { jouerMorceau, arreter } = useAudio.getState()
  const [section, setSection] = useState(plan.sections[0].nom)
  const tete = useRef<HTMLDivElement>(null)
  const temps = useRef<HTMLSpanElement>(null)
  const instruments = INSTRUMENTS.filter((i) => plan.pistes[i])
  const secondesParMesure = (plan.secondes - 1.5) / plan.mesures

  // Tête de lecture et chrono mis à jour à chaque image, sans redessiner React ; seul le nom de
  // la section passe par l'état (il change toutes les 10 s environ).
  useEffect(() => {
    let id = 0
    const boucle = () => {
      const h = lireHorloge()
      const st = useAudio.getState()
      const mesures = h.enLecture ? h.pas / 16 : st.morceauFini ? plan.mesures : 0
      const m = Math.min(mesures, plan.mesures)
      tete.current?.style.setProperty('left', `${(m / plan.mesures) * 100}%`)
      if (temps.current) temps.current.textContent = `${minutes(m * secondesParMesure)} / ${minutes(plan.secondes)}`
      // Pendant la résonance du dernier accord (au-delà de la dernière mesure), on reste sur « Fin ».
      const s = sectionA(plan, Math.min(Math.floor(m), plan.mesures - 1))
      setSection(s?.nom ?? plan.sections[0].nom)
      id = requestAnimationFrame(boucle)
    }
    id = requestAnimationFrame(boucle)
    return () => cancelAnimationFrame(id)
  }, [plan, secondesParMesure])

  return (
    <>
      <div className="panneau-titre">
        <div>
          <h2>
            Ton morceau <em>· {section}</em>
          </h2>
          <p>
            <span ref={temps}>0:00 / {minutes(plan.secondes)}</span>
          </p>
        </div>
      </div>
      <div className="frise" role="img" aria-label={`Structure : ${plan.sections.map((s) => s.nom).join(', ')}`}>
        <div className="frise-sections" style={{ gridTemplateColumns: `repeat(${plan.mesures}, 1fr)` }}>
          {plan.sections.map((s) => (
            <span key={s.id} style={{ gridColumn: `${s.debut + 1} / ${s.fin + 1}` }} className={section === s.nom ? 'active' : ''}>
              {s.nom}
            </span>
          ))}
        </div>
        <div className="frise-pistes">
          {instruments.map((inst) => (
            <div key={inst} className="frise-ligne" style={{ gridTemplateColumns: `repeat(${plan.mesures}, 1fr)`, ['--c' as string]: robotDe(inst).c.neon }} title={NOMS_INSTRUMENTS[inst]}>
              {Array.from({ length: plan.mesures }, (_, m) => {
                const joue = m === plan.accordFinal.mesure ? plan.accordFinal.instruments.includes(inst) : jouentA(plan, m).includes(inst)
                return <i key={m} className={joue ? 'joue' : ''} />
              })}
            </div>
          ))}
          <div className="frise-tete" ref={tete} />
        </div>
      </div>
      <div className="rangee-finale">
        <button
          className="rond lecture-morceau"
          aria-label={enLecture ? 'Arrêter' : fini ? 'Rejouer' : 'Écouter le morceau'}
          title={enLecture ? 'Arrêter' : fini ? 'Rejouer' : 'Écouter le morceau'}
          onClick={() => (enLecture ? arreter() : jouerMorceau())}
        >
          {enLecture ? <IconePause /> : <IconeLecture />}
        </button>
        <button className="bouton neon generer" onClick={() => useExport.getState().lancer()}>
          <IconeTelecharger />
          Créer la vidéo
        </button>
      </div>
    </>
  )
}

/** Durée lisible : « 45 s », « 1 min 20 ». */
const duree = (s: number) => (s < 60 ? `${Math.max(1, Math.round(s))} s` : `${Math.floor(s / 60)} min ${String(Math.round(s % 60)).padStart(2, '0')}`)

/**
 * Fabrication et partage du clip : aperçu des images en cours de calcul, barre de progression,
 * puis la vidéo terminée avec Partager (menu du téléphone) ou Télécharger (ordinateur).
 */
function FabriqueClip() {
  const { etat, progres, toile, url, fichier, erreur, annuler, fermer, lancer } = useExport()
  const ecran = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!toile || !ecran.current) return
    toile.className = 'apercu-clip'
    ecran.current.appendChild(toile)
    return () => toile.remove()
  }, [toile])
  // Page de test claude.ai : enregistrement par la plateforme (le cadre bloque téléchargement et partage).
  const [enregistreur, setEnregistreur] = useState<Awaited<ReturnType<typeof enregistreurPlateforme>>>(null)
  const [avis, setAvis] = useState<string | null>(null)
  useEffect(() => {
    let actif = true
    enregistreurPlateforme().then((e) => actif && setEnregistreur(e))
    return () => void (actif = false)
  }, [])
  if (etat === 'inactif') return null
  const peutPartager = !!fichier && !enregistreur && peutPartagerFichier(fichier)
  const telecharger = () => telechargerFichier(fichier!, url!)
  const partager = async () => {
    try {
      await navigator.share({ files: [fichier!], title: 'Mon clip STUDIO' })
    } catch (e) {
      if ((e as DOMException).name !== 'AbortError') telecharger()
    }
  }
  const enregistrer = async () => {
    setAvis(null)
    try {
      await enregistreur!.save({ filename: fichier!.name, data: fichier! })
    } catch (e) {
      setAvis(messageRefus(e))
    }
  }
  const pourcent = Math.round((progres?.fraction ?? 0) * 100)
  const texte =
    progres?.etape === 'son' ? 'Enregistrement du son…' : progres?.etape === 'images' ? `Tournage des images · ${progres.image} / ${progres.images}` : 'Finition du fichier…'
  return (
    <div className="fabrique" role="dialog" aria-modal="true" aria-labelledby="fabrique-titre">
      <div className="fabrique-ecran" ref={ecran}>
        {etat === 'pret' && url && <video className="apercu-clip" src={url} controls playsInline loop autoPlay />}
      </div>
      <section className="panneau fabrique-panneau">
        {etat === 'en-cours' && (
          <>
            <div className="panneau-titre">
              <div>
                <h2 id="fabrique-titre">Fabrication de ton clip</h2>
                <p>
                  {texte}
                  {progres?.reste !== undefined && progres.image! > 20 ? ` · encore ${duree(progres.reste)} environ` : ''}
                </p>
              </div>
              <b className="pourcent">{pourcent} %</b>
            </div>
            <div className="barre-progression" role="progressbar" aria-label="Avancement de la vidéo" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pourcent}>
              <span style={{ width: `${pourcent}%` }} />
            </div>
            <div className="rangee-finale">
              <button className="bouton contour large" onClick={annuler}>
                Annuler
              </button>
            </div>
          </>
        )}
        {etat === 'pret' && (
          <>
            <div className="panneau-titre">
              <div>
                <h2 id="fabrique-titre">Ton clip est prêt</h2>
                <p>
                  Vidéo 1080 × 1920 · {fichier ? `${(fichier.size / 1e6).toFixed(0)} Mo` : ''}
                </p>
                {avis && <p className="erreur-texte">{avis}</p>}
              </div>
            </div>
            <div className="rangee-finale">
              <button className="bouton contour" onClick={fermer}>
                Fermer
              </button>
              {enregistreur ? (
                <button className="bouton neon generer" onClick={enregistrer}>
                  <IconePartager />
                  Enregistrer la vidéo
                </button>
              ) : peutPartager ? (
                <>
                  <button className="rond" aria-label="Télécharger" title="Télécharger" onClick={telecharger}>
                    <IconeTelecharger />
                  </button>
                  <button className="bouton neon generer" onClick={partager}>
                    <IconePartager />
                    Partager
                  </button>
                </>
              ) : (
                <button className="bouton neon generer" onClick={telecharger}>
                  <IconeTelecharger />
                  Télécharger
                </button>
              )}
            </div>
          </>
        )}
        {etat === 'erreur' && (
          <>
            <div className="panneau-titre">
              <div>
                <h2 id="fabrique-titre">La vidéo n'a pas pu être créée</h2>
                <p className="erreur-texte">{erreur}</p>
              </div>
            </div>
            <div className="rangee-finale">
              <button className="bouton contour" onClick={fermer}>
                Fermer
              </button>
              <button className="bouton neon generer" onClick={() => lancer()}>
                Réessayer
              </button>
            </div>
          </>
        )}
      </section>
    </div>
  )
}

function Diagnostic({ qualite, auto, changer }: { qualite: NiveauQualite; auto: boolean; changer: () => void }) {
  const [ips, setIps] = useState<number | null>(null)
  const [lignes, setLignes] = useState<[string, string][]>([])
  const [copie, setCopie] = useState(false)
  useEffect(() => {
    let releve: (() => [string, string][]) | null = null
    void import('./diagAudio').then((m) => (releve = m.releve))
    const id = setInterval(() => {
      setIps((window as unknown as { __rendu?: { ips: number } }).__rendu?.ips ?? null)
      if (releve) setLignes(releve())
    }, 1000)
    return () => clearInterval(id)
  }, [])
  const copier = () => {
    void navigator.clipboard.writeText(lignes.map(([k, v]) => `${k} : ${v}`).join('\n')).then(() => {
      setCopie(true)
      setTimeout(() => setCopie(false), 1500)
    })
  }
  return (
    <div className="diagnostic">
      <button className="qualite" onClick={changer}>
        Qualité {qualite}
        {auto && ' (auto)'} <b>{ips ?? '–'} i/s</b>
      </button>
      {lignes.length > 0 && (
        <div className="releve">
          <dl>
            {lignes.map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
          <button className="copier" onClick={copier}>
            {copie ? 'Copié' : 'Copier le diagnostic'}
          </button>
        </div>
      )}
    </div>
  )
}

/**
 * Avertissement quand la 3D est dessinée sans carte graphique : l'image saccade et le son peut
 * en souffrir ; le réglage se corrige dans le navigateur (Edge : accélération graphique désactivée).
 */
function AvisGraphique() {
  const [ouvert, setOuvert] = useState(() => sessionStorage.getItem('avis-graphique') !== 'vu')
  if (!ouvert) return null
  const fermer = () => {
    sessionStorage.setItem('avis-graphique', 'vu')
    setOuvert(false)
  }
  return (
    <div className="avis-graphique" role="status">
      <p>
        Votre navigateur dessine la 3D sans carte graphique : l'image et le son peuvent saccader. Dans Edge ou Chrome, activez
        « Utiliser l'accélération graphique » (Paramètres › Système et performances), puis relancez le navigateur.
      </p>
      <button className="rond petit" aria-label="Fermer l'avertissement" title="Fermer" onClick={fermer}>
        <IconeFermer />
      </button>
    </div>
  )
}

/** Fait avancer la démonstration de l'accueil à chaque image (avant que les musiciens ne bougent). */
function HorlogeDemo({ demo }: { demo: Demo }) {
  const debut = useRef<number | null>(null)
  useFrame((etat) => {
    debut.current ??= etat.clock.elapsedTime
    demo.avancer(etat.clock.elapsedTime - debut.current)
  }, -1)
  return null
}

/** Page d'accueil : le clip de démonstration tourne derrière ; un seul bouton pour commencer. */
function Accueil({ surCreer, sortie }: { surCreer: () => void; sortie: boolean }) {
  return (
    <div className={'accueil' + (sortie ? ' sortie' : '')}>
      <h1 className="marque">
        STUDIO<span className="point" aria-hidden="true" />
      </h1>
      <div className="accueil-bas">
        <p className="accroche">Choisis tes musiciens et leurs boucles. Ils jouent ta musique, et tu repars avec ton clip.</p>
        <button className="bouton neon creer" onClick={surCreer} autoFocus>
          Créer mon clip
        </button>
      </div>
    </div>
  )
}

const ACCUEIL = new URLSearchParams(location.search).get('accueil') !== '0'

export function Createur() {
  const neon = useStudio((e) => e.neon)
  const selection = useStudio((e) => e.selection)
  const pistes = useAudio((e) => e.pistes)
  const hex = NEONS[neon].hex
  const [qualite, setQualite] = useState<NiveauQualite>(qualiteInitiale)
  const [auto, setAuto] = useState(false)
  const morceau = useAudio((e) => e.morceau)
  const jouerMorceau = useAudio((e) => e.jouerMorceau)
  const vide = INSTRUMENTS.every((i) => !pistes[i].boucle)

  // Accueil : la démonstration silencieuse remplace le moteur audio comme source de musique.
  const [accueil, setAccueil] = useState(ACCUEIL)
  const [sortieAccueil, setSortieAccueil] = useState(false)
  const demo = useMemo(() => (accueil ? creerDemo() : null), [accueil])
  useEffect(() => {
    if (!demo) return
    utiliserSource(demo)
    return () => {
      utiliserSource(null)
      demo.arreter()
    }
  }, [demo])
  const creer = () => {
    setSortieAccueil(true)
    setTimeout(() => setAccueil(false), 320)
  }
  // Morceau à l'écran : celui de la démo, ou celui que le visiteur a généré.
  const morceauVu = demo ? demo.plan : morceau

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
  const [cadre, setCadre] = useState<Cadre>({ x: 0, y: 0, w: 9, h: 16 })
  // Accueil : le 9:16 de la démo au centre de l'écran, la scène continue tout autour.
  const [cadreEcran, setCadreEcran] = useState<Cadre>({ x: 0, y: 0, w: 9, h: 16 })
  useEffect(() => {
    const mesurer = () => {
      const h = haut.current?.getBoundingClientRect()
      const b = bas.current?.getBoundingClientRect()
      setMarges({ haut: h ? h.bottom : 0, bas: b ? window.innerHeight - b.top : 0 })
      // Cadre 9:16 du clip : entre le haut de l'écran et le panneau, sans passer sous le bouton Retour.
      const W = window.innerWidth, H = window.innerHeight
      const plein = W / H < 9 / 16 ? { w: W, h: (W * 16) / 9 } : { w: (H * 9) / 16, h: H }
      setCadreEcran({ x: Math.round((W - plein.w) / 2), y: Math.round((H - plein.h) / 2), w: Math.round(plein.w), h: Math.round(plein.h) })
      const bouton = haut.current?.querySelector('button')?.getBoundingClientRect()
      const dessus = bouton ? bouton.top : 16
      const dessous = (b ? b.top : H) - 14
      const cote = W < 700 && bouton ? bouton.right + 12 : 16
      let hauteur = Math.max(160, dessous - dessus)
      let largeur = (hauteur * 9) / 16
      if (largeur > W - 2 * cote) {
        largeur = W - 2 * cote
        hauteur = (largeur * 16) / 9
      }
      setCadre({ x: Math.round((W - largeur) / 2), y: Math.round(dessus + (dessous - dessus - hauteur) / 2), w: Math.round(largeur), h: Math.round(hauteur) })
    }
    const ro = new ResizeObserver(mesurer)
    if (haut.current) ro.observe(haut.current)
    if (bas.current) ro.observe(bas.current)
    addEventListener('resize', mesurer)
    mesurer()
    return () => {
      ro.disconnect()
      removeEventListener('resize', mesurer)
    }
  }, [accueil])

  // Ombres de contact figées (téléphone) : recalculées une fois les entrées et sorties terminées.
  // En mode morceau, les musiciens entrent et sortent selon le plan : on suit qui est sur scène.
  const [presentsMorceau, setPresentsMorceau] = useState('')
  useEffect(() => {
    if (!morceauVu) return
    const id = setInterval(() => {
      const pas = lireHorloge().pas
      setPresentsMorceau(INSTRUMENTS.filter((i) => presentA(morceauVu, i, pas, sourceMusique().morceauFini)).join())
    }, 400)
    return () => clearInterval(id)
  }, [morceauVu])
  const presents = morceauVu ? presentsMorceau : INSTRUMENTS.filter((i) => pistes[i].boucle).join()
  const [cleOmbres, setCleOmbres] = useState(presents)
  useEffect(() => {
    const id = setTimeout(() => setCleOmbres(presents), 900)
    return () => clearTimeout(id)
  }, [presents])

  // Réalisation du clip : une liste de plans par morceau (gardée quand on le rejoue).
  const tournage = useMemo(() => (demo ? demo.tournage : morceau ? realiser(morceau) : null), [demo, morceau])
  ;(window as unknown as { __tournage: unknown }).__tournage = tournage
  const [prise, setPrise] = useState(0)
  // Pendant l'export, la caméra rend le 9:16 sur toute la surface (1080 × 1920).
  const exportEnCours = useExport((e) => e.etat === 'en-cours')
  // À l'accueil, la démo occupe tout l'écran.
  const realisation = useMemo(() => (tournage ? { tournage, cadre: exportEnCours ? null : demo ? cadreEcran : cadre, surPrise: setPrise } : null), [tournage, cadre, cadreEcran, exportEnCours, demo])
  const priseEnCours = tournage?.prises[prise]
  const legende = priseEnCours ? NOMS_PLANS[priseEnCours.type] + (priseEnCours.vedette ? ` · ${robotDe(priseEnCours.vedette, materielDe(priseEnCours.vedette, pistes[priseEnCours.vedette].boucle)).nom}` : '') : ''

  const panneauMusicien = selection && pistes[selection].boucle ? selection : null
  // Éditeur de mélodie : ouvert depuis le panneau du chant ; refermé si Nola sort ou si le morceau démarre.
  const editeurOuvert = useMelodie((e) => e.ouvert)
  const melodieVisible = editeurOuvert && !morceau && !!pistes.chant.boucle
  const [styleOuvert, setStyleOuvert] = useState(false)
  const styleVisible = styleOuvert && !morceau && !melodieVisible
  useEffect(() => {
    if (editeurOuvert && (morceau || !pistes.chant.boucle)) useMelodie.getState().fermer()
  }, [editeurOuvert, morceau, pistes.chant.boucle])
  return (
    <div className="createur" style={{ ['--neon' as string]: hex }}>
      <div className="zone-scene">
        <Secours3D>
          <Studio qualite={qualite} surRalentissement={ralentissement} cleOmbres={cleOmbres} marges={marges} realisation={realisation} figee={exportEnCours}>
            <DecorNeon neon={hex} />
            <GroupeMusiciens contreJour={qualite !== 'basse'} matieresRiches={qualite === 'haute'} />
            {demo && <HorlogeDemo demo={demo} />}
          </Studio>
        </Secours3D>
      </div>

      {tournage && !demo && (
        <div className="cadre-clip" style={{ left: cadre.x, top: cadre.y, width: cadre.w, height: cadre.h }} aria-hidden="true">
          <span className="legende-plan">{legende}</span>
        </div>
      )}

      {demo && <Accueil surCreer={creer} sortie={sortieAccueil} />}

      {!demo && (
        <>
          <header className="barre-haut entree-douce" ref={haut}>
            <BoutonEcoute />
            {!morceau && <SelecteurNeon />}
          </header>

          <div className="bas-createur entree-douce" ref={bas}>
            {!morceau && !melodieVisible && !styleVisible && (
              <PastilleStyle
                ouvrir={() => {
                  useStudio.getState().selectionner(null)
                  setStyleOuvert(true)
                }}
              />
            )}
            {!morceau && !melodieVisible && !styleVisible && <RangeeInstruments />}
            {melodieVisible ? (
              <section className="panneau">
                <EditeurMelodie />
              </section>
            ) : styleVisible ? (
              <section className="panneau">
                <PanneauStyle fermer={() => setStyleOuvert(false)} />
              </section>
            ) : (
              <section className={'panneau' + (panneauMusicien === 'chant' && !morceau ? ' panneau-chant' : '')} aria-live={morceau ? undefined : 'polite'}>
                {morceau ? (
                  <PanneauMorceau plan={morceau} />
                ) : panneauMusicien ? (
                  <PanneauMusicien inst={panneauMusicien} />
                ) : (
                  <div className="panneau-accueil">
                    <p className="consigne">{vide ? 'Choisis un instrument pour faire entrer un musicien.' : 'Touche un instrument pour changer sa boucle, ou ajoute un musicien.'}</p>
                  </div>
                )}
                {!morceau && (
                  <div className="rangee-finale">
                    <BoutonSurprise />
                    <button
                      className="bouton neon generer"
                      disabled={vide || INSTRUMENTS.every((i) => !pistes[i].boucle || pistes[i].coupe)}
                      onClick={() => {
                        useStudio.getState().selectionner(null)
                        jouerMorceau()
                      }}
                    >
                      Générer le clip
                    </button>
                  </div>
                )}
              </section>
            )}
          </div>

        </>
      )}

      {morceau && <FabriqueClip />}
      {renduLogiciel() && <AvisGraphique />}
      {DIAGNOSTIC && <Diagnostic qualite={qualite} auto={auto} changer={() => (setAuto(false), setQualite((q) => ORDRE[(ORDRE.indexOf(q) + 1) % ORDRE.length]))} />}
    </div>
  )
}
