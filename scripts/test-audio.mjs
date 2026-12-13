// Test du moteur audio (phase 1) dans Chromium headless.
// Usage : npm run build && npm test
// Vérifie : les 50 boucles sonnent (rendu hors ligne), sons enregistrés chargés et équilibrés, tempo et horloge, démarrage quantifié,
// coupure d'une piste, niveaux en temps réel, effets de voix, absence d'erreur.
import { createRequire } from 'node:module'
import { spawn } from 'node:child_process'
const { chromium } = createRequire(import.meta.url)('playwright')

const PORT = 4180
const BASE = `http://localhost:${PORT}`
const attendre = (ms) => new Promise((r) => setTimeout(r, ms))
let echecs = 0
const verifier = (ok, texte) => {
  console.log(`${ok ? '  ✓' : '  ✗'} ${texte}`)
  if (!ok) echecs++
}

const serveur = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'ignore' })
for (let i = 0; i < 50; i++) {
  try { await fetch(BASE); break } catch { await attendre(200) }
}
const navigateur = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] })
const page = await navigateur.newPage({ viewport: { width: 820, height: 1400 } })
const erreurs = []
page.on('pageerror', (e) => erreurs.push(e.message))
page.on('console', (m) => { if (m.type() === 'error') erreurs.push(m.text()) })

