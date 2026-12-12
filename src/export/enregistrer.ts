// Récupérer le clip fabriqué. Trois cas :
// - page de test claude.ai : le cadre bloque téléchargements et partage ; on passe par la
//   capacité « downloads » de la plateforme (dans l'appli Claude sur iPhone, elle ouvre le menu de partage) ;
// - téléphone (site normal) : menu de partage du système (Instagram, TikTok, messageries…) ;
// - ordinateur : téléchargement du fichier.

interface Enregistreur {
  save(r: { filename: string; data: Blob }): Promise<{ status: string }>
}

let plateforme: Promise<Enregistreur | null> | null = null
/** La capacité de téléchargement de claude.ai, si la page y est affichée (sinon null). */
export function enregistreurPlateforme(): Promise<Enregistreur | null> {
  const claude = (window as unknown as { claude?: { use(n: string): Promise<unknown> } }).claude
  if (!claude?.use) return Promise.resolve(null)
  plateforme ??= claude.use('downloads').then((d) => (d as Enregistreur | null) ?? null, () => null)
  return plateforme
}

export const peutPartagerFichier = (f: File) => typeof navigator.canShare === 'function' && navigator.canShare({ files: [f] })

export function telechargerFichier(f: File, url: string) {
  const a = document.createElement('a')
  a.href = url
  a.download = f.name
  document.body.appendChild(a)
  a.click()
  a.remove()
}

/** Message à afficher pour un enregistrement refusé par la plateforme, ou null s'il n'y a rien à dire. */
export function messageRefus(e: unknown): string | null {
  const code = (e as { code?: string })?.code
  if (code === 'declined') return null
  if (code === 'host_unavailable') return 'Cette appli ne peut pas enregistrer de fichier : ouvre la page dans un navigateur pour récupérer la vidéo.'
  if (code === 'rate_limited') return 'Un enregistrement est déjà en cours, réessaie dans un instant.'
  return "L'enregistrement n'a pas abouti. Réessaie."
}
