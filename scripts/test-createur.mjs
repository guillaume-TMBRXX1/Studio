// Test de l'interface de création (phase 4), sur un téléphone simulé (écran tactile).
// Usage : npm run build && npm run test:createur   → captures dans scripts/captures/
// Vérifie le parcours d'un débutant : instrument → boucle → Surprends-moi → néons → Générer le clip,
// les règles de « Surprends-moi », la taille des zones à toucher, et l'absence d'erreur.
import { createRequire } from 'node:module'
import { spawn } from 'node:child_process'
import { mkdirSync } from 'node:fs'
const { chromium, devices } = createRequire(import.meta.url)('playwright')

const PORT = 4184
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
const bouton = (nom) => page.getByRole('button', { name: nom })
const pistes = () => page.evaluate(() => window.__studio.useAudio.getState().pistes)
const capture = (nom) => page.screenshot({ path: `scripts/captures/createur-${nom}.png` })

try {
  await page.goto(`${BASE}/?qualite=basse`)
  await page.waitForFunction(() => window.__rendu && window.__studio, null, { timeout: 120000 })

  console.log('Page d\'accueil')
  verifier(await page.getByRole('heading', { name: /STUDIO/ }).isVisible(), 'titre STUDIO')
  verifier((await page.getByRole('button').count()) === 1 && (await bouton('Créer mon clip').isVisible()), 'un seul bouton : « Créer mon clip »')
  await page.waitForFunction(() => Object.values(window.__anim ?? {}).filter((a) => a.etat === 'joue').length >= 2, null, { timeout: 20000 }).catch(() => {})
  const joueurs = await page.evaluate(() => Object.values(window.__anim).filter((a) => a.etat === 'joue').length)
  verifier(joueurs >= 2, `le clip de démonstration tourne derrière (${joueurs} musiciens jouent)`)
  verifier(await page.evaluate(() => window.__studio.moteur.morceau === null && !window.__studio.useAudio.getState().enLecture), 'sans son et sans toucher au moteur audio')
  await capture('0-accueil')
  await bouton('Créer mon clip').tap()
  await page.getByText('Choisis un instrument pour faire entrer un musicien.').waitFor({ timeout: 5000 })
  await page.waitForFunction(() => Object.values(window.__anim).every((a) => a.etat === 'absent'), null, { timeout: 5000 }).catch(() => {})
  verifier(await page.evaluate(() => Object.values(window.__anim).every((a) => a.etat === 'absent')), '« Créer mon clip » : la démo s\'efface, le studio est vide')
  await attendre(800)
  let touchers = 0
  const toucher = async (loc) => { touchers++; await loc.tap() }
  const debut = Date.now()

  console.log('Écran vide')
  verifier(await page.getByText('Choisis un instrument pour faire entrer un musicien.').isVisible(), 'consigne : « Choisis un instrument… »')
  verifier(await bouton('Générer le clip').isDisabled(), '« Générer le clip » attend au moins un musicien')
  await capture('1-vide')

  console.log('Premier instrument')
  await toucher(bouton(/^Batterie/))
  await page.waitForFunction(() => window.__anim?.pogo?.etat === 'joue', null, { timeout: 8000 }).catch(() => {})
  verifier((await page.evaluate(() => window.__anim.pogo.etat)) === 'joue', 'Pogo entre et joue aussitôt, sans appuyer sur Écouter')
  verifier(await page.getByRole('heading', { name: /Batterie · Pogo/ }).isVisible(), 'le panneau de Pogo s\'ouvre')
  const nbBoucles = await page.locator('.panneau .boucle').count()
  verifier(nbBoucles === 10, `10 boucles proposées, avec des noms (${nbBoucles})`)
  await capture('2-batterie')

  console.log('Changer de boucle')
  await toucher(page.locator('.panneau .boucle', { hasText: 'Pluie fine' }))
  verifier((await pistes()).batterie.boucle === 'bat-02', '« Pluie fine » est choisie')
  verifier(await page.locator('.panneau .boucle.active', { hasText: 'Pluie fine' }).isVisible(), 'et marquée comme active')

  console.log('Surprends-moi')
  await toucher(bouton('Surprends-moi'))
  await attendre(1500)
  const apres = await pistes()
  const presents = Object.entries(apres).filter(([, p]) => p.boucle).map(([i]) => i)
  verifier(presents.length >= 3 && apres.batterie.boucle && apres.basse.boucle, `un groupe complet entre en scène (${presents.join(', ')})`)
  const enScene = await page.evaluate(() => Object.values(window.__anim).filter((a) => ['joue', 'entree', 'attente'].includes(a.etat)).length)
  verifier(enScene === presents.length, `chaque instrument a son musicien sur scène (${enScene})`)
  await attendre(1500)
  await capture('3-surprise')

  // Règles du mélange, sur 500 tirages.
  const regles = await page.evaluate(() => {
    const { surprendre, catalogue } = window.__studio
    let fautes = 0, identiques = 0, precedent = null
    const tailles = {}
    for (let i = 0; i < 500; i++) {
      const m = surprendre(precedent ?? undefined)
      const b = Object.values(m).filter(Boolean).map((id) => catalogue.boucle(id))
      const n = b.length
      tailles[n] = (tailles[n] ?? 0) + 1
      const ints = b.map((x) => x.intensite)
      if (!m.batterie || !m.basse || n < 3) fautes++
      if (Math.max(...ints) - Math.min(...ints) > 2) fautes++
      const g = m.guitare && catalogue.boucle(m.guitare), p = m.piano && catalogue.boucle(m.piano)
      if (g && p && g.motif.jeu === 'arpege' && p.motif.jeu === 'arpege') fautes++
      if (precedent && JSON.stringify(precedent) === JSON.stringify(m)) identiques++
      precedent = m
    }
    return { fautes, identiques, tailles }
  })
  verifier(regles.fautes === 0, `500 mélanges respectent les règles (batterie + basse, énergies proches, pas deux arpèges) — tailles ${JSON.stringify(regles.tailles)}`)
  verifier(regles.identiques === 0, 'jamais deux fois de suite le même mélange')

  console.log('Ma mélodie (chant)')
  await toucher(bouton(/^Chant/)).catch(() => {})
  touchers--
  await page.getByRole('radio', { name: /Ma mélodie/ }).tap()
  await page.getByRole('dialog', { name: 'Ma mélodie' }).waitFor({ timeout: 5000 })
  verifier(await page.evaluate(() => window.__studio.useAudio.getState().pistes.chant.boucle?.startsWith('ma-melodie-')), 'Mellow chante la mélodie du visiteur (déjà proposée à la première visite)')
  await bouton('Effacer').tap()
  await attendre(300)
  const zone = await page.locator('.cases').first().boundingBox()
  await page.mouse.move(zone.x + zone.width / 16, zone.y + zone.height * 0.25)
  await page.mouse.down()
  for (let c = 1; c <= 3; c++) await page.mouse.move(zone.x + (zone.width / 8) * (c + 0.5), zone.y + zone.height * 0.6)
  await page.mouse.up()
  await attendre(400)
  const premiere = await page.evaluate(() => JSON.parse(localStorage.getItem('studio.melodie')).mesures[0].join(' '))
  verifier(premiere === 'C5 - - - . . . .', `poser une note et glisser la tient sur 4 croches (« ${premiere} »)`)
  await page.getByRole('button', { name: 'Ou', exact: true }).tap()
  await attendre(300)
  verifier(await page.evaluate(() => window.__studio.catalogue.boucle(window.__studio.useAudio.getState().pistes.chant.boucle).motif.syllabe === 'ou'), 'syllabe « Ou » appliquée à la voix')
  const reglesMelodie = await page.evaluate(() => {
    const { proposerMelodie, NOTES, estDansAccord } = window.__studio.melodie
    let fautes = 0, horsGamme = 0, finsCourtes = 0, differentes = new Set()
    for (let k = 0; k < 300; k++) {
      const m = proposerMelodie('la')
      differentes.add(JSON.stringify(m.mesures))
      m.mesures.forEach((l, mesure) => l.forEach((j, i) => {
        if (j === '.' || j === '-') return
        if (!NOTES.includes(j)) horsGamme++
        if (i % 4 === 0 && !estDansAccord(j, mesure)) fautes++
      }))
      const fin = m.mesures[3]
      const derniere = fin.map((j, i) => (j !== '.' && j !== '-' ? i : -1)).filter((i) => i >= 0).pop()
      let n = 1
      while (fin[derniere + n] === '-') n++
      if (n < 3) finsCourtes++
    }
    return { fautes, horsGamme, finsCourtes, differentes: differentes.size }
  })
  verifier(reglesMelodie.fautes === 0 && reglesMelodie.horsGamme === 0, `« Proposer » : 300 mélodies, temps forts sur les notes de l'accord, rien hors de la gamme`)
  verifier(reglesMelodie.finsCourtes === 0 && reglesMelodie.differentes > 250, `elles finissent sur une note tenue et sont variées (${reglesMelodie.differentes} différentes)`)
  // Pour tous publics : ni accord, ni nom de note, ni solfège dans l'éditeur (textes visibles et lus à voix haute).
  const texteEditeur = await page.getByRole('dialog', { name: 'Ma mélodie' }).evaluate((d) => d.innerText + ' ' + [...d.querySelectorAll('[aria-label]')].map((e) => e.getAttribute('aria-label')).join(' '))
  const jargonEditeur = texteEditeur.match(/accord|mineur|majeur|gamme|croche|mesure|\b(do|ré|mi|fa|sol|si)\b/gi)
  verifier(!jargonEditeur, `éditeur de mélodie sans vocabulaire musical${jargonEditeur ? ' — trouvé : ' + jargonEditeur.join(', ') : ''}`)
  verifier(/aigu/.test(texteEditeur) && /grave/.test(texteEditeur), 'la hauteur des notes est indiquée par « aigu » et « grave »')
  await page.screenshot({ path: 'scripts/captures/createur-melodie.png' })
  await bouton('Terminé').tap()
  verifier(!(await page.getByRole('dialog', { name: 'Ma mélodie' }).isVisible()), '« Terminé » referme l\'éditeur')

  console.log('Couleur des néons')
  await toucher(page.getByRole('radio', { name: 'Néons rose' }))
  const neon = await page.evaluate(() => getComputedStyle(document.querySelector('.createur')).getPropertyValue('--neon').trim().toLowerCase())
  verifier(neon === '#ff4fa3', `néons roses (${neon})`)

  console.log('Générer le clip')
  await toucher(bouton('Générer le clip'))
  await page.getByRole('heading', { name: /Ton morceau/ }).waitFor({ timeout: 5000 }).catch(() => {})
  verifier(await page.getByRole('heading', { name: /Ton morceau/ }).isVisible(), 'le morceau arrangé démarre (panneau « Ton morceau »)')
  const duree = (Date.now() - debut) / 1000
  verifier(touchers <= 6, `mélange complet et clip demandé en ${touchers} touchers (${duree.toFixed(0)} s pour le script, avec les attentes)`)
  await capture('4-generer')
  await attendre(1500)
  await toucher(bouton('Revenir au studio'))
  verifier(await bouton(/^Chant/).isVisible(), 'retour au studio : les instruments réapparaissent')

  console.log('Styles musicaux')
  await bouton(/^Style : Pop/).tap()
  verifier(await page.getByRole('radiogroup', { name: 'Ambiances Lo-fi' }).isVisible(), 'le panneau des styles s\'ouvre (Pop, Hip-hop, Rap, Soul, Blues, Funk, Lo-fi, House)')
  // Rap : trois musiciens changent d'instrument.
  await page.getByRole('radiogroup', { name: 'Ambiances Rap' }).getByRole('radio').first().tap()
  await attendre(800)
  const sceneRap = await page.locator('.scene-style').textContent().catch(() => '')
  verifier(/Pogo aux platines/.test(sceneRap) && /Brutus à la boîte à rythmes 808/.test(sceneRap) && /Mellow au micro à la main/.test(sceneRap), `rap : « ${sceneRap} »`)
  await capture('5-styles-rap')
  // Soul : la guitare devient trompette, le clavier un orgue.
  await page.getByRole('radiogroup', { name: 'Ambiances Soul' }).getByRole('radio').first().tap()
  await attendre(800)
  const sceneSoul = await page.locator('.scene-style').textContent().catch(() => '')
  verifier(/Nébule à la trompette/.test(sceneSoul) && /Pixel à l'orgue/.test(sceneSoul) && /Mellow au micro vintage/.test(sceneSoul), `soul : « ${sceneSoul} »`)
  await capture('5-styles-soul')
  // House : Pogo aux platines, Pixel au synthé.
  await page.getByRole('radiogroup', { name: 'Ambiances House' }).getByRole('radio').first().tap()
  await attendre(800)
  const sceneHouse = await page.locator('.scene-style').textContent().catch(() => '')
  verifier(/Pogo aux platines/.test(sceneHouse) && /Pixel au synthé/.test(sceneHouse), `house : « ${sceneHouse} »`)
  await capture('5-styles-house')
  // Blues : retour à la batterie ; Mellow au micro vintage.
  await page.getByRole('radiogroup', { name: 'Ambiances Blues' }).getByRole('radio').first().tap()
  await attendre(800)
  const sceneBlues = await page.locator('.scene-style').textContent().catch(() => '')
  verifier(/Mellow au micro vintage/.test(sceneBlues) && !/platines|synthé/.test(sceneBlues), `blues : « ${sceneBlues} »`)
  await capture('5-styles-blues')
  await page.getByRole('radiogroup', { name: 'Ambiances Lo-fi' }).getByRole('radio').first().tap()
  await attendre(800)
  const lofi = await page.evaluate(() => {
    const { useAudio, moteur } = window.__studio
    const e = useAudio.getState()
    return { ambiance: e.ambiance, tempo: Math.round(moteur.ambiance.tempo), ids: Object.values(e.pistes).map((p) => p.boucle).filter(Boolean) }
  })
  verifier(lofi.ambiance === 'lofi-chill' && lofi.tempo === 76, `style lo-fi choisi en un toucher : ${lofi.tempo} BPM`)
  verifier(lofi.ids.length > 0 && lofi.ids.every((id) => id.startsWith('lf-') || id.startsWith('ma-melodie-')), `les musiciens passent sur des boucles lo-fi (${lofi.ids.join(', ')})`)
  verifier(await bouton(/^Style : Lo-fi/).isVisible() || (await page.getByRole('heading', { name: /Style · Lo-fi/ }).isVisible()), 'le titre du panneau affiche le nouveau style')
  const scene = await page.locator('.scene-style').textContent().catch(() => '')
  verifier(/Pogo au pad de samples/.test(scene ?? ''), `le panneau annonce les changements d'instrument (« ${scene} »)`)
  await capture('5-styles')

  console.log('Humeur')
  const humeurs = page.getByRole('radiogroup', { name: 'Humeur de la musique' })
  const nomsHumeurs = (await humeurs.getByRole('radio').allTextContents()).map((t) => t.trim())
  verifier(nomsHumeurs.join(',') === "D'origine,Mélancolique,Joyeuse,Rêveuse,Intense", `le style d'origine et quatre humeurs (${nomsHumeurs.join(', ')})`)
  verifier((await humeurs.getByRole('radio', { checked: true }).textContent()).trim() === "D'origine", 'au départ, le style joue tel qu\'il est écrit')
  const avantHumeur = await page.evaluate(() => {
    const { useAudio } = window.__studio
    useAudio.getState().choisirBoucle('basse', 'lf-bas-01')
    void useAudio.getState().lancer()
    return window.__studio.motifs.evenements(window.__studio.catalogue.boucle('lf-bas-01')).map((e) => e.notes[0]).join(' ')
  })
  await humeurs.getByRole('radio', { name: 'Joyeuse' }).tap()
  await attendre(2500)
  const joyeuse = await page.evaluate(() => {
    const { useAudio, motifs, catalogue } = window.__studio
    const e = useAudio.getState()
    return { humeur: e.humeur, enLecture: e.enLecture, basse: e.pistes.basse.boucle, notes: motifs.evenements(catalogue.boucle('lf-bas-01')).map((x) => x.notes[0]).join(' ') }
  })
  verifier(joyeuse.humeur === 'joyeuse' && joyeuse.basse === 'lf-bas-01' && joyeuse.notes !== avantHumeur, `humeur « Joyeuse » : la basse garde sa boucle mais joue d'autres notes (${joyeuse.notes.split(' ').slice(0, 4).join(' ')}…)`)
  verifier(joyeuse.enLecture, 'la musique continue pendant le changement d\'humeur')
  verifier(/84 BPM/.test(await page.getByRole('heading', { name: /Style/ }).locator('..').textContent()), 'le tempo affiché suit l\'humeur (lo-fi joyeux : 84 BPM)')
  verifier(/lumineuse/.test(await page.locator('#humeur-description').textContent()), 'l\'humeur choisie est décrite en mots simples')
  const textePanneau = await page.locator('.liste-styles').innerText()
  const jargonStyles = textePanneau.match(/accord|mineur|majeur|gamme|tonalit/gi)
  verifier(!jargonStyles, `panneau des styles sans vocabulaire musical${jargonStyles ? ' — trouvé : ' + jargonStyles.join(', ') : ''}`)
  await capture('5-humeur')
  // L'humeur est gardée quand on change de style.
  await page.getByRole('radiogroup', { name: 'Ambiances Funk' }).getByRole('radio').first().tap()
  await attendre(800)
  verifier((await humeurs.getByRole('radio', { checked: true }).textContent()).trim() === 'Joyeuse', 'l\'humeur choisie est gardée en changeant de style')
  await page.getByRole('radiogroup', { name: 'Ambiances Lo-fi' }).getByRole('radio').first().tap()
  await humeurs.getByRole('radio', { name: "D'origine" }).tap()
  await attendre(400)
  await bouton('Terminé').tap()
  verifier(await bouton(/^Style : Lo-fi.*humeur d'origine/).isVisible(), 'la pastille affiche « Lo-fi » et l\'humeur une fois le panneau refermé')

  console.log('Ergonomie au doigt')
  await toucher(bouton(/^Chant/))
  await attendre(600)
  await capture('5-chant')
  const petites = await page.evaluate(() =>
    [...document.querySelectorAll('button')]
      .filter((b) => !b.classList.contains('pastille-neon') && b.offsetParent)
      .map((b) => ({ t: b.textContent.trim() || b.getAttribute('aria-label'), w: b.getBoundingClientRect().width, h: b.getBoundingClientRect().height }))
      .filter((r) => r.w < 44 || r.h < 40),
  )
  verifier(petites.length === 0, `toutes les commandes font au moins 44 px de large et 40 de haut${petites.length ? ' — trop petites : ' + petites.map((p) => `${p.t} (${Math.round(p.w)}×${Math.round(p.h)})`).join(', ') : ''}`)
  const mesure = await page.evaluate(() => ({ large: document.documentElement.scrollWidth > innerWidth, part: document.querySelector('.rangee-instruments').getBoundingClientRect().top / innerHeight }))
  const debordement = mesure.large || mesure.part < 0.4
  console.log('    (la scène occupe ' + Math.round(mesure.part * 100) + ' % de la hauteur)')
  verifier(!debordement, 'rien ne déborde de l\'écran, la scène garde au moins 40 % de la hauteur, même avec le panneau du chant ouvert')

  verifier(erreurs.length === 0, `aucune erreur dans la page${erreurs.length ? ' : ' + erreurs.slice(0, 3).join(' | ') : ''}`)
} finally {
  await nav.close()
  serveur.kill()
}
console.log(echecs ? `\n${echecs} vérification(s) en échec` : '\nTout est vert.')
process.exit(echecs ? 1 : 0)
