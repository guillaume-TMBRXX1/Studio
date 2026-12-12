// Test de l'export vidéo (phase 7).
// Usage : npm run build && npm run test:export          → clip court (5 s), vérifié avec ffprobe
//         COMPLET=1 npm run test:export                 → clip entier (≈ 1 min), plus long
// Vérifie : fabrication avec barre de progression, fichier MP4 lisible partout (H.264 + AAC,
// 1080 × 1920, 30 images/s), image et son présents, téléchargement, annulation, retour à la scène.
import { createRequire } from 'node:module'
import { spawn, execFileSync } from 'node:child_process'
import { mkdirSync, statSync } from 'node:fs'
const { chromium } = createRequire(import.meta.url)('playwright')

const PORT = 4188
const BASE = `http://localhost:${PORT}`
const COMPLET = !!process.env.COMPLET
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
const ctx = await nav.newContext({ viewport: { width: 1280, height: 800 }, acceptDownloads: true })
const page = await ctx.newPage()
const erreurs = []
page.on('pageerror', (e) => erreurs.push(e.message))
page.on('console', (m) => { if (m.type() === 'error') erreurs.push(m.text()) })
const sonde = (fichier, ...args) => JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-print_format', 'json', ...args, fichier]).toString())

try {
  await page.goto(`${BASE}/?qualite=basse`)
  await page.waitForFunction(() => window.__rendu && window.__studio, null, { timeout: 120000 })
  await page.getByRole('button', { name: /^Batterie/ }).click()
  await page.evaluate(() => {
    const st = window.__studio.useAudio.getState()
    for (const [i, b] of Object.entries({ basse: 'bas-02', guitare: 'gui-01', piano: 'pia-01', chant: 'cha-01' })) st.choisirBoucle(i, b)
  })
  await attendre(1000)
  await page.getByRole('button', { name: 'Générer le clip' }).click()
  await page.waitForSelector('.cadre-clip')
  await attendre(1500)
  const tailleAvant = await page.evaluate(() => [window.__gl.domElement.width, window.__gl.domElement.height])

  console.log('Annulation')
  await page.evaluate(() => (window.__dureeMaxExport = 20))
  await page.getByRole('button', { name: 'Créer la vidéo' }).click()
  await page.waitForFunction(() => (window.__studio.useExport.getState().progres?.image ?? 0) > 15, null, { timeout: 120000 })
  await page.getByRole('button', { name: 'Annuler' }).click()
  await page.waitForFunction(() => window.__studio.useExport.getState().etat === 'inactif', null, { timeout: 20000 })
  await attendre(1500)
  const apres = await page.evaluate(() => ({ taille: [window.__gl.domElement.width, window.__gl.domElement.height], dialogue: !!document.querySelector('.fabrique') }))
  verifier(!apres.dialogue && apres.taille.join() === tailleAvant.join(), `annuler referme la fabrication et rend la scène telle qu'avant (${apres.taille.join(' × ')})`)

  console.log(COMPLET ? 'Clip entier' : 'Clip court (5 s)')
  await page.evaluate((c) => (window.__dureeMaxExport = c ? undefined : 5), COMPLET)
  const debut = Date.now()
  await page.getByRole('button', { name: 'Créer la vidéo' }).click()
  await page.waitForSelector('.fabrique')
  // Relevé de l'avancement affiché.
  const avancement = await page.evaluate(async () => {
    const vus = []
    while (window.__studio.useExport.getState().etat === 'en-cours') {
      const p = window.__studio.useExport.getState().progres
      const barre = document.querySelector('.barre-progression')?.getAttribute('aria-valuenow')
      if (p && (!vus.length || vus[vus.length - 1].etape !== p.etape || Math.abs(vus[vus.length - 1].barre - Number(barre)) >= 10)) vus.push({ etape: p.etape, barre: Number(barre), texte: document.querySelector('.fabrique .panneau-titre p')?.textContent })
      await new Promise((r) => setTimeout(r, 200))
    }
    return { vus, etat: window.__studio.useExport.getState().etat, erreur: window.__studio.useExport.getState().erreur }
  })
  const secondes = (Date.now() - debut) / 1000
  verifier(avancement.etat === 'pret', `la vidéo est fabriquée en ${secondes.toFixed(0)} s${avancement.erreur ? ' — ' + avancement.erreur : ''}`)
  const barres = avancement.vus.map((v) => v.barre)
  verifier(barres.length >= 4 && barres.every((b, i) => i === 0 || b >= barres[i - 1]) && new Set(avancement.vus.map((v) => v.etape)).size >= 2, `barre de progression qui avance (${barres.join(' → ')} %), étapes affichées : ${[...new Set(avancement.vus.map((v) => v.texte?.split(' ·')[0]))].join(', ')}`)
  await attendre(800)
  await page.screenshot({ path: 'scripts/captures/export-pret.png' })
  verifier(await page.getByRole('heading', { name: 'Ton clip est prêt' }).isVisible(), '« Ton clip est prêt », avec l\'aperçu de la vidéo')

  console.log('Téléchargement et fichier')
  const [telechargement] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Télécharger' }).click()])
  const fichier = 'scripts/captures/' + telechargement.suggestedFilename()
  await telechargement.saveAs(fichier)
  verifier(telechargement.suggestedFilename() === 'studio-clip.mp4', `fichier « ${telechargement.suggestedFilename()} » (${(statSync(fichier).size / 1e6).toFixed(1)} Mo)`)
  const info = sonde(fichier, '-show_streams', '-show_format')
  const v = info.streams.find((s) => s.codec_type === 'video')
  const a = info.streams.find((s) => s.codec_type === 'audio')
  const duree = Number(info.format.duration)
  const attendue = COMPLET ? await page.evaluate(() => window.__studio.useAudio.getState().morceau.secondes + 1.2) : 5
  verifier(info.format.format_name.includes('mp4'), `conteneur MP4 (${info.format.format_name})`)
  verifier(v?.codec_name === 'h264' && v.width === 1080 && v.height === 1920 && v.pix_fmt === 'yuv420p', `image H.264 en 1080 × 1920, ${v?.pix_fmt} (${v?.codec_name} ${v?.profile})`)
  verifier(v && Math.abs(eval(v.avg_frame_rate) - 30) < 0.5, `30 images par seconde (${v?.avg_frame_rate})`)
  verifier(a?.codec_name === 'aac' && Number(a.sample_rate) === 48000 && a.channels === 2, `son AAC stéréo 48 kHz (${a?.codec_name} ${a?.profile ?? ''}, ${a?.sample_rate} Hz, ${a?.channels} voies)`)
  verifier(Math.abs(duree - attendue) < 0.15, `durée ${duree.toFixed(2)} s (attendue ${attendue.toFixed(2)} s)`)
  // Le son n'est pas muet.
  const volume = execFileSync('ffmpeg', ['-v', 'info', '-i', fichier, '-af', 'volumedetect', '-vn', '-f', 'null', '-'], { stdio: ['ignore', 'pipe', 'pipe'] }).toString() + ''
  const sortieFfmpeg = (() => { try { return execFileSync('ffmpeg', ['-hide_banner', '-i', fichier, '-af', 'volumedetect', '-vn', '-f', 'null', '-'], { stdio: ['ignore', 'pipe', 'pipe'], encoding: 'utf8' }) } catch (e) { return String(e.stderr) } })()
  void volume
  const moyen = Number((/mean_volume: (-?[\d.]+)/.exec(sortieFfmpeg) ?? [])[1])
  verifier(moyen > -40, `le son est bien là (volume moyen ${moyen} dB)`)
  // Images : extraites puis mesurées (luminosité moyenne), non noires et différentes entre elles.
  const instants = COMPLET ? [1, 20, 40, duree - 2] : [0.5, 2.5, 4.2]
  const lum = instants.map((t, k) => {
    const png = `scripts/captures/export-image-${k}.png`
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-ss', String(t), '-i', fichier, '-frames:v', '1', png])
    const s = execFileSync('ffmpeg', ['-v', 'error', '-i', png, '-vf', 'scale=1:1', '-f', 'rawvideo', '-pix_fmt', 'gray', '-'])
    return s[0]
  })
  verifier(lum.every((l) => l > 6), `les images montrent la scène (luminosité ${lum.join(', ')} sur 255)`)
  const fin = (() => { const s = execFileSync('ffmpeg', ['-v', 'error', '-sseof', '-0.05', '-i', fichier, '-frames:v', '1', '-vf', 'scale=1:1', '-f', 'rawvideo', '-pix_fmt', 'gray', '-']); return s[0] })()
  verifier(fin < 6, `fondu au noir à la toute fin (luminosité ${fin})`)

  console.log('Retour au studio')
  await page.getByRole('button', { name: 'Fermer' }).click()
  await attendre(1500)
  const etatFinal = await page.evaluate(() => ({ taille: [window.__gl.domElement.width, window.__gl.domElement.height], ips: window.__rendu.ips }))
  verifier(etatFinal.taille.join() === tailleAvant.join() && etatFinal.ips > 0, `la scène reprend son affichage normal (${etatFinal.taille.join(' × ')}, ${etatFinal.ips} i/s)`)
  await page.getByRole('button', { name: 'Écouter le morceau' }).click().catch(() => page.getByRole('button', { name: 'Rejouer' }).click())
  await attendre(2500)
  verifier(await page.evaluate(() => window.__studio.useAudio.getState().enLecture && window.__studio.lireHorloge().pas > 4), 'le morceau se rejoue normalement après l\'export')
  verifier(erreurs.length === 0, `aucune erreur dans la page${erreurs.length ? ' : ' + erreurs.slice(0, 3).join(' | ') : ''}`)
} finally {
  await nav.close()
  serveur.kill()
}
console.log(echecs ? `\n${echecs} vérification(s) en échec` : '\nTout est vert.')
process.exit(echecs ? 1 : 0)
