// Sons de clic doux de l'interface : un petit « tic » feutré quand on touche un bouton.
// Synthétisés à la volée (aucun fichier) et envoyés directement aux haut-parleurs : ils ne passent
// pas par le mixage du morceau, donc n'apparaissent jamais dans la vidéo exportée.
import { moteurCharge } from '../audio/etat'

type Sorte = 'doux' | 'choix' | 'valider'

const NOTES: Record<Sorte, [number, number]> = {
  doux: [740, 520], // bouton ordinaire
  choix: [988, 784], // boucle, effet, couleur
  valider: [660, 990], // bouton principal (néon)
}

function jouer(sorte: Sorte) {
  const ctx = moteurCharge()?.contexte()
  // Avant le premier son de l'application, le navigateur garde le son coupé : on ne force rien.
  if (!ctx || ctx.state !== 'running') return
  const t = ctx.currentTime + 0.005
  const [de, vers] = NOTES[sorte]
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.type = 'sine'
  osc.frequency.setValueAtTime(de, t)
  osc.frequency.exponentialRampToValueAtTime(vers, t + 0.06)
  gain.gain.setValueAtTime(0.0001, t)
  gain.gain.exponentialRampToValueAtTime(sorte === 'valider' ? 0.05 : 0.035, t + 0.006)
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.09)
  osc.connect(gain).connect(ctx.destination)
  osc.start(t)
  osc.stop(t + 0.1)
}

/** Branche les sons de clic sur tous les boutons de la page (une seule écoute, au niveau du document). */
export function brancherClics() {
  document.addEventListener('pointerdown', (e) => {
    const b = (e.target as Element | null)?.closest?.('button')
    if (!b || b.disabled) return
    const sorte: Sorte = b.classList.contains('neon') ? 'valider' : b.matches('.boucle, .effet, .pastille-neon') ? 'choix' : 'doux'
    jouer(sorte)
  })
}

/** Aperçu doux d'une note posée dans l'éditeur de mélodie (un « hm » bref à la bonne hauteur). */
export function apercuNote(midi: number) {
  const ctx = moteurCharge()?.contexte()
  if (!ctx || ctx.state !== 'running') return
  const t = ctx.currentTime + 0.005
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.type = 'triangle'
  osc.frequency.value = 440 * Math.pow(2, (midi - 69) / 12)
  gain.gain.setValueAtTime(0.0001, t)
  gain.gain.exponentialRampToValueAtTime(0.06, t + 0.02)
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.35)
  osc.connect(gain).connect(ctx.destination)
  osc.start(t)
  osc.stop(t + 0.4)
}
