// Test des animations (phase 3) dans Chromium headless.
// Usage : npm run build && npm run test:animation
// Vérifie : gestes calculés (fonctions pures), états d'un musicien (entrée, attente, joue, sortie),
// calage des gestes sur les notes pendant la lecture, immobilité quand la piste est coupée,
// effets de voix du chanteur, absence d'erreur. Captures dans scripts/captures/.
import { createRequire } from 'node:module'
import { spawn } from 'node:child_process'
import { mkdirSync } from 'node:fs'
const { chromium } = createRequire(import.meta.url)('playwright')

const PORT = 4183
const BASE = `http://localhost:${PORT}`
const attendre = (ms) => new Promise((r) => setTimeout(r, ms))
let echecs = 0
const verifier = (ok, texte) => {
  console.log(`${ok ? '  ✓' : '  ✗'} ${texte}`)
  if (!ok) echecs++
}
mkdirSync('scripts/captures', { recursive: true })
const serveur = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'ignore' })
for (let i = 0; i < 50; i++) { try { await fetch(BASE); break } catch { await attendre(200) } }
const nav = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] })
const page = await nav.newPage({ viewport: { width: 900, height: 700 } })
const erreurs = []
page.on('pageerror', (e) => erreurs.push(e.message))
page.on('console', (m) => { if (m.type() === 'error') erreurs.push(m.text()) })
const etat = (id) => page.evaluate((id) => window.__anim?.[id]?.etat, id)
const attendreEtat = async (id, voulu, max = 15000) => {
  const fin = Date.now() + max
  while (Date.now() < fin) { if ((await etat(id)) === voulu) return true; await attendre(100) }
  return false
}