try {
  await page.goto(BASE + '/#audio')
  await page.waitForFunction(() => window.__studio)

  console.log('Catalogue et rendu hors ligne')
  const ids = await page.evaluate(() => window.__studio.catalogue.BOUCLES.map((b) => b.id))
  verifier(ids.length === 50, `50 boucles au catalogue (${ids.length})`)
  const parInstrument = await page.evaluate(() =>
    Object.fromEntries(window.__studio.catalogue.INSTRUMENTS.map((i) => [i, window.__studio.catalogue.bouclesDe(i).length])),
  )
  verifier(Object.values(parInstrument).every((n) => n === 10), `10 boucles par instrument ${JSON.stringify(parInstrument)}`)
  const muettes = []
  const saturees = []
  let duree = 0
  for (const id of ids) {
    const r = await page.evaluate((id) => window.__studio.rendreBoucle(id), id)
    duree = r.secondes
    if (r.rms < 0.003) muettes.push(`${id} (${r.rms.toFixed(4)})`)
    if (r.crete > 1.2) saturees.push(`${id} (${r.crete.toFixed(2)})`)
  }
  verifier(muettes.length === 0, `toutes les boucles produisent du son${muettes.length ? ' — muettes : ' + muettes.join(', ') : ''}`)
  verifier(saturees.length === 0, `aucune boucle ne sature${saturees.length ? ' — ' + saturees.join(', ') : ''}`)
  verifier(Math.abs(duree - 10.1) < 0.05, `durée d'une boucle : 4 mesures à 100 BPM = 9,6 s (+0,5 s de queue) → ${duree.toFixed(2)} s`)

  console.log('Sons enregistrés')
  const banque = await page.evaluate(async () => {
    const b = await window.__studio.echantillons.chargerBanque()
    if (!b) return null
    const notes = (t) => Object.keys(t).length
    return { kick: b.batterie.kick.length, snare: b.batterie.snare.length, hihat: b.batterie.hihat.length, basse: notes(b.basse), guitare: notes(b.guitare), piano: notes(b.piano) }
  })
  verifier(!!banque && Object.values(banque).every((n) => n > 0), `la banque de sons se charge ${JSON.stringify(banque)}`)
  // Le synthé de secours et les vrais sons doivent sonner au même volume (pas de saut de niveau
  // quand les sons enregistrés prennent le relais).
  const ecarts = []
  for (const id of ['bat-01', 'bas-02', 'gui-01', 'gui-03', 'pia-01', 'pia-03']) {
    const e = await page.evaluate((id) => window.__studio.rendreBoucle(id, true), id)
    const s = await page.evaluate((id) => window.__studio.rendreBoucle(id, false), id)
    const db = 20 * Math.log10(e.rms / s.rms)
    if (Math.abs(db) > 3) ecarts.push(`${id} (${db.toFixed(1)} dB)`)
  }
  verifier(ecarts.length === 0, `vrais sons et synthés de secours au même niveau (±3 dB)${ecarts.length ? ' — ' + ecarts.join(', ') : ''}`)

  console.log('Lecture synchronisée')
  // Une boucle par piste, choisie dans l'interface, puis lecture.
  for (const nom of ['Groove du dimanche', 'Fil rouge', 'Lumière d\'été', 'Nappe douce', 'Mélopée']) {
    await page.getByRole('button', { name: new RegExp('^' + nom) }).click()
  }
  await page.getByRole('button', { name: 'Lecture' }).click()
  const t0 = Date.now()
  await attendre(3000)
  const pos = await page.evaluate(() => window.__studio.moteur.position())
  const reel = (Date.now() - t0) / 1000
  verifier(Math.abs(pos.secondes - reel) < 0.25, `l'horloge suit le temps réel (${pos.secondes.toFixed(2)} s pour ${reel.toFixed(2)} s)`)
  verifier(pos.mesure === Math.floor(pos.secondes / 2.4), `position en mesures cohérente avec 100 BPM (mesure ${pos.mesure})`)

  const niveauxMax = async (ms) =>
    page.evaluate(async (ms) => {
      const { moteur, catalogue } = window.__studio
      const max = Object.fromEntries(catalogue.INSTRUMENTS.map((i) => [i, 0]))
      const fin = performance.now() + ms
      while (performance.now() < fin) {
        for (const i of catalogue.INSTRUMENTS) max[i] = Math.max(max[i], moteur.niveau(i))
        await new Promise((r) => setTimeout(r, 20))
      }
      return max
    }, ms)
  const n1 = await niveauxMax(2500)
  verifier(Object.values(n1).every((v) => v > 0.02), `les 5 pistes ont un niveau en temps réel ${JSON.stringify(Object.fromEntries(Object.entries(n1).map(([k, v]) => [k, +v.toFixed(2)])))}`)

  console.log('Coupure')
  await page.locator('[data-piste="batterie"] .bouton-coupe').click()
  await attendre(600)
  const n2 = await niveauxMax(1500)
  verifier(n2.batterie < 0.005, `batterie coupée : niveau nul (${n2.batterie.toFixed(4)})`)
  verifier(n2.basse > 0.02, `les autres pistes continuent (basse ${n2.basse.toFixed(2)})`)
  await page.locator('[data-piste="batterie"] .bouton-coupe').click()

  console.log('Démarrage quantifié')
  for (let essai = 0; essai < 3; essai++) {
    await attendre(500 + essai * 730)
    const r = await page.evaluate(() => {
      const { moteur } = window.__studio
      const avant = moteur.position()
      const mesure = moteur.choisirBoucle('basse', ['bas-03', 'bas-08', 'bas-05'][Math.floor(Math.random() * 3)])
      return { avant, mesure }
    })
    verifier(
      r.mesure === r.avant.mesure + 1 || (r.mesure === r.avant.mesure + 2 && r.avant.temps === 3),
      `changement demandé mesure ${r.avant.mesure + 1}, temps ${r.avant.temps + 1} → démarre au début de la mesure ${r.mesure + 1}`,
    )
  }

  console.log('Effets de voix')
  for (const nom of ['Grave', 'Aiguë', 'Robot', 'Écho', 'Cathédrale', 'Naturelle']) {
    await page.getByRole('button', { name: nom, exact: true }).click()
    await attendre(500)
  }
  const n3 = await niveauxMax(1200)
  verifier(n3.chant > 0.02, `le chant sonne après les changements d'effet (${n3.chant.toFixed(2)})`)

  console.log('Arrêt et reprise')
  await page.getByRole('button', { name: 'Arrêter' }).click()
  await attendre(300)
  await page.getByRole('button', { name: 'Lecture' }).click()
  await attendre(1500)
  const etat = await page.evaluate(() => window.__studio.moteur.etatPiste('basse'))
  verifier(etat.entree === 0, `après un arrêt, les boucles repartent de la première mesure (entrée ${etat.entree})`)
  const n4 = await niveauxMax(1500)
  verifier(n4.batterie > 0.02 && n4.basse > 0.02, 'la reprise fait de nouveau sonner les pistes')

  await page.screenshot({ path: 'scripts/banc-audio.png', fullPage: true })
  verifier(erreurs.length === 0, `aucune erreur dans la page${erreurs.length ? ' : ' + erreurs.join(' | ') : ''}`)
} finally {
  await navigateur.close()
  serveur.kill()
}
console.log(echecs ? `\n${echecs} vérification(s) en échec` : '\nTout est vert.')
process.exit(echecs ? 1 : 0)
