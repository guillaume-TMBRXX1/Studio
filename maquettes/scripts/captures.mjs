// Captures d'écran des maquettes avec Playwright (chromium headless + WebGL logiciel).
// Usage : npm run build && npm run captures   (ou : node scripts/captures.mjs [filtre])
import { createRequire } from 'node:module'
// Playwright est préinstallé globalement : on le charge via require (qui suit NODE_PATH).
const { chromium } = createRequire(import.meta.url)('playwright')
import { spawn } from 'node:child_process'
import { mkdirSync } from 'node:fs'

const PORT = 4173
const BASE = `http://localhost:${PORT}`
const SORTIE = new URL('../captures/', import.meta.url).pathname
mkdirSync(SORTIE, { recursive: true })

const MOBILE = { width: 390, height: 844, dsf: 2 }
const FICHE = { width: 1600, height: 1000, dsf: 1.5 }
const ECRANS = [
  { fichier: 'fiche-01-batteur.png', route: '/personnage/batteur', ...FICHE },
  { fichier: 'fiche-02-bassiste.png', route: '/personnage/bassiste', ...FICHE },
  { fichier: 'fiche-03-guitariste.png', route: '/personnage/guitariste', ...FICHE },
  { fichier: 'fiche-04-pianiste.png', route: '/personnage/pianiste', ...FICHE },
  { fichier: 'fiche-05-chanteur.png', route: '/personnage/chanteur', ...FICHE },
  { fichier: 'robot-01-nebule.png', route: '/robot/nebule', width: 1600, height: 1000, dsf: 1.5 },
  { fichier: 'robot-02-brutus.png', route: '/robot/brutus', width: 1600, height: 1000, dsf: 1.5 },
  { fichier: 'robot-03-pixel.png', route: '/robot/pixel', width: 1600, height: 1000, dsf: 1.5 },
  { fichier: 'robot-04-pogo.png', route: '/robot/pogo', width: 1600, height: 1000, dsf: 1.5 },
  { fichier: 'robot-05-mellow.png', route: '/robot/mellow', width: 1600, height: 1000, dsf: 1.5 },
  { fichier: 'robots-groupe.png', route: '/robots', width: 1600, height: 900, dsf: 1.5 },
  { fichier: 'modele-nebule.png', route: '/modele/nebule', width: 1600, height: 800, dsf: 1.5 },
  { fichier: '01-personnages.png', route: '/personnages', width: 1600, height: 900, dsf: 1.5 },
  { fichier: '02-accueil.png', route: '/accueil', ...MOBILE },
  { fichier: '03-studio-vide.png', route: '/studio-vide', ...MOBILE },
  { fichier: '04-studio-complet.png', route: '/studio-complet', ...MOBILE },
  { fichier: '05-clip-1-plan-large.png', route: '/clip/1', width: 1080, height: 1920, dsf: 1 },
  { fichier: '06-clip-2-chanteur.png', route: '/clip/2', width: 1080, height: 1920, dsf: 1 },
  { fichier: '07-clip-3-plongee-batterie.png', route: '/clip/3', width: 1080, height: 1920, dsf: 1 },
  { fichier: '08-clip-4-travelling-clavier.png', route: '/clip/4', width: 1080, height: 1920, dsf: 1 },
  { fichier: '09-partage.png', route: '/partage', ...MOBILE },
]

const filtre = process.argv[2]

// Serveur de prévisualisation Vite (après « npm run build »).
const serveur = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'ignore' })
const attendre = (ms) => new Promise((r) => setTimeout(r, ms))
for (let i = 0; i < 50; i++) {
  try { await fetch(BASE); break } catch { await attendre(200) }
}

const navigateur = await chromium.launch({
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'],
})
try {
  for (const e of ECRANS) {
    if (filtre && !e.fichier.includes(filtre)) continue
    const page = await navigateur.newPage({ viewport: { width: e.width, height: e.height }, deviceScaleFactor: e.dsf })
    page.on('pageerror', (err) => console.error('  erreur page :', err.message))
    page.on('console', (m) => { if (m.type() === 'error') console.error('  console :', m.text()) })
    const t0 = Date.now()
    await page.goto(BASE + e.route)
    await page.evaluate(() => document.fonts.ready)
    // On attend que chaque scène 3D ait rendu plusieurs images.
    await page.waitForFunction(() => (window.__scenesPretes ?? 0) >= 1, null, { timeout: 180000 })
    await attendre(800)
    if (process.env.DIAG) console.log('  images (ms) :', await page.evaluate(() => window.__tempsImages))
    await page.screenshot({ path: SORTIE + e.fichier })
    console.log(`${e.fichier}  (${((Date.now() - t0) / 1000).toFixed(1)} s)`)
    await page.close()
  }
} finally {
  await navigateur.close()
  serveur.kill()
}
