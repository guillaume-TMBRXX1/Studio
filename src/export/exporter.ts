// Export du clip en MP4 (phase 7). Le clip n'est pas « filmé » en temps réel : chaque image est
// calculée à un instant précis du morceau (horloge imposée), en 1080×1920, puis encodée par le
// navigateur (WebCodecs, via Mediabunny). Le son est rendu hors ligne (son.ts). Résultat : image et
// son parfaitement calés, 30 images par seconde quelle que soit la puissance de l'appareil.
import { AudioBufferSource, BufferTarget, CanvasSource, Mp4OutputFormat, Output, canEncodeAudio, canEncodeVideo } from 'mediabunny'
import { moteur } from '../audio/moteur'
import { imposerHorloge, lireHorloge } from '../director/horloge'
import { jouentA, type Plan } from '../director/arrangeur'
import { FREQUENCE, rendreSonMorceau, type ReglagesSon } from './son'
import { etatScene } from './scene'

import { HAUTEUR, LARGEUR } from './format'
export const IMAGES_PAR_SECONDE = 30
/** Le clip se prolonge un peu après le morceau, le temps de la signature. */
const QUEUE = 1.2
const DEBIT_VIDEO = 5_000_000
const DEBIT_SON = 160_000

export interface Progres {
  etape: 'son' | 'images' | 'finition'
  /** Avancement global, de 0 à 1. */
  fraction: number
  image?: number
  images?: number
  /** Estimation du temps restant, en secondes. */
  reste?: number
}


/** Message à afficher si l'appareil ne sait pas fabriquer la vidéo, sinon null. */
export async function verifierSupport(): Promise<string | null> {
  if (typeof VideoEncoder === 'undefined' || typeof VideoFrame === 'undefined')
    return 'Ce navigateur ne sait pas encore fabriquer de vidéo. Essaie avec Safari ou Chrome à jour.'
  if (!(await canEncodeVideo('avc', { width: LARGEUR, height: HAUTEUR, bitrate: DEBIT_VIDEO })))
    return 'Cet appareil ne sait pas encoder une vidéo en 1080 × 1920. Essaie depuis un autre appareil.'
  return null
}

/** Le son en AAC (lu partout, accepté par Instagram) ; encodeur de secours si le navigateur n'en a pas. */
async function codecSon(): Promise<'aac' | 'opus'> {
  const options = { numberOfChannels: 2, sampleRate: FREQUENCE, bitrate: DEBIT_SON }
  if (await canEncodeAudio('aac', options)) return 'aac'
  try {
    const { registerAacEncoder } = await import('@mediabunny/aac-encoder')
    registerAacEncoder()
    if (await canEncodeAudio('aac', options)) return 'aac'
  } catch (e) {
    console.warn('Encodeur AAC de secours indisponible', e)
  }
  return 'opus'
}

/** Rend la main au navigateur (et à React) entre deux images, sans le délai minimal de setTimeout. */
const ceder = () =>
  new Promise<void>((r) => {
    const c = new MessageChannel()
    c.port1.onmessage = () => r()
    c.port2.postMessage(0)
  })

