// Noms de notes ↔ numéros MIDI (60 = do central, « C4 »), sans Tone.js.
const DEMI_TONS: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }
const NOMS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']

/** « A3 », « C#4 », « Bb2 » → numéro MIDI (0 si le nom est inconnu). */
export function midi(note: string): number {
  const m = /^([A-G])([#b]?)(-?\d+)$/.exec(note)
  if (!m) return 0
  return 12 * (Number(m[3]) + 1) + DEMI_TONS[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0)
}

/** Numéro MIDI → nom de note (avec dièses, comme Tone.js : 61 → « C#4 »). */
export const nomNote = (n: number) => NOMS[((n % 12) + 12) % 12] + (Math.floor(n / 12) - 1)

/** Transpose une note d'un nombre de demi-tons. */
export const transposer = (note: string, demiTons: number) => nomNote(midi(note) + demiTons)
