// Test du morceau arrangé (phase 5).
// Usage : npm run build && npm run test:morceau   → captures dans scripts/captures/
// 1. Règles de l'arrangeur pour toutes les combinaisons d'instruments (fonctions pures).
// 2. Écoute complète d'un morceau à 5 instruments sur un téléphone simulé : qui est sur scène et
//    qui joue à chaque section, la fin, le retour au studio, et l'absence d'erreur.
import { createRequire } from 'node:module'
import { spawn } from 'node:child_process'
import { mkdirSync } from 'node:fs'
const { chromium, devices } = createRequire(import.meta.url)('playwright')

const PORT = 4185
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
const ctx = await nav.newContext({ ...devices['iPhone 13'] })
const page = await ctx.newPage()
const erreurs = []
page.on('pageerror', (e) => erreurs.push(e.message))
page.on('console', (m) => { if (m.type() === 'error') erreurs.push(m.text()) })
const capture = (nom) => page.screenshot({ path: `scripts/captures/morceau-${nom}.png` })

try {
  await page.goto(`${BASE}/?qualite=basse&accueil=0`)
  await page.waitForFunction(() => window.__rendu && window.__studio, null, { timeout: 120000 })

  console.log('Arrangeur (toutes les combinaisons de 1 à 5 instruments, 20 tirages chacune)')
  const r = await page.evaluate(() => {
    const { arrangeur, catalogue } = window.__studio
    const insts = catalogue.INSTRUMENTS
    const fautes = []
    let minEnsembles = 99
    for (let masque = 1; masque < 32; masque++) {
      const choix = Object.fromEntries(insts.map((i, k) => [i, masque & (1 << k) ? catalogue.bouclesDe(i)[0].id : null]))
      const presents = insts.filter((i) => choix[i])
      for (let n = 0; n < 20; n++) {
        const plan = arrangeur.arranger(choix)
        const nom = presents.join('+')
        const sec = (id) => plan.sections.find((s) => s.id === id)
        if (plan.mesures !== 25) fautes.push(`${nom} : ${plan.mesures} mesures`)
        if (plan.secondes < 55 || plan.secondes > 65) fautes.push(`${nom} : ${plan.secondes.toFixed(1)} s`)
        for (let m = 0; m < plan.mesures; m++) if (arrangeur.jouentA(plan, m).length === 0) fautes.push(`${nom} : silence mesure ${m}`)
        if (sec('intro').parMesure.some((l) => l.length > 2)) fautes.push(`${nom} : intro trop chargée`)
        if (sec('intro').parMesure[0].length !== 1) fautes.push(`${nom} : l'intro ne commence pas en solo`)
        for (const id of ['refrain', 'refrainFinal']) if (sec(id).parMesure.some((l) => l.length !== presents.length)) fautes.push(`${nom} : ${id} sans tout le monde`)
        const solo = sec('break').parMesure[0]
        if (solo.length !== 1) fautes.push(`${nom} : break pas en solo`)
        if ((presents.includes('batterie') || presents.includes('piano')) && !['batterie', 'piano'].includes(solo[0])) fautes.push(`${nom} : break sans batterie ni piano`)
        for (const i of presents) if (!plan.pistes[i] || plan.pistes[i].segments.length === 0) fautes.push(`${nom} : ${i} ne joue jamais`)
        if (presents.length > 1 && plan.accordFinal.instruments.includes('chant')) fautes.push(`${nom} : chant dans l'accord final`)
        if (presents.length >= 3) {
          const ensembles = new Set()
          for (let m = 0; m < plan.mesures; m++) ensembles.add(arrangeur.jouentA(plan, m).join())
          minEnsembles = Math.min(minEnsembles, ensembles.size)
        }
      }
    }
    // Le break alterne batterie et piano quand les deux sont là.
    const tous = Object.fromEntries(insts.map((i) => [i, catalogue.bouclesDe(i)[0].id]))
    const solos = new Set(Array.from({ length: 40 }, () => arrangeur.arranger(tous).sections.find((s) => s.id === 'break').parMesure[0][0]))
    return { fautes: fautes.slice(0, 8), nb: fautes.length, minEnsembles, solos: [...solos] }
  })
  verifier(r.nb === 0, `25 mesures (≈ 1 min), jamais de silence, intro à 1 puis 2 instruments, refrains au complet, break en solo, tout le monde joue${r.nb ? ' — ' + r.fautes.join(' | ') : ''}`)
  verifier(r.minEnsembles >= 4, `le morceau évolue : au moins 4 formations différentes dès 3 instruments (${r.minEnsembles})`)
  verifier(r.solos.length === 2, `le break est tantôt batterie seule, tantôt piano seul (${r.solos.join(', ')})`)

  console.log('Écoute complète (5 instruments)')
  await page.getByRole('button', { name: /^Batterie/ }).tap()
  await attendre(400)
  await page.evaluate(() => {
    const st = window.__studio.useAudio.getState()
    for (const [i, b] of Object.entries({ basse: 'bas-02', guitare: 'gui-01', piano: 'pia-01', chant: 'cha-01' })) st.choisirBoucle(i, b)
  })
  await attendre(2500)
  await page.getByRole('button', { name: 'Générer le clip' }).tap()
  await page.waitForFunction(() => window.__studio.useAudio.getState().morceau, null, { timeout: 8000 })
  verifier(await page.getByRole('heading', { name: /Ton morceau/ }).isVisible(), 'panneau « Ton morceau » avec la frise')
  verifier(!(await page.getByRole('button', { name: /^Batterie/ }).isVisible()), 'la rangée d\'instruments est masquée pendant le morceau')
  const plan = await page.evaluate(() => window.__studio.useAudio.getState().morceau)
  const robot = { batterie: 'pogo', basse: 'brutus', guitare: 'nebule', piano: 'pixel', chant: 'mellow' }
  // Relevés au début de chaque bloc (en mesures, + 1/4 de mesure pour laisser sortir les partants) :
  // qui joue, qui est sur scène. Les entrants du bloc suivant arrivent plus tard (6 pas d'avance).
  const instants = [0, 2, 4, 8, 12, 14, 16, 20, 22, 24]
  const releves = []
  for (const m of instants) {
    await page.waitForFunction((m) => window.__studio.lireHorloge().pas >= m * 16 + 4, m, { timeout: 30000 })
    await attendre(300)
    const etat = await page.evaluate(() => ({ anim: window.__anim, pas: window.__studio.lireHorloge().pas, section: document.querySelector('.panneau-titre h2 em')?.textContent }))
    releves.push({ m, ...etat })
    if (m === 4) await capture('1-couplet')
    if (m === 12) await capture('2-break')
  }
  let fautesScene = []
  for (const { m, anim, section } of releves) {
    const attendus = m === 24 ? plan.accordFinal.instruments : plan.sections.flatMap((s) => (m >= s.debut && m < s.fin ? [s.parMesure[m - s.debut]] : []))[0]
    for (const [inst, id] of Object.entries(robot)) {
      const e = anim[id]?.etat ?? 'absent'
      const doitJouer = attendus.includes(inst)
      if (doitJouer && e !== 'joue') fautesScene.push(`mesure ${m} : ${id} devrait jouer (${e})`)
      if (!doitJouer && e === 'joue') fautesScene.push(`mesure ${m} : ${id} joue alors qu'il devrait se taire`)
      if (!doitJouer && m < 22 && !['absent', 'sortie'].includes(e)) fautesScene.push(`mesure ${m} : ${id} devrait être sorti (${e})`)
    }
    console.log(`    mesure ${String(m).padStart(2)} · ${(section ?? '').padEnd(14)} ${Object.values(robot).map((id) => `${id}:${anim[id]?.etat ?? 'absent'}`).join(' ')}`)
  }
  verifier(fautesScene.length === 0, `les musiciens entrent, jouent et sortent selon la structure${fautesScene.length ? ' — ' + fautesScene.slice(0, 6).join(' | ') : ''}`)
  verifier(releves.find((x) => x.m === 12).section?.includes('Break') && releves.find((x) => x.m === 0).section?.includes('Intro') && releves.find((x) => x.m === 16).section?.includes('Refrain final'), 'le nom de la section suit la musique')

  await page.waitForFunction(() => window.__studio.useAudio.getState().morceauFini, null, { timeout: 15000 }).catch(() => {})
  await attendre(1200)
  const fin = await page.evaluate(() => ({ fini: window.__studio.useAudio.getState().morceauFini, enLecture: window.__studio.useAudio.getState().enLecture, anim: window.__anim }))
  verifier(fin.fini && !fin.enLecture, 'le morceau s\'arrête tout seul après l\'accord final')
  verifier(Object.values(robot).every((id) => fin.anim[id]?.etat === 'attente'), 'à la fin, tout le groupe est réuni sur scène')
  verifier(await page.getByRole('button', { name: 'Rejouer' }).isVisible(), 'bouton « Rejouer »')
  await capture('3-fin')

  console.log('Rejouer puis revenir au studio')
  await page.getByRole('button', { name: 'Rejouer' }).tap()
  await attendre(2500)
  const rejoue = await page.evaluate(() => ({ enLecture: window.__studio.useAudio.getState().enLecture, pas: window.__studio.lireHorloge().pas }))
  verifier(rejoue.enLecture && rejoue.pas < 40, `le morceau repart du début (pas ${rejoue.pas.toFixed(0)})`)
  await page.getByRole('button', { name: 'Revenir au studio' }).tap()
  await attendre(400)
  await page.getByRole('button', { name: 'Écouter' }).tap()
  await attendre(3000)
  const studio = await page.evaluate(() => ({ morceau: window.__studio.useAudio.getState().morceau, anim: window.__anim, pistes: window.__studio.useAudio.getState().pistes }))
  verifier(!studio.morceau && Object.values(robot).every((id) => studio.anim[id]?.etat === 'joue'), 'retour au studio : les 5 boucles reprennent et tout le monde joue')
  verifier(studio.pistes.guitare.boucle === 'gui-01', 'les boucles choisies sont conservées')

  verifier(erreurs.length === 0, `aucune erreur dans la page${erreurs.length ? ' : ' + erreurs.slice(0, 3).join(' | ') : ''}`)
} finally {
  await nav.close()
  serveur.kill()
}
console.log(echecs ? `\n${echecs} vérification(s) en échec` : '\nTout est vert.')
process.exit(echecs ? 1 : 0)
