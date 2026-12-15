// Journal des erreurs de la page, pour le diagnostic (`?diag`) : branché au tout début du programme.
export const erreurs: string[] = []

export function brancherJournal() {
  const noter = (texte: string) => {
    erreurs.push(`${(performance.now() / 1000).toFixed(1)} s · ${texte}`)
    if (erreurs.length > 8) erreurs.shift()
  }
  addEventListener('error', (e) => noter(e.message))
  addEventListener('unhandledrejection', (e) => noter(String(e.reason)))
  const avertir = console.warn.bind(console)
  console.warn = (...args: unknown[]) => {
    noter(args.map(String).join(' '))
    avertir(...args)
  }
}