/** Image finale : la scène, la signature du site en fin de clip, et un fondu au noir. */
function composer(ctx: CanvasRenderingContext2D, scene3d: HTMLCanvasElement, t: number, duree: number, neon: string) {
  ctx.globalAlpha = 1
  ctx.drawImage(scene3d, 0, 0, LARGEUR, HAUTEUR)
  const debut = duree - 3.4
  if (t > debut) {
    const a = Math.min(1, (t - debut) / 0.8)
    ctx.save()
    ctx.globalAlpha = a
    ctx.font = '300 46px Inter, system-ui, sans-serif'
    ;(ctx as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = '18px'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    const y = HAUTEUR - 170
    ctx.shadowColor = 'rgba(0,0,0,0.6)'
    ctx.shadowBlur = 18
    ctx.fillStyle = 'rgba(255,255,255,0.88)'
    // L'espacement des lettres s'ajoute aussi après la dernière : on recentre d'autant.
    ctx.fillText('STUDIO', LARGEUR / 2 + 9, y)
    const largeur = ctx.measureText('STUDIO').width
    ctx.shadowColor = neon
    ctx.shadowBlur = 14
    ctx.fillStyle = neon
    ctx.beginPath()
    ctx.arc(LARGEUR / 2 - largeur / 2 - 26, y, 7, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }
  const fondu = (t - (duree - 0.6)) / 0.6
  if (fondu > 0) {
    ctx.globalAlpha = Math.min(1, fondu)
    ctx.fillStyle = '#000'
    ctx.fillRect(0, 0, LARGEUR, HAUTEUR)
    ctx.globalAlpha = 1
  }
}

export interface OptionsExport {
  plan: Plan
  son: ReglagesSon
  /** Couleur des néons (pour la signature). */
  neon: string
  /** Toile 1080×1920 où l'image finale est composée (affichée en aperçu pendant l'export). */
  toile: HTMLCanvasElement
  surProgres: (p: Progres) => void
  signal: AbortSignal
  /** Pour les tests : limite la durée du clip (secondes). */
  dureeMax?: number
}

export async function exporterClip(o: OptionsExport): Promise<Blob> {
  const etat = etatScene()
  if (!etat) throw new Error('Scène 3D indisponible')
  const duree = Math.min(o.plan.secondes + QUEUE, o.dureeMax ?? Infinity)
  const nbImages = Math.round(duree * IMAGES_PAR_SECONDE)
  const abandon = () => {
    if (o.signal.aborted) throw new DOMException('Export annulé', 'AbortError')
  }
  await document.fonts?.load('300 46px Inter').catch(() => {})

  // La scène 3D cesse de s'afficher en continu : tout le processeur va à la fabrication.
  const gl = etat.gl
  const avant = { dpr: gl.getPixelRatio(), largeur: etat.size.width, hauteur: etat.size.height, boucle: etat.frameloop, fini: moteur.morceauFini }
  etat.setFrameloop('never')
  const plan = o.plan
  const sortie = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target: new BufferTarget() })
  try {
    // 1. Le son, rendu hors ligne.
    // Le navigateur ne dit pas où en est ce calcul : la barre avance doucement d'après une estimation
    // (≈ un tiers de la durée du clip), sans jamais dépasser l'étape suivante.
    const debutSon = performance.now()
    const estimation = duree * 0.35
    const minuterie = setInterval(() => {
      const t = (performance.now() - debutSon) / 1000
      o.surProgres({ etape: 'son', fraction: 0.02 + 0.09 * (1 - Math.exp(-t / estimation)) })
    }, 250)
    let audio: AudioBuffer
    try {
      audio = await rendreSonMorceau(plan, o.son, duree)
    } finally {
      clearInterval(minuterie)
    }
    abandon()

    // 2. Préparation de l'encodage.
    const video = new CanvasSource(o.toile, { codec: 'avc', bitrate: DEBIT_VIDEO, keyFrameInterval: 2 })
    sortie.addVideoTrack(video, { frameRate: IMAGES_PAR_SECONDE })
    const piste = new AudioBufferSource({ codec: await codecSon(), bitrate: DEBIT_SON })
    sortie.addAudioTrack(piste)
    await sortie.start()
    await piste.add(audio)
    o.surProgres({ etape: 'son', fraction: 0.12 })

    // 3. Les images : la scène est rendue en 1080×1920, image après image, à l'instant voulu.
    const ctx = o.toile.getContext('2d')!
    // Le temps de la scène 3D continue depuis sa valeur actuelle (sinon le premier pas serait négatif).
    const origine = etat.clock.elapsedTime + 1
    moteur.niveauImpose = (inst) => {
      const m = lireHorloge().mesure
      const jouent = m === plan.accordFinal.mesure ? plan.accordFinal.instruments : jouentA(plan, m)
      return jouent.includes(inst) ? 0.55 : 0
    }
    gl.setPixelRatio(1)
    gl.setSize(LARGEUR, HAUTEUR, false)
    const debut = performance.now()
    for (let i = 0; i < nbImages; i++) {
      abandon()
      const t = i / IMAGES_PAR_SECONDE
      imposerHorloge({ secondes: t, enLecture: t < plan.secondes, tempo: plan.tempo })
      moteur.morceauFini = t >= plan.secondes
      etat.advance(origine + t)
      composer(ctx, gl.domElement, t, duree, o.neon)
      await video.add(t, 1 / IMAGES_PAR_SECONDE)
      if (i % 3 === 0 || i === nbImages - 1) {
        const ecoule = (performance.now() - debut) / 1000
        o.surProgres({ etape: 'images', fraction: 0.12 + 0.83 * ((i + 1) / nbImages), image: i + 1, images: nbImages, reste: (ecoule / (i + 1)) * (nbImages - i - 1) })
      }
      // Laisse React monter les musiciens qui entrent, et l'interface afficher l'avancement.
      await ceder()
    }
    abandon()
    o.surProgres({ etape: 'finition', fraction: 0.97 })
    await sortie.finalize()
  } catch (e) {
    await sortie.cancel().catch(() => {})
    throw e
  } finally {
    imposerHorloge(null)
    moteur.niveauImpose = null
    moteur.morceauFini = avant.fini
    gl.setPixelRatio(avant.dpr)
    gl.setSize(avant.largeur, avant.hauteur, false)
    etat.setFrameloop(avant.boucle)
  }
  o.surProgres({ etape: 'finition', fraction: 1 })
  const octets = (sortie.target as BufferTarget).buffer
  if (!octets) throw new Error('Fichier vidéo vide')
  return new Blob([octets], { type: 'video/mp4' })
}
