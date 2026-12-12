// Test de la réalisation automatique du clip (phase 6).
// Usage : npm run build && npm run test:realisation   → captures dans scripts/captures/
// 1. Règles du réalisateur pour toutes les combinaisons d'instruments (fonctions pures).
// 2. Cadrages : chaque plan, projeté dans un cadre 9:16, montre bien ce qu'il doit montrer.
// 3. Douceur : la caméra ne saute qu'aux coupes voulues, sur les débuts de mesure.
// 4. En direct sur un téléphone simulé : cadre 9:16 à l'écran, plans qui changent avec la musique.
import { createRequire } from 'node:module'
import { spawn } from 'node:child_process'
import { mkdirSync } from 'node:fs'
const { chromium, devices } = createRequire(import.meta.url)('playwright')

const PORT = 4187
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

try {
  await page.goto(`${BASE}/?qualite=basse&accueil=0`)
  await page.waitForFunction(() => window.__rendu && window.__studio, null, { timeout: 120000 })

  console.log('Réalisateur (toutes les combinaisons de 1 à 5 instruments, 10 tirages chacune)')
  const r = await page.evaluate(() => {
    const { arrangeur, realisateur, cadrage, catalogue, config, THREE } = window.__studio
    const insts = catalogue.INSTRUMENTS
    const regles = [], cadres = [], douceur = []
    const types = new Set()
    let minTypes = 99, nbPrises = [99, 0]
    const cam = new THREE.PerspectiveCamera(30, 9 / 16, 0.05, 500)
    const robotDe = (i) => config.ROBOT_PAR_INSTRUMENT[i]
    for (let masque = 1; masque < 32; masque++) {
      const choix = Object.fromEntries(insts.map((i, k) => [i, masque & (1 << k) ? catalogue.bouclesDe(i)[0].id : null]))
      const presents = insts.filter((i) => choix[i])
      for (let n = 0; n < 10; n++) {
        const plan = arrangeur.arranger(choix)
        const t = realisateur.realiser(plan)
        const nom = presents.join('+')
        const P = t.prises
        const qui = (m) => (m === plan.accordFinal.mesure ? plan.accordFinal.instruments : arrangeur.jouentA(plan, m))
        nbPrises = [Math.min(nbPrises[0], P.length), Math.max(nbPrises[1], P.length)]
        if (P[0].debut !== 0 || Math.abs(P[P.length - 1].fin - t.duree) > 1e-6) regles.push(`${nom} : début ou fin manquant`)
        P.forEach((p, k) => {
          types.add(p.type)
          if (k > 0 && P[k - 1].fin !== p.debut) regles.push(`${nom} : trou entre les plans ${k - 1} et ${k}`)
          if (!Number.isInteger(p.debut)) regles.push(`${nom} : coupe hors temps fort (${p.debut})`)
          const d = p.fin - p.debut
          if (d < 1 || (d > 2 && !p.final)) regles.push(`${nom} : plan de ${d} mesures`)
          if (k > 0 && P[k - 1].type === p.type && P[k - 1].vedette === p.vedette) regles.push(`${nom} : deux plans identiques de suite (${p.type})`)
          if (p.vedette && !qui(p.debut).includes(p.vedette)) regles.push(`${nom} : gros plan sur ${p.vedette} qui ne joue pas`)
        })
        for (const s of plan.sections) {
          const p = P.find((x) => x.debut === s.debut)
          if (!p || p.transition !== 'coupe') regles.push(`${nom} : pas de coupe franche au début de « ${s.nom} »`)
        }
        if (presents.length >= 2 && P.find((x) => x.section === 'refrain').type !== 'large') regles.push(`${nom} : le refrain ne s'ouvre pas en plan large`)
        if (P[0].vedette !== plan.sections[0].parMesure[0][0]) regles.push(`${nom} : l'intro ne filme pas l'instrument qui commence`)
        if (presents.length >= 3) minTypes = Math.min(minTypes, new Set(P.map((x) => x.type)).size)

        if (n > 1) continue // cadrages et douceur : 2 tirages par combinaison suffisent
        // ——— Cadrages ———
        for (const p of P) {
          const [v0, v1] = cadrage.vuesPrise(p)
          for (const [nomVue, v] of [['départ', v0], ['milieu', cadrage.melangerVues(v0, v1, 0.5)], ['arrivée', v1]]) {
            cadrage.placer(cam, v)
            cam.aspect = 9 / 16
            cam.updateProjectionMatrix()
            const ou = `${nom} · ${p.type}${p.vedette ? ' ' + p.vedette : ''} (${nomVue})`
            if (cam.position.y < 0.3) cadres.push(`${ou} : caméra sous le sol`)
            if (cam.position.z < -0.6) cadres.push(`${ou} : caméra derrière le groupe`)
            for (const id of Object.keys(config.PLACES)) {
              const pl = config.PLACES[id].p
              if (Math.hypot(cam.position.x - pl[0], cam.position.z - pl[2]) < 0.9 && cam.position.y < 2.4) cadres.push(`${ou} : caméra dans ${id}`)
            }
            const proj = (pts) => pts.map((q) => q.clone().project(cam))
            const tient = (pts, tx, ty) => pts.every((q) => Math.abs(q.x) <= tx && Math.abs(q.y) <= ty && q.z < 1)
            if (p.vedette) {
              // Zoom lent : seul le cadre d'arrivée est serré (au départ et pendant, il montre les alentours).
              if (nomVue !== 'arrivée' && p.type === 'zoom') continue
              const pts = proj(cadrage.pointsSujets([p.vedette], 0.6))
              const haut = Math.max(...pts.map((q) => q.y))
              const cx = pts.reduce((a, q) => a + q.x, 0) / pts.length
              if (haut > 1.0 || haut < 0.5) cadres.push(`${ou} : tête mal placée (haut à ${haut.toFixed(2)})`)
              if (Math.abs(cx) > 0.35) cadres.push(`${ou} : musicien décentré (${cx.toFixed(2)})`)
              // Personne devant la vedette (entre la caméra et sa tête).
              const cible = new THREE.Vector3(...config.repere(robotDe(p.vedette), [0, 1.4, 0]))
              for (const id of Object.keys(config.PLACES)) {
                if (id === robotDe(p.vedette)) continue
                const pl = config.PLACES[id].p
                const a = new THREE.Vector2(cam.position.x, cam.position.z), b = new THREE.Vector2(cible.x, cible.z), c = new THREE.Vector2(pl[0], pl[2])
                const ab = b.clone().sub(a), u = Math.max(0, Math.min(1, c.clone().sub(a).dot(ab) / ab.lengthSq()))
                const dist = a.clone().addScaledVector(ab, u).distanceTo(c)
                const hauteurLigne = cam.position.y + (cible.y - cam.position.y) * u
                if (u < 0.92 && dist < 0.45 && hauteurLigne < 2.0) cadres.push(`${ou} : ${id} masque la vedette`)
              }
            } else if (p.type === 'travelling') {
              // Travelling : le groupe défile, mais il y a toujours au moins un musicien en entier à l'image.
              const entiers = p.sujets.filter((i) => tient(proj(cadrage.pointsSujets([i])), 1, 1.02))
              if (entiers.length === 0) cadres.push(`${ou} : aucun musicien en entier à l'image`)
              if (!tient(proj(cadrage.pointsSujets(p.sujets)), 99, 1.02)) cadres.push(`${ou} : têtes coupées`)
            } else {
              const pts = proj(cadrage.pointsSujets(p.sujets))
              if (!tient(pts, 1.1, 1.02)) cadres.push(`${ou} : le groupe sort du cadre`)
            }
          }
        }
        // ——— Douceur (60 images par seconde, sans la respiration) ———
        let avant = null
        const coupes = new Set(P.filter((x, k) => k > 0 && x.transition === 'coupe').map((x) => x.debut))
        const pas = 1 / 60 / 2.4
        for (let m = 0; m < t.duree; m += pas) {
          const { vue } = cadrage.vueA(t, m, 9 / 16, false)
          cadrage.placer(cam, vue)
          const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion)
          const etat = { pos: cam.position.clone(), dir, fov: vue.fov, m }
          if (avant) {
            const saut = etat.pos.distanceTo(avant.pos) > 0.5 || (etat.dir.angleTo(avant.dir) * 180) / Math.PI > 1.2 || Math.abs(etat.fov - avant.fov) > 0.6
            const coupe = [...coupes].some((c) => avant.m < c && m >= c)
            if (saut && !coupe) douceur.push(`${nom} : à-coup à la mesure ${m.toFixed(2)}`)
          }
          avant = etat
        }
      }
    }
    return { regles: regles.slice(0, 6), nbR: regles.length, cadres: [...new Set(cadres)].slice(0, 8), nbC: cadres.length, douceur: douceur.slice(0, 5), nbD: douceur.length, minTypes, types: [...types], nbPrises }
  })
  verifier(r.nbR === 0, `coupes sur les temps forts et au début de chaque section, plans de 1 à 2 mesures (${r.nbPrises.join(' à ')} plans par morceau), jamais deux fois le même plan, gros plan sur celui qui joue, refrain en plan large${r.nbR ? ' — ' + r.regles.join(' | ') : ''}`)
  verifier(r.types.length === 6, `les six sortes de plans sont utilisées (${r.types.join(', ')})`)
  verifier(r.minTypes >= 4, `au moins 4 sortes de plans par clip dès 3 instruments (${r.minTypes})`)
  verifier(r.nbC === 0, `cadrages 9:16 justes : têtes dans le cadre, musicien centré et non masqué, groupe entier, caméra jamais dans un robot${r.nbC ? ' — ' + r.cadres.join(' | ') : ''}`)
  verifier(r.nbD === 0, `mouvements doux : la caméra ne saute qu'aux coupes franches${r.nbD ? ' — ' + r.douceur.join(' | ') : ''}`)

  console.log('Clip en direct (5 instruments)')
  await page.getByRole('button', { name: /^Batterie/ }).tap()
  await page.evaluate(() => {
    const st = window.__studio.useAudio.getState()
    for (const [i, b] of Object.entries({ basse: 'bas-02', guitare: 'gui-01', piano: 'pia-01', chant: 'cha-01' })) st.choisirBoucle(i, b)
  })
  await attendre(1500)
  await page.getByRole('button', { name: 'Générer le clip' }).tap()
  await page.waitForSelector('.cadre-clip')
  await attendre(300)
  const geo = await page.evaluate(() => {
    const c = document.querySelector('.cadre-clip').getBoundingClientRect()
    const p = document.querySelector('.panneau').getBoundingClientRect()
    const b = document.querySelector('.barre-haut button').getBoundingClientRect()
    return { ratio: c.width / c.height, dansEcran: c.left >= 0 && c.right <= innerWidth && c.top >= 0, auDessus: c.bottom <= p.top, libreBouton: c.left >= b.right || c.top >= b.bottom, largeur: c.width / innerWidth, neons: !!document.querySelector('.pastilles-neon') }
  })
  verifier(Math.abs(geo.ratio - 9 / 16) < 0.01, `cadre du clip au format 9:16 (${geo.ratio.toFixed(3)})`)
  verifier(geo.dansEcran && geo.auDessus && geo.libreBouton, `le cadre tient dans l'écran, au-dessus du panneau, sans passer sous le bouton Retour (${Math.round(geo.largeur * 100)} % de la largeur)`)
  verifier(!geo.neons, 'les réglages de néons sont masqués pendant le clip')
  // Relevé des changements de plan pendant tout le morceau.
  const releve = await page.evaluate(async () => {
    const changes = []
    let dernier = -1
    const debut = performance.now()
    while (!window.__studio.useAudio.getState().morceauFini && performance.now() - debut < 75000) {
      const c = window.__camera
      if (c.index !== dernier) {
        changes.push({ index: c.index, mesures: c.mesures, pas: window.__studio.lireHorloge().pas, legende: document.querySelector('.legende-plan')?.textContent })
        dernier = c.index
      }
      await new Promise((r) => requestAnimationFrame(r))
    }
    return { changes, fini: window.__studio.useAudio.getState().morceauFini, nb: window.__tournage.prises.length, debuts: window.__tournage.prises.map((p) => p.debut) }
  })
  const decales = releve.changes.slice(1).filter((c) => c.mesures - releve.debuts[c.index] > 0.25 || c.mesures < releve.debuts[c.index])
  console.log('    ' + releve.changes.map((c) => `${c.index}@${c.mesures.toFixed(2)}`).join(' '))
  verifier(releve.fini && releve.changes.length >= releve.nb - 1, `${releve.changes.length} plans filmés sur ${releve.nb} prévus, jusqu'à la fin du morceau`)
  verifier(decales.length === 0, `chaque coupe tombe sur son début de mesure, à l'image près${decales.length ? ' — ' + decales.map((c) => `plan ${c.index} à ${c.mesures.toFixed(2)}`).join(', ') : ''}`)
  verifier(releve.changes.every((c) => c.legende), `la légende suit les plans (${releve.changes.slice(0, 4).map((c) => c.legende).join(' → ')} …)`)
  await page.screenshot({ path: 'scripts/captures/realisation-fin.png' })
  verifier(erreurs.length === 0, `aucune erreur dans la page${erreurs.length ? ' : ' + erreurs.slice(0, 3).join(' | ') : ''}`)
} finally {
  await nav.close()
  serveur.kill()
}
console.log(echecs ? `\n${echecs} vérification(s) en échec` : '\nTout est vert.')
process.exit(echecs ? 1 : 0)
