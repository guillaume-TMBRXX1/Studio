// Niveaux des boucles : un gain par boucle (en dB, dans src/data/niveaux.json) pour que toutes
// sonnent au même volume perçu, quels que soient l'instrument, le style et les sons enregistrés.
// Le tableau est mesuré par `npm run niveaux` (à relancer après chaque ajout de sons ou de boucles).
import donnees from '../data/niveaux.json'
import { BOUCLES, type Boucle } from './catalogue'

/** Volume perçu visé pour chaque boucle, en LUFS (sonie intégrée, norme EBU R128 / BS.1770). */
export const CIBLE_LUFS: number = donnees.cible

let table: Record<string, number> | null = donnees.boucles

/** Remplace le tableau des gains (script de mesure) ; null = aucun gain, pour mesurer les boucles brutes. */
export function imposerNiveaux(t: Record<string, number> | null) {
  table = t
  medianes.clear()
}

/** Gain médian des boucles du même instrument et du même style (pour une boucle créée par le visiteur). */
const medianes = new Map<string, number>()
function gainVoisin(b: Boucle) {
  const cle = `${b.ambiance}/${b.instrument}`
  if (!medianes.has(cle)) {
    const g = BOUCLES.filter((x) => x.ambiance === b.ambiance && x.instrument === b.instrument && table![x.id] !== undefined)
      .map((x) => table![x.id])
      .sort((a, c) => a - c)
    medianes.set(cle, g.length ? g[Math.floor(g.length / 2)] : 0)
  }
  return medianes.get(cle)!
}

/** Gain d'une boucle en dB. */
export function gainBoucleDb(b: Boucle): number {
  if (!table) return 0
  return table[b.id] ?? gainVoisin(b)
}

/** Gain linéaire d'une boucle (multiplie l'amplitude de sa piste). */
export const gainBoucle = (b: Boucle) => 10 ** (gainBoucleDb(b) / 20)
