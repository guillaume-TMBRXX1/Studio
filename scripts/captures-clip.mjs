// Captures du clip (phase 6) : une image au milieu de chaque plan du réalisateur, cadrée sur le 9:16.
// Usage : npm run build && node scripts/captures-clip.mjs   → scripts/captures/clip-XX.png
// Variables : APPAREIL=ordinateur (par défaut : téléphone), QUALITE=basse|moyenne|haute.
import { createRequire } from 'node:module'
import { spawn } from 'node:child_process'
import { mkdirSync } from 'node:fs'
const { chromium, devices } = createRequire(import.meta.url)('playwright')

const PORT = 4186
const BASE = `http://localhost:${PORT}`
const attendre = (ms) => new Promise((r) => setTimeout(r, ms))
mkdirSync('scripts/captures', { recursive: true })
const serveur = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'ignore' })
for (let i = 0; i < 50; i++) { try { await fetch(BASE); break } catch { await attendre(200) } }
const nav = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] })
const ordinateur = process.env.APPAREIL === 'ordinateur'
const ctx = await nav.newContext(ordinateur ? { viewport: { width: 1280, height: 800 } } : { ...devices['iPhone 13'] })
const page = await ctx.newPage()
const erreurs = []
page.on('pageerror', (e) => erreurs.push(e.message))
try {
  await page.goto(`${BASE}/?qualite=${process.env.QUALITE ?? 'basse'}&accueil=0`)
  await page.waitForFunction(() => window.__rendu && window.__studio, null, { timeout: 120000 })
  await page.getByRole('button', { name: /^Batterie/ }).click()
  await page.evaluate(() => {
    const st = window.__studio.useAudio.getState()
    for (const [i, b] of Object.entries({ basse: 'bas-02', guitare: 'gui-01', piano: 'pia-01', chant: 'cha-01' })) st.choisirBoucle(i, b)
  })
  await attendre(1500)
  await page.getByRole('button', { name: 'Générer le clip' }).click()
  await page.waitForSelector('.cadre-clip')
  const tournage = await page.evaluate(() => window.__tournage)
  for (const [k, p] of tournage.prises.entries()) {
    const milieu = Math.min(p.debut + (p.fin - p.debut) * 0.6, 24.9)
    await page.waitForFunction((m) => window.__camera.mesures >= m || window.__studio.useAudio.getState().morceauFini, milieu, { timeout: 40000 })
    const r = await page.evaluate(() => { const b = document.querySelector('.cadre-clip').getBoundingClientRect(); return { x: b.x, y: b.y, width: b.width, height: b.height } })
    await page.screenshot({ path: `scripts/captures/clip-${String(k).padStart(2, '0')}.png`, clip: r })
    console.log(`clip-${String(k).padStart(2, '0')}  mesure ${p.debut}–${p.fin.toFixed(1)}  ${p.section.padEnd(12)} ${p.type.padEnd(10)} ${p.vedette ?? p.sujets.join('+')}`)
  }
  await page.screenshot({ path: 'scripts/captures/clip-ecran.png' })
  console.log(erreurs.length ? 'Erreurs : ' + erreurs.join(' | ') : 'Aucune erreur.')
} finally {
  await nav.close()
  serveur.kill()
}
