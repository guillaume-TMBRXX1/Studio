// Accès à la scène 3D pour l'export vidéo (renseigné par le composant BrancheExport, dans le Canvas).
// Module léger, séparé de exporter.ts pour que l'encodeur vidéo ne soit chargé qu'à l'export.
import type { RootState } from '@react-three/fiber'

let acces: (() => RootState) | null = null
export function brancherScene(get: (() => RootState) | null) {
  acces = get
}
export const etatScene = () => acces?.() ?? null
