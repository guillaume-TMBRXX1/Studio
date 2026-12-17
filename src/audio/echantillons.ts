// Banque d'échantillons : les vrais sons enregistrés (public/sons/, liste dans src/data/echantillons.json).
// Ils sont téléchargés et décodés une seule fois, en arrière-plan ; les AudioBuffer obtenus ne
// dépendent d'aucun contexte audio, ils servent donc aussi bien à l'écoute qu'à l'export hors ligne.
// Tant qu'ils ne sont pas prêts (ou si le réseau échoue), les instruments synthétisés prennent le relais.
import liste from '../data/echantillons.json'

export type VoixBatterie = 'kick' | 'snare' | 'hihat'
/** Un kit : prises par voix ; « ouvert » (charleston ouvert) seulement pour les kits qui en ont un (house). */
export type Kit = Record<VoixBatterie, AudioBuffer[]> & { ouvert?: AudioBuffer[] }

export interface Banque {
  /**
   * Batterie : un kit par son (naturel : acoustique ; poussiere : boom bap ; feutre : lo-fi ; trap : rap ; house : TR-909), plusieurs
   * prises par voix, jouées à tour de rôle pour un son plus vivant.
   */
  batterie: Record<string, Kit>
  /** Scratchs des platines (boom bap). */
  scratch: AudioBuffer[]
  /** Instruments à hauteur : une prise par note (« A3 »), les notes manquantes sont transposées. */
  basse: Record<string, AudioBuffer>
  /** Contrebasse (son « ronde » : boom bap, lo-fi). */
  contrebasse: Record<string, AudioBuffer>
  guitare: Record<string, AudioBuffer>
  /** Stratocaster claire (son « funk ») et ses cordes étouffées (son « muet »). */
  guitareFunk: Record<string, AudioBuffer>
  guitareEtouffee: Record<string, AudioBuffer>
  piano: Record<string, AudioBuffer>
  /** Trompette (soul) : notes coupées (attaques de cuivres) et notes tenues avec vibrato. */
  trompette: Record<string, AudioBuffer>
  trompetteTenue: Record<string, AudioBuffer>
  /** Basse synthé (house). */
  basseSynthe: Record<string, AudioBuffer>
  /** Basse 808 (rap) : une seule prise, transposée note par note. */
  basse808: Record<string, AudioBuffer>
  /** Ad-libs du rappeur (« ayy », « yeah »…), par nom. */
  adlibs: Record<string, AudioBuffer>
  /**
   * Compléments, chargés après le reste (le synthé joue ces sons en attendant) : notes tenues qui bouclent
   * (tenues.ts) de la voix chantée « ou », de l'orgue (soul) et du synthé (house).
   */
  chantOu?: Record<string, AudioBuffer>
  orgue?: Record<string, AudioBuffer>
  synthe?: Record<string, AudioBuffer>
}

/** Sons chargés dans un second temps (environ 600 ko), une fois la banque principale prête. */
const COMPLEMENTS = ['chantOu', 'orgue', 'synthe'] as const

let promesse: Promise<Banque | null> | null = null
let promesseComplements: Promise<void> | null = null
/** État du chargement des sons enregistrés (affiché par le diagnostic `?diag`). */
export const suiviBanque = {
  etat: 'attente' as 'attente' | 'chargement' | 'pret' | 'echec',
  erreur: '',
  complements: 'attente' as 'attente' | 'chargement' | 'pret' | 'echec',
}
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
    suiviBanque.etat = 'chargement'
    try {
      const kit = async (k: Record<VoixBatterie, string[]> & { ouvert?: string[] }): Promise<Kit> => ({
        kick: await Promise.all(k.kick.map(charger)),
        snare: await Promise.all(k.snare.map(charger)),
        hihat: await Promise.all(k.hihat.map(charger)),
        ...(k.ouvert ? { ouvert: await Promise.all(k.ouvert.map(charger)) } : {}),
      })
      const kits = await Promise.all(Object.entries(liste.batterie).map(async ([nom, k]) => [nom, await kit(k)] as const))
      const [scratch, basse, contrebasse, guitare, guitareFunk, guitareEtouffee, piano, basse808, adlibs, trompette, trompetteTenue, basseSynthe] = await Promise.all([
        Promise.all(liste.scratch.map(charger)),
        chargerNotes(liste.basse),
        chargerNotes(liste.contrebasse),
        chargerNotes(liste.guitare),
        chargerNotes(liste.guitareFunk),
        chargerNotes(liste.guitareEtouffee),
        chargerNotes(liste.piano),
        chargerNotes(liste.basse808),
        chargerNotes(liste.adlibs),
        chargerNotes(liste.trompette),
        chargerNotes(liste.trompetteTenue),
        chargerNotes(liste.basseSynthe),
      ])
      suiviBanque.etat = 'pret'
      banque = { batterie: Object.fromEntries(kits), scratch, basse, contrebasse, guitare, guitareFunk, guitareEtouffee, piano, basse808, adlibs, trompette, trompetteTenue, basseSynthe }
      void chargerComplements()
      return banque
    } catch (e) {
      console.warn('Sons enregistrés indisponibles, sons de synthèse utilisés.', e)
      suiviBanque.etat = 'echec'
      suiviBanque.erreur = String(e)
      return null
    }
  })()
  return promesse
}

/**
 * Charge (une seule fois, après la banque principale) les compléments, qui s'ajoutent à la banque dès qu'ils
 * sont prêts. Un échec n'y change rien : le synthé continue de jouer ces sons. Résolu dans tous les cas.
 */
export function chargerComplements(): Promise<void> {
  promesseComplements ??= (async () => {
    const b = await chargerBanque()
    if (!b) return
    suiviBanque.complements = 'chargement'
    try {
      const tables = await Promise.all(COMPLEMENTS.map((nom) => chargerNotes(liste[nom])))
      COMPLEMENTS.forEach((nom, i) => (b[nom] = tables[i]))
      suiviBanque.complements = 'pret'
    } catch (e) {
      console.warn('Sons complémentaires indisponibles, sons de synthèse utilisés.', e)
      suiviBanque.complements = 'echec'
    }
  })()
  return promesseComplements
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
