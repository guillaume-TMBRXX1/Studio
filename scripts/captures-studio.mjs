// Captures du studio 3D (phase 2) en ordinateur et en téléphone, avec mesure de la charge de rendu.
// Usage : npm run build && node scripts/captures-studio.mjs  → images dans scripts/captures/
import { createRequire } from 'node:module'
import { spawn } from 'node:child_process'
import { mkdirSync } from 'node:fs'
const { chromium, devices } = createRequire(import.meta.url)('playwright')

const PORT = 4181
const BASE = `http://localhost:${PORT}`
const attendre = (ms) => new Promise((r) => setTimeout(r, ms))
mkdirSync('scripts/captures', { recursive: true })
const serveur = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'ignore' })
for (let i = 0; i < 50; i++) { try { await fetch(BASE); break } catch { await attendre(200) } }

const nav = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] })
const cas = [
  { nom: 'ordinateur', ctx: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 }, qualite: 'haute' },
  { nom: 'telephone', ctx: { ...devices['iPhone 13'] }, qualite: 'moyenne' },
  { nom: 'telephone-basse', ctx: { ...devices['iPhone 13'] }, qualite: 'basse' },
]
const filtre = process.argv[2]
let erreurs = 0
for (const c of cas) {
  if (filtre && !c.nom.includes(filtre)) continue
  const ctx = await nav.newContext(c.ctx)
  const page = await ctx.newPage()
  page.on('pageerror', (e) => { erreurs++; console.log('ERREUR', e.message, process.env.PILE ? e.stack : '') })
  page.on('console', (m) => { if (m.type() === 'error') { erreurs++; console.log('console', m.text()) } })
  await page.goto(`${BASE}/?qualite=${c.qualite}&accueil=0`)
  await page.waitForFunction(() => window.__rendu, null, { timeout: 120000 })
  // Les cinq musiciens entrent en scène (le dernier touché ouvre son panneau).
  for (const nom of ['Batterie', 'Basse', 'Guitare', 'Piano', 'Chant']) await page.getByRole('button', { name: new RegExp('^' + nom) }).click()
  await page.getByRole('button', { name: 'Mettre en pause' }).click()
  await page.waitForFunction(() => Object.values(window.__anim ?? {}).filter((a) => a.etat === 'attente').length === 5, null, { timeout: 60000 })
  await attendre(2500)
  const r = await page.evaluate(() => window.__rendu)
  console.log(c.nom, JSON.stringify(r))
  await page.screenshot({ path: `scripts/captures/studio-${c.nom}.png` })
  if (c.nom === 'telephone') {
    // Changement de néon et sortie d'un robot : la scène doit suivre sans erreur.
    await page.getByRole('radio', { name: 'Néons bleu' }).click()
    await page.getByRole('button', { name: 'Faire sortir Mellow' }).click()
    await attendre(2500)
    await page.screenshot({ path: `scripts/captures/studio-${c.nom}-bleu-sans-mellow.png` })
  }
  await ctx.close()
}
await nav.close()
serveur.kill()
process.exit(erreurs ? 1 : 0)
