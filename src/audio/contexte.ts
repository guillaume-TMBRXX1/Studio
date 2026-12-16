// Contexte audio du studio, créé avant tout nœud Tone.js (ce module est importé en premier par le moteur).
//
// Par défaut, le navigateur demande des tampons très courts (« interactive », environ 10 ms) : idéal
// pour un instrument joué en direct, mais sur certains ordinateurs Windows le pilote de la carte son
// ne suit pas, et le son sort une ou deux secondes puis se coupe. Le studio joue des boucles calées
// sur la mesure : une latence un peu plus grande ne se sent pas (l'image la compense, voir moteur.ts).
// On demande donc des tampons de 80 ms sur ordinateur (« playback » ne donnait que 20 ms sous Windows) :
// assez de marge pour qu'une image de la 3D qui tarde ne fasse pas sauter le son. Les téléphones gardent
// le réglage d'origine.
//
// ?latence=interactive, ?latence=lecture ou ?latence=<millisecondes> force le réglage (essais).
import * as Tone from 'tone'

function choix(): AudioContextLatencyCategory | number {
  const force = new URLSearchParams(location.search).get('latence')
  if (force === 'interactive') return 'interactive'
  if (force === 'lecture') return 'playback'
  if (force && Number(force) > 0) return Number(force) / 1000
  return matchMedia('(pointer: coarse)').matches ? 'interactive' : 0.08
}

export const LATENCE = choix()
// Tone.js ouvre déjà un contexte par défaut à son chargement : on le remplace, puis on le ferme
// (sinon deux flux audio restent ouverts vers la carte son).
const parDefaut = Tone.getContext()
// Tone.js ne déclare que les catégories, mais le navigateur accepte aussi une durée en secondes.
Tone.setContext(new Tone.Context({ latencyHint: LATENCE as AudioContextLatencyCategory }))
void (parDefaut.rawContext as AudioContext).close().catch(() => {})

// Tone.js signale qu'un nœud créé pendant une note démarre « maintenant » plutôt qu'à l'heure de la note.
// C'est voulu pour les sons construits à la demande (instruments.ts, aLaDemande) : par exemple le vibrato
// de l'orgue démarre de lui-même dans son constructeur. On ne garde que les autres avertissements.
Tone.debug.setLogger({
  log: (...args: unknown[]) => console.log(...args),
  warn: (...args: unknown[]) => {
    if (!String(args[0]).startsWith('Events scheduled inside of scheduled callbacks')) console.warn(...args)
  },
} as Console)
