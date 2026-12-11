// Vidéo du travelling latéral sur le clavier (plan 4 du clip), en 9:16.
// Usage : npm run build && node scripts/video-travelling.mjs
import { createRequire } from 'node:module'
import { spawn, execFileSync } from 'node:child_process'
import { mkdirSync, rmSync } from 'node:fs'
const { chromium } = createRequire(import.meta.url)('playwright')

const PORT = 4175
const IMAGES = 72 // 3 secondes à 24 images/s
const SORTIE = new URL('../captures/', import.meta.url).pathname
const TMP = new URL('../.images-video/', import.meta.url).pathname
rmSync(TMP, { recursive: true, force: true })
mkdirSync(TMP, { recursive: true })

const serveur = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'ignore' })
const attendre = (ms) => new Promise((r) => setTimeout(r, ms))
for (let i = 0; i < 50; i++) { try { await fetch(`http://localhost:${PORT}`); break } catch { await attendre(200) } }

const nav = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
try {
  const page = await nav.newPage({ viewport: { width: 720, height: 1280 }, deviceScaleFactor: 1 })
  await page.addInitScript(() => { window.__t = 0 })
  await page.goto(`http://localhost:${PORT}/clip/4`)
  await page.waitForFunction(() => (window.__scenesPretes ?? 0) >= 1, null, { timeout: 180000 })
  for (let i = 0; i < IMAGES; i++) {
    // On avance __t puis on attend deux nouvelles images rendues avant la capture.
    const n = await page.evaluate((t) => { window.__t = t; return window.__tempsImages.length }, i / (IMAGES - 1))
    await page.waitForFunction((n0) => window.__tempsImages.length >= n0 + 2, n, { timeout: 60000, polling: 50 })
    await page.screenshot({ path: `${TMP}${String(i).padStart(3, '0')}.png` })
  }
} finally {
  await nav.close()
  serveur.kill()
}
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', '24', '-i', `${TMP}%03d.png`,
  '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '18', '-movflags', '+faststart', `${SORTIE}08-clip-4-travelling-clavier.mp4`])
rmSync(TMP, { recursive: true, force: true })
console.log('Vidéo écrite : captures/08-clip-4-travelling-clavier.mp4')