try {
  await page.goto(`${BASE}/?qualite=basse`)
  await page.waitForFunction(() => window.__rendu && window.__studio, null, { timeout: 120000 })

  console.log('Gestes (calcul pur)')
  const pur = await page.evaluate(() => {
    const { gestes, partition } = window.__studio
    const p = partition('bat-01')
    const caisse = p.voix.snare[0].pas
    const ctx = (pas) => ({ instrument: 'batterie', partition: p, pas, temps: pas / 4, niveau: 0.6 })
    const frappe = gestes.poseJoue(ctx(caisse + 0.15)).brasGX
    const repos = gestes.poseJoue(ctx(caisse + 3.5)).brasGX
    const g = partition('gui-01')
    const bas = g.voix.note.find((a) => a.rang % 2 === 0)
    const avant = gestes.poseJoue({ instrument: 'guitare', partition: g, pas: bas.pas - 0.001 + 0.0005, temps: 0, niveau: 0.5 }).brasDX
    const apres = gestes.poseJoue({ instrument: 'guitare', partition: g, pas: bas.pas + 1.5, temps: 0, niveau: 0.5 }).brasDX
    const attente = [0, 0.7, 1.3, 2.9].map((s) => gestes.poseAttente(s))
    const ecartAttente = Math.max(...attente.map((a) => Math.abs(a.ecrase - 1) + Math.abs(a.brasDX) + Math.abs(a.brasGX) + Math.abs(a.y)))
    const temps = [0, 0.25, 0.5].map((t) => gestes.poseJoue({ instrument: 'basse', partition: partition('bas-01'), pas: t * 4, temps: t, niveau: 0.6 }))
    return { frappe, repos, avant, apres, ecartAttente, ecraseSurTemps: temps[0].ecrase, ecraseEntre: temps[2].ecrase, yEntre: temps[2].y, yTemps: temps[0].y }
  })
  verifier(pur.frappe > pur.repos + 0.25, `batteur : baguette basse juste après la caisse claire (${pur.frappe.toFixed(2)} contre ${pur.repos.toFixed(2)} au repos)`)
  verifier(pur.apres > pur.avant + 0.2, `guitariste : la main descend sur un coup vers le bas (${pur.avant.toFixed(2)} → ${pur.apres.toFixed(2)})`)
  verifier(pur.ecraseSurTemps < pur.ecraseEntre && pur.yEntre > pur.yTemps, 'rebond : écrasé sur le temps, en l\'air entre deux temps')
  verifier(pur.ecartAttente < 0.01, `en attente : immobile, à part la respiration (écart max ${pur.ecartAttente.toFixed(4)})`)

  console.log('Entrée en scène')
  verifier((await etat('pogo')) === 'absent', 'au départ, Pogo est absent')
  await page.getByRole('button', { name: /^Batterie/ }).click()
  verifier(await attendreEtat('pogo', 'entree', 3000), 'toucher Batterie fait entrer Pogo')
  verifier(await attendreEtat('pogo', 'joue', 5000), 'puis il joue tout de suite (la musique démarre)')
  await page.getByRole('button', { name: 'Mettre en pause' }).click()
  verifier(await attendreEtat('pogo', 'attente', 3000), 'pause : il attend')

  console.log('Lecture')
  await page.getByRole('button', { name: /^Guitare/ }).click()
  await page.getByRole('button', { name: /^Basse/ }).click()
  verifier(await attendreEtat('pogo', 'joue', 5000), 'ajouter un musicien relance la musique : Pogo rejoue')
  verifier(await attendreEtat('nebule', 'joue', 5000), 'Nébule joue aussi')
  await attendre(800)

  // Horloge audible : en retard sur l'horloge de programmation de Tone (anticipation + latence).
  const ecart = await page.evaluate(() => {
    const h = window.__studio.lireHorloge()
    const t = window.__studio.moteur.position().secondes
    return t - (h.temps * 60) / 100
  })
  verifier(ecart > 0.05 && ecart < 0.45, `l'image suit le son entendu, pas le son programmé à l'avance (décalage ${ecart.toFixed(3)} s)`)

  // Calage : on échantillonne, pendant la lecture, la position audible et le bras gauche de Pogo.
  const ech = await page.evaluate(async () => {
    const out = []
    const fin = performance.now() + 7000
    while (performance.now() < fin) {
      const a = window.__anim.pogo
      const h = window.__studio.lireHorloge()
      out.push({ pas: h.pas, bras: a.pose.brasGX, viv: a.vivacite })
      await new Promise((r) => requestAnimationFrame(r))
    }
    const boucle = window.__studio.useAudio.getState().pistes.batterie.boucle
    const caisses = window.__studio.partition(boucle).voix.snare.map((a) => a.pas)
    return { out, caisses }
  })
  const pres = [], loin = []
  for (const e of ech.out) {
    if (e.viv < 0.9) continue
    const p = e.pas % 64
    const depuis = Math.min(...ech.caisses.map((c) => ((p - c) % 64 + 64) % 64))
    if (depuis < 0.6) pres.push(e.bras)
    else if (depuis > 2.5) loin.push(e.bras)
  }
  const moy = (t) => t.reduce((a, b) => a + b, 0) / Math.max(1, t.length)
  verifier(pres.length >= 2 && moy(pres) > moy(loin) + 0.15, `frappes calées sur la caisse claire (${pres.length} images au moment des coups : ${moy(pres).toFixed(2)} ; ailleurs : ${moy(loin).toFixed(2)})`)
  await page.screenshot({ path: 'scripts/captures/animation-lecture.png' })

  console.log('Coupure')
  await page.getByRole('button', { name: /^Batterie/ }).click() // ouvre son panneau
  await page.getByRole('button', { name: 'Couper le son' }).click()
  verifier(await attendreEtat('pogo', 'attente', 3000), 'piste coupée : Pogo s\'arrête de jouer')
  await attendre(1200)
  const immobile = await page.evaluate(async () => {
    let max = 0
    for (let i = 0; i < 20; i++) {
      const p = window.__anim.pogo.pose
      max = Math.max(max, Math.abs(p.brasGX) + Math.abs(p.brasDX) + Math.abs(p.y) + Math.abs(p.ecrase - 1))
      await new Promise((r) => setTimeout(r, 80))
    }
    return max
  })
  verifier(immobile < 0.015, `il reste immobile pendant que les autres jouent (mouvement max ${immobile.toFixed(4)})`)
  verifier((await etat('nebule')) === 'joue', 'Nébule continue de jouer')
  await page.getByRole('button', { name: 'Remettre le son' }).click()
  verifier(await attendreEtat('pogo', 'joue', 3000), 'rétablie : Pogo rejoue')

  console.log('Chanteur et effets de voix')
  await page.getByRole('button', { name: /^Chant/ }).click()
  verifier(await attendreEtat('mellow', 'joue', 6000), 'Mellow entre et chante')
  for (const nom of ['Aiguë', 'Grave', 'Robot', 'Écho', 'Cathédrale']) {
    await page.getByRole('button', { name: nom, exact: true }).click()
    await attendre(nom === 'Écho' ? 2500 : 1200)
    await page.screenshot({ path: `scripts/captures/animation-voix-${nom.normalize('NFD').replace(/[^a-zA-Z]/g, '').toLowerCase()}.png` })
  }
  await page.getByRole('button', { name: 'Naturelle', exact: true }).click()

  console.log('Sortie')
  await page.getByRole('button', { name: 'Faire sortir Mellow' }).click()
  verifier(await attendreEtat('mellow', 'absent', 3000), 'Faire sortir : Mellow quitte la scène')

  verifier(erreurs.length === 0, `aucune erreur dans la page${erreurs.length ? ' : ' + erreurs.slice(0, 3).join(' | ') : ''}`)
} finally {
  await nav.close()
  serveur.kill()
}
console.log(echecs ? `\n${echecs} vérification(s) en échec` : '\nTout est vert.')
process.exit(echecs ? 1 : 0)
