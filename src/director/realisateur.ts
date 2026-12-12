// Réalisateur : lit la structure du morceau (src/director/arrangeur.ts) et prépare la liste des plans
// du clip — plan large, gros plan, travelling, rotation, plongée, zoom lent — d'après les règles de
// src/data/realisation.json. Les coupes tombent sur les débuts de mesure (temps forts) et toujours
// au début d'une section. Fonction pure : le calcul de la caméra est dans cadrage.ts.
import donnees from '../data/realisation.json'
import { INSTRUMENTS, TEMPO, type Instrument } from '../audio/catalogue'
import { jouentA, type Plan } from './arrangeur'

export type TypePlan = 'large' | 'gros' | 'travelling' | 'rotation' | 'plongee' | 'zoom'
export type Transition = 'coupe' | 'glisse'

export interface Prise {
  /** Début et fin, en mesures (la dernière prise dure jusqu'à la fin de la résonance). */
  debut: number
  fin: number
  type: TypePlan
  /** Musiciens à faire tenir dans le cadre (plans de groupe), ou le seul musicien filmé. */
  sujets: Instrument[]
  /** Musicien filmé en gros plan ou en zoom. */
  vedette: Instrument | null
  transition: Transition
  /** Sens du mouvement (travelling, rotation…), tiré au hasard : 1 ou -1. */
  sens: 1 | -1
  /** Plan final : le cadre s'élargit pendant que le dernier accord résonne. */
  final: boolean
  section: string
}

export interface Tournage {
  prises: Prise[]
  /** Durée totale, en mesures (résonance comprise). */
  duree: number
}

interface Bloc {
  mesures: number
  plans: string[]
  vedette?: string
  transition?: string
  final?: boolean
}

const PRIORITE = donnees.priorite as Instrument[]
const SECTIONS = donnees.sections as Record<string, Bloc[]>
/** 4 temps par mesure (100 BPM → 2,4 s). */
const SECONDES_PAR_MESURE = (4 * 60) / TEMPO
const DE_GROUPE: TypePlan[] = ['large', 'travelling', 'rotation', 'plongee']

