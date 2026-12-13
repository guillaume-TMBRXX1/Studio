// Banque d'échantillons : les vrais sons enregistrés (public/sons/, liste dans src/data/echantillons.json).
// Ils sont téléchargés et décodés une seule fois, en arrière-plan ; les AudioBuffer obtenus ne
// dépendent d'aucun contexte audio, ils servent donc aussi bien à l'écoute qu'à l'export hors ligne.
// Tant qu'ils ne sont pas prêts (ou si le réseau échoue), les instruments synthétisés prennent le relais.
import liste from '../data/echantillons.json'

export interface Banque {
  /** Batterie : plusieurs prises par voix, jouées à tour de rôle pour un son plus vivant. */
  batterie: Record<'kick' | 'snare' | 'hihat', AudioBuffer[]>
  /** Instruments à hauteur : une prise par note (« A3 »), les notes manquantes sont transposées. */
  basse: Record<string, AudioBuffer>
  guitare: Record<string, AudioBuffer>
  piano: Record<string, AudioBuffer>
}

let promesse: Promise<Banque | null> | null = null
let banque: Banque | null = null

/** Contexte de décodage (hors ligne : utilisable sans geste de l'utilisateur). */
let decodeur: BaseAudioContext | null = null

async function charger(chemin: string): Promise<AudioBuffer> {
  const reponse = await fetch(`${import.meta.env.BASE_URL}sons/${chemin}`)
  if (!reponse.ok) throw new Error(`Son introuvable : ${chemin}`)
  decodeur ??= new OfflineAudioContext(1, 1, 44100)
  const tampon = await decodeur.decodeAudioData(await reponse.arrayBuffer())
  return sansSilence(tampon)
}

/**
 * Le format MP3 ajoute quelques millisecondes de silence au début, ce qui décalerait les frappes.
 * On repart du premier échantillon audible (les sons ont été coupés juste avant leur attaque).
 */
function sansSilence(t: AudioBuffer): AudioBuffer {
  const d = t.getChannelData(0)
  let pic = 0
  for (let i = 0; i < d.length; i++) pic = Math.max(pic, Math.abs(d[i]))
  const seuil = pic * 0.003
  let debut = 0
  while (debut < d.length && Math.abs(d[debut]) < seuil) debut++
  debut = Math.max(0, debut - Math.round(t.sampleRate * 0.001))
  if (debut === 0) return t
  const copie = new AudioBuffer({ length: t.length - debut, numberOfChannels: t.numberOfChannels, sampleRate: t.sampleRate })
  for (let c = 0; c < t.numberOfChannels; c++) copie.copyToChannel(t.getChannelData(c).subarray(debut), c)
  return copie
}

async function chargerNotes(table: Record<string, string>) {
  const entrees = await Promise.all(Object.entries(table).map(async ([note, f]) => [note, await charger(f)] as const))
  return Object.fromEntries(entrees)
}

/** Lance (une seule fois) le chargement de toute la banque ; null si un son n'a pas pu être chargé. */
export function chargerBanque(): Promise<Banque | null> {
  promesse ??= (async () => {
    try {
      const b = liste.batterie
      const [kick, snare, hihat, basse, guitare, piano] = await Promise.all([
        Promise.all(b.kick.map(charger)),
        Promise.all(b.snare.map(charger)),
        Promise.all(b.hihat.map(charger)),
        chargerNotes(liste.basse),
        chargerNotes(liste.guitare),
        chargerNotes(liste.piano),
      ])
      banque = { batterie: { kick, snare, hihat }, basse, guitare, piano }
      return banque
    } catch (e) {
      console.warn('Sons enregistrés indisponibles, sons de synthèse utilisés.', e)
      return null
    }
  })()
  return promesse
}

/** La banque si elle est déjà prête, sinon null (sans attendre). */
export function banqueChargee(): Banque | null {
  return banque
}

/** Pour les tests : force les sons de synthèse (false) ou les sons enregistrés (true). */
export let sonsEnregistres = true
export function utiliserSonsEnregistres(oui: boolean) {
  sonsEnregistres = oui
}
