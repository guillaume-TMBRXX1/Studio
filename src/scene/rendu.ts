// Détection d'un rendu 3D « logiciel » : le navigateur dessine la scène avec le processeur au lieu
// de la carte graphique (accélération matérielle désactivée dans Edge ou Chrome, pilote graphique
// bloqué, bureau à distance, machine virtuelle). Chaque image coûte alors très cher : la page devient
// saccadée et le reste du programme (dont la programmation des notes) attend son tour.

let resultat: boolean | null = null

const LOGICIELS = /swiftshader|llvmpipe|softpipe|software|basic render driver/i

/** Vrai si la 3D est dessinée sans carte graphique (calculé une seule fois). */
export function renduLogiciel(): boolean {
  if (resultat !== null) return resultat
  const forcee = new URLSearchParams(location.search).get('logiciel')
  if (forcee !== null) return (resultat = forcee !== '0')
  resultat = false
  try {
    const toile = document.createElement('canvas')
    // Le navigateur refuse ce contexte quand le rendu serait « très lent » (rendu logiciel).
    const rapide = toile.getContext('webgl2', { failIfMajorPerformanceCaveat: true }) ?? toile.getContext('webgl', { failIfMajorPerformanceCaveat: true })
    if (!rapide) resultat = true
    else {
      const info = rapide.getExtension('WEBGL_debug_renderer_info')
      const nom = info ? String(rapide.getParameter(info.UNMASKED_RENDERER_WEBGL)) : ''
      resultat = LOGICIELS.test(nom)
    }
    rapide?.getExtension('WEBGL_lose_context')?.loseContext()
  } catch {
    resultat = false
  }
  return resultat
}

/** Densité de pixels maximale en rendu logiciel : image un peu floue, mais trois fois moins de calcul. */
export const DPR_LOGICIEL = 0.6