export function realiser(plan: Plan, alea: () => number = Math.random): Tournage {
  const prises: Prise[] = []
  const duree = plan.secondes / SECONDES_PAR_MESURE
  const tous = INSTRUMENTS.filter((i) => plan.pistes[i])
  const qui = (m: number) => (m === plan.accordFinal.mesure ? plan.accordFinal.instruments : m < 0 ? [] : jouentA(plan, m))
  const deja = new Set<Instrument>()
  // Nombre de gros plans déjà donnés à chacun : la vedette tourne dans le groupe.
  const vus = new Map<Instrument, number>()

  for (const section of plan.sections) {
    const blocs = SECTIONS[section.id] ?? [{ mesures: section.fin - section.debut, plans: ['large'] }]
    let m = section.debut
    for (const bloc of blocs) {
      const debut = m
      const fin = Math.min(section.fin, m + bloc.mesures)
      m = fin
      if (fin <= debut) continue
      const precedente = prises[prises.length - 1]
      // Musiciens qui jouent pendant le plan (et, pour le plan final, tout le groupe qui salue).
      const pendant = new Set<Instrument>()
      for (let k = debut; k < fin; k++) qui(k).forEach((i) => pendant.add(i))
      const sujetsGroupe = bloc.final ? tous : tous.filter((i) => pendant.has(i))

      // Vedette : l'entrant, ou le soliste ; jamais deux gros plans de suite sur le même musicien.
      const jouent = qui(debut)
      const entrants = jouent.filter((i) => !qui(debut - 1).includes(i))
      const tri = (liste: Instrument[]) => [...liste].sort((a, b) => PRIORITE.indexOf(a) - PRIORITE.indexOf(b))
      let candidats: Instrument[] = []
      if (bloc.vedette === 'entrant') candidats = tri(entrants.filter((i) => !deja.has(i)))
      if (bloc.vedette === 'entrant' && candidats.length === 0) candidats = tri(entrants)
      if (candidats.length === 0)
        candidats = [...tri(jouent)].sort((a, b) => (vus.get(a) ?? 0) - (vus.get(b) ?? 0))
      const derniereVedette = precedente?.vedette
      const vedette = bloc.vedette ? (candidats.find((i) => i !== derniereVedette) ?? candidats[0] ?? null) : null

      // Sorte de plan : au hasard dans la liste, sans répéter le plan précédent (même sorte, même sujet).
      let choix = bloc.plans as TypePlan[]
      const memeQuePrecedent = (t: TypePlan) => !!precedente && precedente.type === t && (DE_GROUPE.includes(t) || precedente.vedette === vedette)
      if (choix.some((t) => !memeQuePrecedent(t))) choix = choix.filter((t) => !memeQuePrecedent(t))
      // Parmi les possibles, on préfère les sortes de plans les moins utilisées jusqu'ici : le clip varie.
      const usage = (t: TypePlan) => prises.filter((x) => x.type === t).length
      const moins = Math.min(...choix.map(usage))
      choix = choix.filter((t) => usage(t) === moins)
      let type = choix[Math.floor(alea() * choix.length)]
      // Un travelling n'a de sens que le long d'un vrai groupe (3 musiciens ou plus).
      if (type === 'travelling' && sujetsGroupe.length < 3) type = 'rotation'
      // Un seul musicien en jeu : un plan de groupe le filmerait de loin pour rien.
      if (DE_GROUPE.includes(type) && sujetsGroupe.length === 1 && !bloc.final) type = 'gros'
      const qui_filmer = (t: TypePlan) => (DE_GROUPE.includes(t) ? null : vedette ?? jouent[0] ?? tous[0])
      // Encore le même plan que le précédent (cas d'un musicien seul) : on varie la valeur de plan.
      if (precedente && precedente.type === type && precedente.vedette === qui_filmer(type)) {
        type = (['zoom', 'gros', 'large'] as TypePlan[]).find((t) => !(precedente.type === t && precedente.vedette === qui_filmer(t))) ?? type
      }
      const filme = qui_filmer(type)
      if (filme) {
        deja.add(filme)
        vus.set(filme, (vus.get(filme) ?? 0) + 1)
      }

      prises.push({
        debut,
        fin,
        type,
        sujets: filme ? [filme] : sujetsGroupe.length ? sujetsGroupe : tous,
        vedette: filme,
        // Toujours une coupe franche au début d'une section.
        transition: debut === section.debut || !precedente ? 'coupe' : ((bloc.transition as Transition) ?? 'coupe'),
        sens: alea() < 0.5 ? 1 : -1,
        final: !!bloc.final,
        section: section.id,
      })
    }
  }
  // La dernière prise tient jusqu'à la fin de la résonance.
  if (prises.length) prises[prises.length - 1].fin = duree
  return { prises, duree }
}

/** Prise en cours à la position `mesures` (décimale) et sa progression (0 → 1). */
export function priseA(t: Tournage, mesures: number): { prise: Prise; index: number; progression: number } {
  const m = Math.max(0, Math.min(mesures, t.duree - 1e-6))
  let index = t.prises.findIndex((p) => m >= p.debut && m < p.fin)
  if (index < 0) index = m < t.prises[0].debut ? 0 : t.prises.length - 1
  const prise = t.prises[index]
  return { prise, index, progression: Math.max(0, Math.min(1, (m - prise.debut) / (prise.fin - prise.debut))) }
}

/** Nom lisible d'une prise (« Gros plan · Mellow »…), pour l'interface. */
export const NOMS_PLANS: Record<TypePlan, string> = Object.fromEntries(
  Object.entries(donnees.types).filter(([k]) => k !== 'final').map(([k, v]) => [k, v.nom]),
) as Record<TypePlan, string>
