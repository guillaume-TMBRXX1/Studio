// « Surprends-moi » : compose au hasard un mélange qui sonne bien.
// Règles (toutes les boucles sont déjà dans la même tonalité et au même tempo) :
// - une énergie commune (1 calme → 3 intense) ; chaque boucle choisie en est proche ;
// - batterie et basse toujours présentes (la fondation), puis guitare, piano et chant au hasard,
//   avec au moins trois musiciens ;
// - guitare et piano ne jouent pas tous deux en arpège (ils se marcheraient dessus) ;
// - pas de guitare saturée (« crunch », « sature ») dans un mélange calme ;
// - jamais deux fois de suite le même mélange.
import { sonDe } from '../audio/motifs'
import { INSTRUMENTS, bouclesDe, type Boucle, type Instrument, type MotifHarmonie } from '../audio/catalogue'

export type Melange = Record<Instrument, string | null>

const PRESENCE: Record<Instrument, number> = { batterie: 1, basse: 1, guitare: 0.75, piano: 0.65, chant: 0.7 }

function tirer<T>(elements: T[], poids: (e: T) => number, alea: () => number): T | null {
  const total = elements.reduce((s, e) => s + poids(e), 0)
  if (total <= 0) return null
  let r = alea() * total
  for (const e of elements) {
    r -= poids(e)
    if (r <= 0) return e
  }
  return elements[elements.length - 1]
}

const jeu = (b: Boucle) => (b.motif as MotifHarmonie).jeu
const son = (b: Boucle) => (b.motif as MotifHarmonie).son

function unMelange(alea: () => number): Melange {
  const energie = 1 + Math.floor(alea() * 3)
  const presents = INSTRUMENTS.filter((i) => alea() < PRESENCE[i])
  // Au moins trois musiciens : on complète au hasard.
  while (presents.length < 3) {
    const manquants = INSTRUMENTS.filter((i) => !presents.includes(i))
    presents.push(manquants[Math.floor(alea() * manquants.length)])
  }
  const m = Object.fromEntries(INSTRUMENTS.map((i) => [i, null])) as Melange
  let guitare: Boucle | null = null
  for (const inst of INSTRUMENTS) {
    if (!presents.includes(inst)) continue
    const choisie = tirer(
      bouclesDe(inst),
      (b) => {
        const ecart = Math.abs(b.intensite - energie)
        let p = ecart === 0 ? 3 : ecart === 1 ? 1 : 0
        if (inst === 'guitare' && (son(b) === 'crunch' || sonDe(b) === 'sature') && energie === 1) p = 0
        if (inst === 'piano' && guitare && jeu(guitare) === 'arpege' && jeu(b) === 'arpege') p = 0
        return p
      },
      alea,
    )
    m[inst] = choisie?.id ?? null
    if (inst === 'guitare') guitare = choisie
  }
  return m
}

/** Un mélange différent de `actuel`. `alea` est remplaçable pour les tests. */
export function surprendre(actuel?: Partial<Melange>, alea: () => number = Math.random): Melange {
  let m = unMelange(alea)
  for (let essai = 0; essai < 20 && actuel && INSTRUMENTS.every((i) => (actuel[i] ?? null) === m[i]); essai++) m = unMelange(alea)
  return m
}
