// Planches d'animation : chaque musicien en gros plan, à plusieurs instants précis du morceau,
// calculés image par image comme dans la vidéo exportée (horloge imposée, 30 images/s).
// Usage : npm run build && node scripts/captures-animation.mjs [instants en secondes…]
// Résultat : scripts/captures/anim-<robot>.png (une planche par robot).
import { createRequire } from 'node:module'
import { spawn } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
const { chromium } = createRequire(import.meta.url)('playwright')

const PORT = 4193
const BASE = `http://localhost:${PORT}`
const attendre = (ms) => new Promise((r) => setTimeout(r, ms))
const INSTANTS = process.argv.slice(2).map(Number).filter((x) => !Number.isNaN(x))
const instants = INSTANTS.length ? INSTANTS : [5.0, 5.15, 5.3, 5.45, 12.2, 12.5, 21.4, 21.7]
mkdirSync('scripts/captures', { recursive: true })
const serveur = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'ignore' })
for (let i = 0; i < 50; i++) { try { await fetch(BASE); break } catch { await attendre(200) } }
const nav = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] })
const page = await nav.newPage({ viewport: { width: 900, height: 700 } })
const erreurs = []
page.on('pageerror', (e) => erreurs.push(e.message))
try {
  await page.goto(`${BASE}/?qualite=basse&accueil=0`)
  await page.waitForFunction(() => window.__rendu && window.__studio, null, { timeout: 120000 })
  await page.getByRole('button', { name: /^Batterie/ }).click()
  await page.evaluate(() => {
    const st = window.__studio.useAudio.getState()
    for (const [i, b] of Object.entries({ basse: 'bas-02', guitare: 'gui-01', piano: 'pia-01', chant: 'cha-01' })) st.choisirBoucle(i, b)
  })
  await attendre(2500)
  const robots = { batterie: 'pogo', basse: 'brutus', guitare: 'nebule', piano: 'pixel', chant: 'mellow' }
  for (const [inst, id] of Object.entries(robots)) {
    const images = []
    for (const t of instants) {
      const url = await page.evaluate(async ({ t, id }) => {
        const S = window.__studio
        const etat = S.etatScene()
        etat.setFrameloop('never')
        S.moteur.niveauImpose = () => 0.55
        const origine = etat.clock.elapsedTime + 1
        // 20 images avant l'instant voulu, pour que les ressorts soient dans leur état réel.
        for (let k = 20; k >= 0; k--) {
          const s = t - k / 30
          S.imposerHorloge({ secondes: s, enLecture: true, tempo: 100 })
          etat.advance(origine + s)
        }
        const { repere, PLACES } = S.config
        const ry = PLACES[id].ry
        const cible = repere(id, [0, 1.0, 0.1])
        const cam = etat.camera
        cam.position.set(cible[0] + Math.sin(ry) * 3.2 - Math.cos(ry) * 0.7, cible[1] + 0.3, cible[2] + Math.cos(ry) * 3.2 + Math.sin(ry) * 0.7)
        cam.lookAt(cible[0], cible[1], cible[2])
        cam.updateMatrixWorld()
        etat.gl.render(etat.scene, cam)
        const c = document.createElement('canvas')
        c.width = 360
        c.height = 440
        const x = c.getContext('2d')
        const src = etat.gl.domElement
        const w = src.height * (360 / 440)
        x.drawImage(src, (src.width - w) / 2, 0, w, src.height, 0, 0, 360, 440)
        x.fillStyle = '#fff'
        x.font = '16px sans-serif'
        x.fillText(`${t.toFixed(2)} s · ${window.__anim[id]?.figure ?? ''}`, 10, 22)
        return c.toDataURL('image/png')
      }, { t, id })
      images.push(url)
    }
    // Planche : les instants côte à côte.
    const planche = await page.evaluate(async (images) => {
      const c = document.createElement('canvas')
      c.width = 360 * Math.min(4, images.length)
      c.height = 440 * Math.ceil(images.length / 4)
      const x = c.getContext('2d')
      for (let i = 0; i < images.length; i++) {
        const im = new Image()
        im.src = images[i]
        await im.decode()
        x.drawImage(im, (i % 4) * 360, Math.floor(i / 4) * 440)
      }
      return c.toDataURL('image/png')
    }, images)
    writeFileSync(`scripts/captures/anim-${id}.png`, Buffer.from(planche.split(',')[1], 'base64'))
    console.log(`planche ${id} écrite`)
  }
  if (erreurs.length) console.log('Erreurs :', erreurs.slice(0, 3).join(' | '))
} finally {
  await nav.close()
  serveur.kill()
}
