// Palette des maquettes : couleurs des studios et des personnages.
import * as THREE from 'three'

/** Les 6 couleurs de studio proposées à l'utilisateur. */
export const STUDIOS = {
  bleu: { nom: 'Bleu', hex: '#3F70D6' },
  peche: { nom: 'Pêche', hex: '#F2C7A2' },
  ocre: { nom: 'Ocre', hex: '#D9A24E' },
  sauge: { nom: 'Vert sauge', hex: '#A6BA94' },
  lilas: { nom: 'Lilas', hex: '#BBAEDB' },
  blanc: { nom: 'Blanc cassé', hex: '#EFEBE4' },
} as const

export type StudioId = keyof typeof STUDIOS

/** Couleur « pâte à modeler » de chaque musicien. */
export const PERSOS = {
  batteur: '#C76A4C', // terracotta
  bassiste: '#93AF80', // vert sauge
  guitariste: '#F1ECE1', // blanc cassé
  pianiste: '#F3A057', // orange abricot
  chanteur: '#A9CFF3', // bleu ciel
} as const

/** Décale une couleur en teinte / saturation / luminosité (ton sur ton). */
export function nuance(hex: string, dh = 0, ds = 0, dl = 0): string {
  const c = new THREE.Color(hex)
  c.offsetHSL(dh, ds, dl)
  return '#' + c.getHexString()
}

/** Palette d'instruments dérivée de la couleur du studio. */
export function tonsInstruments(studioHex: string) {
  const hsl = { h: 0, s: 0, l: 0 }
  new THREE.Color(studioHex).getHSL(hsl)
  // Sur un studio très clair, on fonce davantage pour garder du contraste.
  const fonce = hsl.l > 0.8 ? -0.3 : -0.17
  return {
    coque: nuance(studioHex, 0, 0.08, fonce),
    peau: nuance(studioHex, 0.02, 0.05, 0.13),
    clair: nuance(studioHex, 0, -0.05, 0.22),
    sombre: nuance(studioHex, 0, -0.05, fonce - 0.2),
    metal: nuance(studioHex, 0, -0.12, 0.1),
    cymbale: nuance(studioHex, 0.03, 0.12, 0.12),
  }
}
