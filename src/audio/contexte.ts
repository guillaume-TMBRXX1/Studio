// Contexte audio du studio, créé avant tout nœud Tone.js (ce module est importé en premier par le moteur).
//
// Par défaut, le navigateur demande des tampons très courts (« interactive », environ 10 ms) : idéal
// pour un instrument joué en direct, mais sur certains ordinateurs Windows le pilote de la carte son
// ne suit pas, et le son sort une ou deux secondes puis se coupe. Le studio joue des boucles calées
// sur la mesure : une latence un peu plus grande ne se sent pas (l'image la compense, voir moteur.ts).
// On demande donc des tampons « lecture » sur ordinateur. Les téléphones gardent le réglage d'origine.
//
// ?latence=interactive ou ?latence=lecture force le réglage (essais).
import * as Tone from 'tone'

function choix(): AudioContextLatencyCategory {
  const force = new URLSearchParams(location.search).get('latence')
  if (force === 'interactive') return 'interactive'
  if (force === 'lecture') return 'playback'
  return matchMedia('(pointer: coarse)').matches ? 'interactive' : 'playback'
}

export const LATENCE = choix()
// Tone.js ouvre déjà un contexte par défaut à son chargement : on le remplace, puis on le ferme
// (sinon deux flux audio restent ouverts vers la carte son).
const parDefaut = Tone.getContext()
Tone.setContext(new Tone.Context({ latencyHint: LATENCE }))
void (parDefaut.rawContext as AudioContext).close().catch(() => {})
