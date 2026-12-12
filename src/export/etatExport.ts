// État de l'export vidéo (Zustand) : lancement, avancement, annulation, fichier obtenu.
import { create } from 'zustand'
import { INSTRUMENTS } from '../audio/catalogue'
import { useAudio } from '../audio/etat'
import { useStudio } from '../ui/etatStudio'
import { NEONS } from '../scene/config'
import type { Progres } from './exporter'
import { HAUTEUR, LARGEUR } from './format'

export const NOM_FICHIER = 'studio-clip.mp4'

interface EtatExport {
  etat: 'inactif' | 'en-cours' | 'pret' | 'erreur'
  progres: Progres | null
  /** Toile où l'image finale est composée (aperçu pendant la fabrication). */
  toile: HTMLCanvasElement | null
  fichier: File | null
  url: string | null
  erreur: string | null
  /** Durée réelle de la fabrication, en secondes (affichée et utile aux tests). */
  dureeFabrication: number
  lancer(options?: { dureeMax?: number }): Promise<void>
  annuler(): void
  fermer(): void
}

let controleur: AbortController | null = null

export const useExport = create<EtatExport>((set, get) => ({
  etat: 'inactif',
  progres: null,
  toile: null,
  fichier: null,
  url: null,
  erreur: null,
  dureeFabrication: 0,

  async lancer(options) {
    if (get().etat === 'en-cours') return
    const audio = useAudio.getState()
    const plan = audio.morceau
    if (!plan) return
    get().fermer()
    set({ etat: 'en-cours', progres: { etape: 'son', fraction: 0 } })
    // L'encodeur vidéo n'est chargé qu'au premier export (allège l'ouverture de la page).
    const { exporterClip, verifierSupport } = await import('./exporter')
    const probleme = await verifierSupport()
    if (probleme) {
      set({ etat: 'erreur', erreur: probleme })
      return
    }
    // La musique s'arrête : l'export la rejoue lui-même, hors temps réel.
    if (audio.enLecture) audio.arreter()
    const toile = document.createElement('canvas')
    toile.width = LARGEUR
    toile.height = HAUTEUR
    controleur = new AbortController()
    set({ etat: 'en-cours', progres: { etape: 'son', fraction: 0 }, toile, erreur: null })
    const debut = performance.now()
    try {
      const blob = await exporterClip({
        plan,
        son: { volumes: Object.fromEntries(INSTRUMENTS.map((i) => [i, audio.pistes[i].volume])) as Record<(typeof INSTRUMENTS)[number], number>, effetVoix: audio.effetVoix },
        neon: NEONS[useStudio.getState().neon].hex,
        toile,
        surProgres: (progres) => set({ progres }),
        signal: controleur.signal,
        // Les tests peuvent raccourcir le clip (window.__dureeMaxExport, en secondes).
        dureeMax: options?.dureeMax ?? (window as unknown as { __dureeMaxExport?: number }).__dureeMaxExport,
      })
      const fichier = new File([blob], NOM_FICHIER, { type: 'video/mp4' })
      set({ etat: 'pret', fichier, url: URL.createObjectURL(fichier), toile: null, dureeFabrication: (performance.now() - debut) / 1000 })
    } catch (e) {
      if ((e as DOMException)?.name === 'AbortError') set({ etat: 'inactif', progres: null, toile: null })
      else {
        console.error(e)
        set({ etat: 'erreur', toile: null, erreur: 'La fabrication de la vidéo a échoué. Réessaie ; si le problème revient, essaie depuis un autre appareil.' })
      }
    } finally {
      controleur = null
    }
  },
  annuler() {
    controleur?.abort()
  },
  fermer() {
    const url = get().url
    if (url) URL.revokeObjectURL(url)
    set({ etat: 'inactif', progres: null, fichier: null, url: null, erreur: null, toile: null })
  },
}))
