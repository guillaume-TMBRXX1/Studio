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
  await page.goto(`${BASE}/?qualite=basse&accueil=0`)
  await page.waitForFunction(() => window.__rendu && window.__studio, null, { timeout: 120000 })

  console.log('Gestes (calcul pur)')
  const pur = await page.evaluate(() => {
    const { gestes, partition } = window.__studio
    const p = partition('bat-01')
    const caisse = p.voix.snare[0].pas
    const ctx = (pas) => ({ instrument: 'batterie', partition: p, pas, temps: pas / 4, niveau: 0.6 })
    // Main gauche (caisse claire) : hauteur de la main juste après le coup et loin des coups.
    const frappe = gestes.poseJoue(ctx(caisse + 0.15)).mainG[1]
    const repos = gestes.poseJoue(ctx(caisse + 3.5)).mainG[1]
    const g = partition('gui-01')
    const bas = g.voix.note.find((a) => a.rang % 2 === 0 && a.rang > 0)
    const avant = gestes.poseJoue({ instrument: 'guitare', partition: g, pas: bas.pas + 0.0005, temps: 0, niveau: 0.5 }).mainD[1]
    const apres = gestes.poseJoue({ instrument: 'guitare', partition: g, pas: bas.pas + 1.5, temps: 0, niveau: 0.5 }).mainD[1]
    // En attente : rien ne bouge à part la respiration.
    const attente = ['batterie', 'guitare', 'chant'].flatMap((i) => [0, 0.7, 1.3, 2.9].map((s) => gestes.poseAttente(i, s)))
    const ref = (i) => gestes.poseAttente(i, 0)
    const ecartAttente = Math.max(...['batterie', 'guitare', 'chant'].flatMap((i) => [0.7, 1.3, 2.9].map((s) => {
      const a = gestes.poseAttente(i, s), r = ref(i)
      return Math.abs(a.ecrase - 1) + Math.abs(a.y) + [0, 1, 2].reduce((t, k) => t + Math.abs(a.mainD[k] - r.mainD[k]) + Math.abs(a.mainG[k] - r.mainG[k]), 0)
    })))
    const temps = [0, 0.25, 0.5].map((t) => gestes.poseJoue({ instrument: 'basse', partition: partition('bas-01'), pas: t * 4, temps: t, niveau: 0.6 }))
    // Figures de scène : variées, et jamais deux fois la même de suite (sauf le jeu normal).
    const figures = {}
    let repetitions = 0
    for (const i of ['batterie', 'basse', 'guitare', 'piano', 'chant']) {
      const liste = Array.from({ length: 14 }, (_, k) => gestes.figureA(i, k))
      figures[i] = new Set(liste).size
      liste.forEach((f, k) => { if (k && f !== 'base' && f === liste[k - 1]) repetitions++ })
    }
    // Piano : la main droite se déplace le long du clavier en suivant la mélodie.
    const pia = partition('pia-01')
    const xs = Array.from({ length: 64 }, (_, k) => gestes.poseJoue({ instrument: 'piano', partition: pia, pas: k, temps: k / 4, niveau: 0.6 }).mainD[0])
    const etendue = Math.max(...xs) - Math.min(...xs)
    return { frappe, repos, avant, apres, ecartAttente, n: attente.length, ecraseSurTemps: temps[0].ecrase, ecraseEntre: temps[2].ecrase, yEntre: temps[2].y, yTemps: temps[0].y, figures, repetitions, etendue }
  })
  verifier(pur.frappe < pur.repos - 0.05, `batteur : main basse sur le fût juste après la caisse claire (${pur.frappe.toFixed(2)} m contre ${pur.repos.toFixed(2)} m baguette levée)`)
  verifier(pur.apres < pur.avant - 0.08, `guitariste : la main descend sur un coup vers le bas (${pur.avant.toFixed(2)} → ${pur.apres.toFixed(2)} m)`)
  verifier(pur.ecraseSurTemps < pur.ecraseEntre && pur.yEntre > pur.yTemps, 'rebond : écrasé sur le temps, en l\'air entre deux temps')
  verifier(pur.ecartAttente < 0.01, `en attente : immobile, à part la respiration (écart max ${pur.ecartAttente.toFixed(4)})`)
  verifier(Object.values(pur.figures).every((n) => n >= 3), `figures de scène variées pour chaque musicien (${JSON.stringify(pur.figures)})`)
  verifier(pur.repetitions === 0, 'jamais deux fois la même figure de suite')
  verifier(pur.etendue > 0.05, `pianiste : la main suit la mélodie le long du clavier (amplitude ${pur.etendue.toFixed(2)} m)`)

  console.log('Instruments selon le style (calcul pur)')
  const style = await page.evaluate(() => {
    const { gestes, partition, materiel } = window.__studio
    const m = (i, b) => materiel.materielDe(i, b)
    const materiels = [m('batterie', 'bat-01'), m('batterie', 'bb-bat-01'), m('batterie', 'lf-bat-01'), m('piano', 'fk-pia-01'), m('piano', 'lf-pia-01'), m('piano', 'pia-01'), m('chant', 'fk-cha-01'), m('chant', 'cha-01')]
    // Platines : la main droite scratche pendant le scratch entendu (mesures 2 et 4), et le disque suit.
    const pb = partition('bb-bat-01')
    const sn = pb.voix.scratch[0].pas
    const ctxP = (pas) => ({ instrument: 'batterie', partition: pb, pas, temps: 0.5, niveau: 0.6, materiel: 'platines' })
    const loin = gestes.poseJoue(ctxP(sn - 2.5))
    const scratch = Math.max(...[0.3, 0.6, 0.9, 1.2].map((d) => Math.abs(gestes.poseJoue(ctxP(sn + d)).disque)))
    const deplacement = Math.max(...[0.3, 0.6, 0.9].map((d) => Math.hypot(...[0, 2].map((k) => gestes.poseJoue(ctxP(sn + d)).mainD[k] - loin.mainD[k]))))
    // Pad de samples : la main gauche appuie sur le pad de la grosse caisse au moment du coup.
    const pl = partition('lf-bat-01')
    const k = pl.voix.kick[0].pas
    const ctxL = (pas) => ({ instrument: 'batterie', partition: pl, pas, temps: 0.5, niveau: 0.6, materiel: 'pads' })
    const surK = gestes.poseJoue(ctxL(k + 0.05))
    const libre = Math.max(...pl.voix.frappes.map((a, i, t) => (i ? a.pas - t[i - 1].pas : 0)))
    const lumiere = gestes.lumieresPads(pl, k + 0.05)
    // Figures propres aux platines.
    const figures = new Set(Array.from({ length: 40 }, (_, i) => gestes.figureA('batterie', i + 1, 'platines')))
    return { materiels, scratch, deplacement, appui: surK.mainG[1], repos: gestes.poseBase('batterie', 'pads').mainG[1], xK: surK.mainG[0], libre, allumes: lumiere.filter((x) => x > 0.5).length, figures: [...figures] }
  })
  verifier(style.materiels.join(' ') === 'kit platines pads clavinet rhodes piano micro-vintage micro', `instrument tenu selon le style et le son (${style.materiels.join(', ')})`)
  verifier(style.scratch > 0.4 && style.deplacement > 0.03, `platines : Tito scratche quand le scratch s'entend (disque ±${style.scratch.toFixed(2)} rad, main ${(style.deplacement * 100).toFixed(1)} cm)`)
  verifier(style.appui < style.repos - 0.015 && style.xK > 0.1, `pad de samples : la main gauche frappe le pad de la grosse caisse (${style.appui.toFixed(3)} m contre ${style.repos.toFixed(3)} au repos)`)
  verifier(style.allumes >= 1, `le pad frappé s'allume (${style.allumes})`)
  verifier(['casque', 'scratch'].every((f) => style.figures.includes(f)) && !style.figures.includes('crash'), `figures des platines : ${style.figures.join(', ')}`)

  console.log('Rap : boîte à rythmes 808 et micro à la main (calcul pur)')
  const rap = await page.evaluate(() => {
    const { gestes, partition, materiel } = window.__studio
    const materiels = ['batterie', 'basse', 'chant'].map((i) => materiel.materielDe(i, `rt-${i.slice(0, 3)}-01`))
    // Boîte 808 : la main gauche frappe la touche du pas 0 sur la première note ; la molette tourne sur le glissé.
    const pb = partition('rt-bas-03')
    const ctxB = (pas) => ({ instrument: 'basse', partition: pb, pas, temps: pas / 4, niveau: 0.6, materiel: 'boite-808' })
    const surNote = gestes.poseJoue(ctxB(0.05)).mainG
    const avantNote = gestes.poseJoue(ctxB(63)).mainG
    const glisse = pb.voix.note.find((a) => a.glisse)
    const molette = gestes.poseJoue(ctxB(glisse.pas + 1.5)).molette
    const lumieres = gestes.lumieres808(pb, 0.2)
    // Micro à la main : contre la bouche pendant une phrase, plus bas dans un silence ; bras levé sur un ad-lib.
    const pc = partition('rt-cha-01')
    const ctxC = (pas) => ({ instrument: 'chant', partition: pc, pas, temps: pas / 4, niveau: 0.6, materiel: 'micro-main' })
    const enPhrase = gestes.poseJoue(ctxC(2)).mainD[1]
    const silence = gestes.poseJoue(ctxC(28)).mainD[1]
    const adlib = pc.voix.adlib[0]
    const brasAdlib = gestes.poseJoue(ctxC(adlib.pas + 1.5)).mainG[1]
    const brasAvant = gestes.poseJoue(ctxC(adlib.pas - 3)).mainG[1]
    const figures = new Set(Array.from({ length: 40 }, (_, i) => gestes.figureA('chant', i + 1, 'micro-main')))
    return { materiels, surNote, avantNote, molette, allumee: lumieres[0], enPhrase, silence, brasAdlib, brasAvant, adlibs: pc.voix.adlib.length, figures: [...figures] }
  })
  verifier(rap.materiels.join(' ') === 'platines boite-808 micro-main', `rap : Tito aux platines, Bruno à la boîte à rythmes 808, Nola au micro à la main (${rap.materiels.join(', ')})`)
  verifier(rap.surNote[1] < rap.avantNote[1] - 0.02 && rap.surNote[0] > 0.2, `808 : la main gauche frappe la touche du premier pas (${rap.surNote[1].toFixed(3)} m contre ${rap.avantNote[1].toFixed(3)} juste avant)`)
  verifier(Math.abs(rap.molette) > 0.5, `808 : la molette tourne pendant le glissé (${rap.molette.toFixed(2)} rad)`)
  verifier(rap.allumee > 0.5, `808 : la touche jouée s'allume (${rap.allumee.toFixed(2)})`)
  verifier(rap.enPhrase > rap.silence + 0.08, `micro à la main : contre la bouche quand il rappe, plus bas dans les silences (${rap.enPhrase.toFixed(2)} m contre ${rap.silence.toFixed(2)})`)
  verifier(rap.adlibs === 2 && rap.brasAdlib > 1.35 && rap.brasAdlib > rap.brasAvant + 0.3, `ad-lib : Nola lève le bras (${rap.brasAvant.toFixed(2)} → ${rap.brasAdlib.toFixed(2)} m)`)
  verifier(['penche', 'rebond', 'bras-leve'].every((f) => rap.figures.includes(f)) && !rap.figures.includes('micro'), `figures du rappeur : ${rap.figures.join(', ')}`)

  console.log('Soul : trompette et orgue (calcul pur)')
  const soul = await page.evaluate(() => {
    const { gestes, partition, materiel } = window.__studio
    const materiels = [['guitare', 'so-gui-01'], ['guitare', 'so-gui-07'], ['piano', 'so-pia-01'], ['piano', 'so-pia-05'], ['chant', 'so-cha-01']].map(([i, b]) => materiel.materielDe(i, b))
    // Coups de cuivres : trompette à la bouche sur la note, baissée dans le silence qui suit.
    const pc = partition('so-gui-01')
    const ctx = (p, pas) => ({ instrument: 'guitare', partition: p, pas, temps: pas / 4, niveau: 0.6, materiel: 'trompette' })
    const note = gestes.poseJoue(ctx(pc, 0.5))
    const silence = gestes.poseJoue(ctx(pc, 6))
    // Note tenue sur toute la mesure : le pavillon se relève.
    const tenue = gestes.poseJoue(ctx(partition('so-gui-03'), 8))
    return { materiels, mainNote: note.mainD[1], mainSilence: silence.mainD[1], torsion: note.corpsY - silence.corpsY, pavillonCourt: note.pointeD[1], pavillonTenu: tenue.pointeD[1] }
  })
  verifier(soul.materiels.join(' ') === 'trompette guitare orgue piano micro-vintage', `soul : trompette sur la piste de guitare (guitare sur une boucle), Teddy à l'orgue (piano sur d'autres), Nola au micro vintage (${soul.materiels.join(', ')})`)
  verifier(soul.mainNote > 1.05 && soul.mainNote > soul.mainSilence + 0.15, `trompette à la bouche sur la note, baissée dans le silence (main ${soul.mainNote.toFixed(2)} m contre ${soul.mainSilence.toFixed(2)})`)
  verifier(soul.torsion > 0.3, `de trois quarts pour jouer (buste tourné de ${soul.torsion.toFixed(2)} rad)`)
  verifier(soul.pavillonTenu > soul.pavillonCourt + 0.15, `le pavillon se relève sur une note tenue (${soul.pavillonCourt.toFixed(2)} → ${soul.pavillonTenu.toFixed(2)})`)

  console.log('House : platines et synthé (calcul pur)')
  const house = await page.evaluate(() => {
    const { gestes, partition, materiel } = window.__studio
    const materiels = [['batterie', 'ho-bat-01'], ['piano', 'ho-pia-01'], ['piano', 'ho-pia-05'], ['guitare', 'ho-gui-01']].map(([i, b]) => materiel.materielDe(i, b))
    const ctx = (id, pas) => ({ instrument: 'piano', partition: partition(id), pas, temps: pas / 4, niveau: 0.6, materiel: 'synthe' })
    // Balayage : la main gauche tient le bouton du filtre, qui tourne au fil de la boucle.
    const debut = gestes.poseJoue(ctx('ho-pia-03', 2))
    const fin = gestes.poseJoue(ctx('ho-pia-03', 60))
    // Sans balayage : les deux mains restent sur les touches.
    const stabs = gestes.poseJoue(ctx('ho-pia-01', 3))
    return { materiels, mainBouton: debut.mainG, mainStabs: stabs.mainG, boutonDebut: debut.molette, boutonFin: fin.molette, droite: debut.mainD[1] }
  })
  verifier(house.materiels.join(' ') === 'platines synthe piano guitare', `house : Tito aux platines, Teddy au synthé (piano sur les boucles de piano house), Rico à la guitare (${house.materiels.join(', ')})`)
  verifier(house.mainBouton[0] > 0.45 && house.mainStabs[0] < 0.4, `synthé : la main gauche tient le bouton du filtre pendant un balayage (x ${house.mainBouton[0].toFixed(2)} m), elle reste aux touches sinon (x ${house.mainStabs[0].toFixed(2)} m)`)
  verifier(house.boutonFin < house.boutonDebut - 3, `le bouton du filtre tourne au fil de la boucle (${house.boutonDebut.toFixed(2)} → ${house.boutonFin.toFixed(2)} rad)`)

  console.log('Blues : bends et harmonica (calcul pur)')
  const blues = await page.evaluate(() => {
    const { gestes, partition, materiel } = window.__studio
    const materiels = [['chant', 'bl-cha-01'], ['chant', 'bl-cha-03'], ['guitare', 'bl-gui-02'], ['batterie', 'bl-bat-01']].map(([i, b]) => materiel.materielDe(i, b))
    // Bend : le doigt pousse la corde pendant la note tirée.
    const pg = partition('bl-gui-02')
    const ctxG = (pas) => ({ instrument: 'guitare', partition: pg, pas, temps: pas / 4, niveau: 0.6, materiel: 'guitare' })
    const avant = gestes.poseJoue(ctxG(0.01)).mainG[1]
    const pousse = gestes.poseJoue(ctxG(3)).mainG[1]
    // Harmonica : mains contre la bouche sur une note, plus bas dans le silence qui suit.
    const ph = partition('bl-cha-03')
    const ctxH = (pas) => ({ instrument: 'chant', partition: ph, pas, temps: pas / 4, niveau: 0.6, materiel: 'harmonica' })
    const note = gestes.poseJoue(ctxH(1))
    const silence = gestes.poseJoue(ctxH(26))
    // Bottleneck (blues roots) : la main gauche glisse le long du manche, sans pousser la corde.
    const ps = partition('ro-gui-04')
    const ctxS = (pas) => ({ instrument: 'guitare', partition: ps, pas, temps: pas / 4, niveau: 0.6, materiel: 'guitare' })
    const [s0, s1] = [gestes.poseJoue(ctxS(0.01)).mainG, gestes.poseJoue(ctxS(2)).mainG]
    return { materiels, pousse: pousse - avant, mainsNote: note.mainD[1], mainsSilence: silence.mainD[1], gauche: note.mainG[1], glisse: s0[0] - s1[0], slidePousse: Math.abs(s1[1] - s0[1]) }
  })
  verifier(blues.materiels.join(' ') === 'micro-vintage harmonica guitare kit', `blues : Nola au micro vintage, à l'harmonica sur les boucles d'harmonica ; Rico à la guitare, Tito à la batterie (${blues.materiels.join(', ')})`)
  verifier(blues.pousse > 0.015, `bend : le doigt pousse la corde pendant la note tirée (${(blues.pousse * 1000).toFixed(0)} mm)`)
  verifier(blues.glisse > 0.01 && blues.slidePousse < 0.005, `bottleneck : la main glisse le long du manche (${(blues.glisse * 1000).toFixed(0)} mm) sans pousser la corde`)
  verifier(blues.mainsNote > 1.05 && blues.gauche > 1.03 && blues.mainsNote > blues.mainsSilence + 0.15, `harmonica : les deux mains en coupe sous la bouche sur la note (${blues.mainsNote.toFixed(2)} m), plus bas dans le silence (${blues.mainsSilence.toFixed(2)} m)`)

  console.log('Entrée en scène')
  verifier((await etat('tito')) === 'absent', 'au départ, Tito est absent')
  await page.getByRole('button', { name: /^Batterie/ }).click()
  verifier(await attendreEtat('tito', 'entree', 3000), 'toucher Batterie fait entrer Tito')
  verifier(await attendreEtat('tito', 'joue', 5000), 'puis il joue tout de suite (la musique démarre)')
  await page.getByRole('button', { name: 'Mettre en pause' }).click()
  verifier(await attendreEtat('tito', 'attente', 3000), 'pause : il attend')

  console.log('Lecture')
  await page.getByRole('button', { name: /^Guitare/ }).click()
  await page.getByRole('button', { name: /^Basse/ }).click()
  verifier(await attendreEtat('tito', 'joue', 5000), 'ajouter un musicien relance la musique : Tito rejoue')
  verifier(await attendreEtat('rico', 'joue', 5000), 'Rico joue aussi')
  await attendre(800)

  // Horloge audible : en retard sur l'horloge de programmation de Tone (anticipation + latence).
  const ecart = await page.evaluate(() => {
    const h = window.__studio.lireHorloge()
    const t = window.__studio.moteur.position().secondes
    return t - (h.temps * 60) / 100
  })
  verifier(ecart > 0.05 && ecart < 0.45, `l'image suit le son entendu, pas le son programmé à l'avance (décalage ${ecart.toFixed(3)} s)`)

  // Calage : on échantillonne, pendant la lecture, la position audible et le bras gauche de Tito.
  const ech = await page.evaluate(async () => {
    const out = []
    const fin = performance.now() + 7000
    while (performance.now() < fin) {
      const a = window.__anim.tito
      const h = window.__studio.lireHorloge()
      out.push({ pas: h.pas, bras: -a.pose.mainG[1], viv: a.vivacite })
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
  verifier(pres.length >= 2 && moy(pres) > moy(loin) + 0.03, `frappes calées sur la caisse claire (main gauche ${(-moy(pres)).toFixed(2)} m au moment des coups ; ${(-moy(loin)).toFixed(2)} m ailleurs ; ${pres.length} images)`)
  await page.screenshot({ path: 'scripts/captures/animation-lecture.png' })

  console.log('Coupure')
  await page.getByRole('button', { name: /^Batterie/ }).click() // ouvre son panneau
  await page.getByRole('button', { name: 'Couper le son' }).click()
  verifier(await attendreEtat('tito', 'attente', 3000), 'piste coupée : Tito s\'arrête de jouer')
  await attendre(1200)
  const immobile = await page.evaluate(async () => {
    let max = 0
    const r = window.__anim.tito.pose
    for (let i = 0; i < 20; i++) {
      const p = window.__anim.tito.pose
      const mains = [0, 1, 2].reduce((t, k) => t + Math.abs(p.mainD[k] - r.mainD[k]) + Math.abs(p.mainG[k] - r.mainG[k]), 0)
      max = Math.max(max, mains + Math.abs(p.y) + Math.abs(p.ecrase - 1))
      await new Promise((res) => setTimeout(res, 80))
    }
    return max
  })
  verifier(immobile < 0.015, `il reste immobile pendant que les autres jouent (mouvement max ${immobile.toFixed(4)})`)
  verifier((await etat('rico')) === 'joue', 'Rico continue de jouer')
  await page.getByRole('button', { name: 'Remettre le son' }).click()
  verifier(await attendreEtat('tito', 'joue', 3000), 'rétablie : Tito rejoue')

  console.log('Chanteur et effets de voix')
  await page.getByRole('button', { name: /^Chant/ }).click()
  verifier(await attendreEtat('nola', 'joue', 6000), 'Nola entre et chante')
  for (const nom of ['Aiguë', 'Grave', 'Robot', 'Écho', 'Cathédrale']) {
    await page.getByRole('button', { name: nom, exact: true }).click()
    await attendre(nom === 'Écho' ? 2500 : 1200)
    await page.screenshot({ path: `scripts/captures/animation-voix-${nom.normalize('NFD').replace(/[^a-zA-Z]/g, '').toLowerCase()}.png` })
  }
  await page.getByRole('button', { name: 'Naturelle', exact: true }).click()

  console.log('Changement de style : les musiciens changent d\'instrument')
  const materielDe = (id) => page.evaluate((id) => window.__anim[id]?.materiel, id)
  const attendreMateriel = async (id, voulu, max = 8000) => {
    const fin = Date.now() + max
    while (Date.now() < fin) { if ((await materielDe(id)) === voulu) return true; await attendre(100) }
    return false
  }
  await page.evaluate(() => window.__studio.useAudio.getState().choisirAmbiance('boom-bap'))
  verifier(await attendreMateriel('tito', 'platines'), 'boom bap : Tito passe aux platines')
  verifier(await attendreEtat('tito', 'joue', 6000), 'et il joue aussitôt')
  const disque = await page.evaluate(async () => {
    let max = 0
    for (let i = 0; i < 90; i++) {
      max = Math.max(max, Math.abs(window.__anim.tito.pose.disque))
      await new Promise((r) => requestAnimationFrame(r))
    }
    return max
  })
  verifier(disque > 0.1, `il scratche pendant la lecture (disque ±${disque.toFixed(2)} rad)`)
  await page.screenshot({ path: 'scripts/captures/animation-platines.png' })
  await page.evaluate(() => window.__studio.useAudio.getState().choisirAmbiance('funk-70'))
  verifier(await attendreMateriel('nola', 'micro-vintage'), 'funk : Nola prend un micro vintage')
  verifier(await attendreMateriel('tito', 'kit'), 'et Tito retrouve sa batterie')
  await page.evaluate(() => window.__studio.useAudio.getState().choisirAmbiance('lofi-chill'))
  verifier(await attendreMateriel('tito', 'pads'), 'lo-fi : Tito passe au pad de samples')
  await attendre(1500)
  await page.screenshot({ path: 'scripts/captures/animation-pads.png' })
  await page.evaluate(() => window.__studio.useAudio.getState().choisirAmbiance('rap-trap'))
  verifier(await attendreMateriel('bruno', 'boite-808'), 'rap : Bruno passe à la boîte à rythmes 808')
  verifier(await attendreMateriel('nola', 'micro-main') && await attendreMateriel('tito', 'platines'), 'Nola prend le micro à la main, Tito les platines')
  verifier(await attendreEtat('bruno', 'joue', 6000), 'et Bruno joue aussitôt sur la boîte à rythmes')
  await attendre(1500)
  await page.screenshot({ path: 'scripts/captures/animation-rap.png' })
  await page.evaluate(() => window.__studio.useAudio.getState().choisirAmbiance('soul-60'))
  verifier(await attendreMateriel('sonny', 'trompette'), `soul : Sonny monte sur scène avec sa trompette (${await materielDe('sonny')})`)
  verifier(await attendreEtat('rico', 'absent', 6000), 'et Rico lui laisse la place')
  verifier(await attendreMateriel('bruno', 'basse') && await attendreMateriel('tito', 'kit') && await attendreMateriel('nola', 'micro-vintage'), 'Bruno retrouve sa basse, Tito sa batterie, Nola prend le micro vintage')
  verifier(await attendreEtat('sonny', 'joue', 6000), 'et Sonny joue aussitôt')
  await attendre(1500)
  await page.screenshot({ path: 'scripts/captures/animation-soul.png' })
  await page.evaluate(() => window.__studio.useAudio.getState().choisirAmbiance('house-club'))
  verifier(await attendreMateriel('tito', 'platines') && await attendreMateriel('rico', 'guitare') && await attendreMateriel('nola', 'micro'), 'house : Tito aux platines, Rico revient avec sa guitare, Nola son micro')
  verifier(await attendreEtat('sonny', 'absent', 6000), 'et Sonny quitte la scène')
  verifier(await attendreEtat('tito', 'joue', 6000), 'et Tito mixe aussitôt')
  await attendre(1500)
  await page.screenshot({ path: 'scripts/captures/animation-house.png' })
  await page.evaluate(() => window.__studio.useAudio.getState().choisirAmbiance('blues-chicago'))
  verifier(await attendreMateriel('tito', 'kit') && await attendreMateriel('rico', 'guitare'), 'blues : Tito retrouve sa batterie, Rico garde sa guitare')
  const mellowBlues = await page.evaluate(() => window.__anim.nola?.materiel)
  verifier(mellowBlues === 'micro-vintage' || mellowBlues === 'harmonica', `Nola au micro vintage ou à l'harmonica selon sa boucle (${mellowBlues})`)
  await attendre(1500)
  await page.screenshot({ path: 'scripts/captures/animation-blues.png' })
  await page.evaluate(() => window.__studio.useAudio.getState().choisirAmbiance('pop-neon'))
  verifier(await attendreMateriel('tito', 'kit') && await attendreMateriel('nola', 'micro') && await attendreMateriel('bruno', 'basse') && await attendreMateriel('rico', 'guitare'), 'retour en pop : batterie, basse, guitare et micro d\'origine')

  console.log('Sortie')
  await page.getByRole('button', { name: 'Faire sortir Nola' }).click()
  verifier(await attendreEtat('nola', 'absent', 3000), 'Faire sortir : Nola quitte la scène')

  verifier(erreurs.length === 0, `aucune erreur dans la page${erreurs.length ? ' : ' + erreurs.slice(0, 3).join(' | ') : ''}`)
} finally {
  await nav.close()
  serveur.kill()
}
console.log(echecs ? `\n${echecs} vérification(s) en échec` : '\nTout est vert.')
process.exit(echecs ? 1 : 0)
