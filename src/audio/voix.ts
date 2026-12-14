// Effets de voix du chanteur (liste affichée dans l'interface). Module léger, sans Tone.js :
// l'interface peut s'afficher avant que le moteur audio soit chargé.
export type EffetVoix = 'aucun' | 'grave' | 'aigu' | 'robot' | 'echo' | 'cathedrale'
export const EFFETS_VOIX: { id: EffetVoix; nom: string }[] = [
  { id: 'aucun', nom: 'Naturelle' },
  { id: 'grave', nom: 'Grave' },
  { id: 'aigu', nom: 'Aiguë' },
  { id: 'robot', nom: 'Robot' },
  { id: 'echo', nom: 'Écho' },
  { id: 'cathedrale', nom: 'Cathédrale' },
]

/** Syllabe chantée sur chaque note (la voix de Mellow ne prononce pas encore de paroles). */
export type Syllabe = 'ah' | 'ou' | 'la' | 'da'
export const SYLLABES: { id: Syllabe; nom: string }[] = [
  { id: 'ah', nom: 'Ah' },
  { id: 'ou', nom: 'Ou' },
  { id: 'la', nom: 'La' },
  { id: 'da', nom: 'Da' },
]

/** Ad-libs du rappeur (vrais enregistrements, public/sons/adlibs/) ; numérotés de 1 à 8 dans les motifs. */
export const ADLIBS = ['ayy', 'yep', 'what', 'lets-go', 'hold-up', 'whoot', 'turn-it-up', 'yeah'] as const
export type Adlib = (typeof ADLIBS)[number]
