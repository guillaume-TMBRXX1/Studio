import { createHash } from 'node:crypto'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

/**
 * Empreinte du contenu de chaque modèle 3D (public/models) : ajoutée à son adresse (`?v=`), elle force le
 * navigateur à recharger un modèle remplacé sous le même nom, malgré le cache d'un jour sur /models.
 */
function empreintesModeles(): Record<string, string> {
  const res: Record<string, string> = {}
  const parcourir = (dossier: string, url: string) => {
    for (const e of readdirSync(dossier, { withFileTypes: true })) {
      if (e.isDirectory()) parcourir(join(dossier, e.name), `${url}/${e.name}`)
      else if (e.name.endsWith('.glb')) res[`${url}/${e.name}`] = createHash('sha1').update(readFileSync(join(dossier, e.name))).digest('hex').slice(0, 10)
    }
  }
  parcourir(join(__dirname, 'public/models'), '/models')
  return res
}

export default defineConfig({
  plugins: [react()],
  define: { __EMPREINTES_MODELES__: JSON.stringify(empreintesModeles()) },
  // host: true → le site est aussi joignable depuis un téléphone sur le même Wi-Fi.
  server: { port: 5180, host: true },
  preview: { port: 4180, host: true },
})
