// Relevé du diagnostic (`?diag`) : état du son et du rendu, à copier pour le support.
// Chargé à part (il utilise Tone.js, comme le moteur audio).
import * as Tone from 'tone'
import { moteurCharge } from '../audio/etat'
import { suiviBanque } from '../audio/echantillons'
import { renduLogiciel } from '../scene/rendu'
import { erreurs } from './journal'

let mesure: Tone.Meter | null = null
let crete = -Infinity

/** Niveau de la musique à la sortie du mixage (dB), mesuré une fois le son ouvert. */
function niveauSortie(): string {
  if (!moteurCharge()) return 'moteur pas encore chargé'
  if (!mesure) {
    mesure = new Tone.Meter({ smoothing: 0 })
    Tone.getDestination().connect(mesure)
  }
  const db = mesure.getValue() as number
  crete = Math.max(crete, db)
  const f = (v: number) => (Number.isFinite(v) ? `${v.toFixed(0)} dB` : Number.isNaN(v) ? 'NaN (signal invalide)' : 'silence')
  return `${f(db)} (max ${f(crete)})`
}

function nomCarteGraphique(): string {
  const gl = (window as unknown as { __gl?: { getContext(): WebGLRenderingContext } }).__gl?.getContext()
  if (!gl) return '?'
  const info = gl.getExtension('WEBGL_debug_renderer_info')
  return info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : '?'
}

export function releve(): [string, string][] {
  const ctx = Tone.getContext()
  const brut = ctx.rawContext as AudioContext
  const t = Tone.getTransport()
  const rendu = (window as unknown as { __rendu?: { ips: number; qualite: string; dpr: number } }).__rendu
  const ua = navigator.userAgent.match(/(Edg|Chrome|Firefox|Version)\/[\d.]+/g)?.join(' ') ?? navigator.userAgent
  return [
    ['Navigateur', ua],
    ['Son', `${brut.state} · ${brut.sampleRate} Hz · ${brut.destination.maxChannelCount} canaux`],
    ['Latence', `base ${((brut.baseLatency ?? 0) * 1000).toFixed(0)} ms · sortie ${((brut.outputLatency ?? 0) * 1000).toFixed(0)} ms · avance ${(ctx.lookAhead * 1000).toFixed(0)} ms`],
    ['Horloge', `${brut.currentTime.toFixed(1)} s`],
    ['Transport', `${t.state} · ${t.position.toString()}`],
    ['Sortie musique', niveauSortie()],
    ['Sons enregistrés', suiviBanque.etat + (suiviBanque.erreur ? ` · ${suiviBanque.erreur}` : '')],
    ['Rendu', rendu ? `${rendu.ips} i/s · ${rendu.qualite} · dpr ${rendu.dpr}` : '?'],
    ['Carte graphique', `${nomCarteGraphique()}${renduLogiciel() ? ' (logiciel)' : ''}`],
    ['Erreurs', erreurs.length ? erreurs.join(' | ') : 'aucune'],
  ]
}
