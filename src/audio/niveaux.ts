// Niveaux des boucles : un gain par boucle (en dB, dans src/data/niveaux.json) pour que toutes
// sonnent au même volume perçu, quels que soient l'instrument, le style et les sons enregistrés.
// Le tableau est mesuré par `npm run niveaux` (à relancer après chaque ajout de sons ou de boucles).
// Une humeur change le jeu (batterie en demi-tempo, basse tenue…) : chaque boucle a aussi une correction
// par humeur (`humeurs`), mesurée de la même façon, pour garder le même volume dans toutes les humeurs.
import donnees from '../data/niveaux.json'
import { BOUCLES, type Boucle } from './catalogue'
import { humeurCourante } from './styles'

/** Volume perçu visé pour chaque boucle, en LUFS (sonie intégrée, norme EBU R128 / BS.1770). */
export const CIBLE_LUFS: number = donnees.cible

type Table = Record<string, number>
let table: Table | null = donnees.boucles
let corrections: Record<string, Table> = (donnees as { humeurs?: Record<string, Table> }).humeurs ?? {}

/**
 * Remplace le tableau des gains (script de mesure) ; null = aucun gain, pour mesurer les boucles brutes.
 * `humeurs` : corrections par humeur (absentes = aucune).
 */
export function imposerNiveaux(t: Table | null, humeurs: Record<string, Table> = {}) {
  table = t
  corrections = humeurs
  medianes.clear()
}

/** Gain médian des boucles du même instrument et du même style (pour une boucle créée par le visiteur). */
const medianes = new Map<string, number>()
function gainVoisin(b: Boucle, t: Table, nom: string) {
  const cle = `${nom}|${b.ambiance}/${b.instrument}`
  if (!medianes.has(cle)) {
    const g = BOUCLES.filter((x) => x.ambiance === b.ambiance && x.instrument === b.instrument && t[x.id] !== undefined)
      .map((x) => t[x.id])
      .sort((a, c) => a - c)
    medianes.set(cle, g.length ? g[Math.floor(g.length / 2)] : 0)
  }
  return medianes.get(cle)!
}

/** Gain d'une boucle en dB (avec la correction de l'humeur jouée). */
export function gainBoucleDb(b: Boucle): number {
  if (!table) return 0
  const h = humeurCourante()
  const c = h && corrections[h.id]
  return (table[b.id] ?? gainVoisin(b, table, '')) + (c ? c[b.id] ?? gainVoisin(b, c, h.id) : 0)
}

/** Gain linéaire d'une boucle (multiplie l'amplitude de sa piste). */
export const gainBoucle = (b: Boucle) => 10 ** (gainBoucleDb(b) / 20)
