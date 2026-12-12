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
