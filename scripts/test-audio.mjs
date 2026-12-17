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
  const nbAmbiances = await page.evaluate(() => window.__studio.styles.AMBIANCES.length)
  verifier(ids.length === 50 * nbAmbiances, `${50 * nbAmbiances} boucles au catalogue, 50 par ambiance (${ids.length} pour ${nbAmbiances} ambiances)`)
  verifier(new Set(ids).size === ids.length, 'identifiants de boucles uniques')
  const parInstrument = await page.evaluate(() =>
    window.__studio.styles.AMBIANCES.flatMap((a) => window.__studio.catalogue.INSTRUMENTS.map((i) => window.__studio.catalogue.bouclesDe(i, a.id).length)),
  )
  verifier(parInstrument.every((n) => n === 10), `10 boucles par instrument dans chaque ambiance`)
  const muettes = []
  const saturees = []
  // Même volume perçu pour toutes les boucles (gains de src/data/niveaux.json, `npm run niveaux`).
  const cible = await page.evaluate(() => window.__studio.niveaux.CIBLE_LUFS)
  const horsCible = []
  const cretes = {}
  for (const [n, id] of ids.entries()) {
    // Page rechargée toutes les 40 boucles : la mémoire des rendus hors ligne précédents est libérée.
    if (n && n % 40 === 0) {
      await page.reload()
      await page.waitForFunction(() => window.__studio)
    }
    const r = await page.evaluate((id) => window.__studio.rendreBoucle(id), id)
    cretes[id] = r.crete
    if (r.rms < 0.003) muettes.push(`${id} (${r.rms.toFixed(4)})`)
    // Boucle seule, avant le mixage : ses crêtes peuvent dépasser 1 (le son reste en nombres décimaux
    // jusqu'au limiteur ; à volume perçu égal, une batterie très percutante a des crêtes hautes), mais
    // pas de plus de 8 dB. Le mélange complet, lui, ne doit jamais atteindre 1 (vérifié plus bas).
    if (r.crete > 2.5) saturees.push(`${id} (${r.crete.toFixed(2)})`)
    if (Math.abs(r.lufs - cible) > 1) horsCible.push(`${id} (${r.lufs.toFixed(1)})`)
  }
  verifier(muettes.length === 0, `toutes les boucles produisent du son${muettes.length ? ' — muettes : ' + muettes.join(', ') : ''}`)
  verifier(saturees.length === 0, `aucune boucle ne dépasse +8 dB avant le mixage${saturees.length ? ' — ' + saturees.join(', ') : ''}`)
  // Mixage complet (les 5 instruments, compresseur, limiteur) : jamais d'écrêtage, dans aucun style.
  // Dans chaque ambiance, la boucle la plus crête de chaque instrument.
  const melanges = await page.evaluate(async (cretes) => {
    const { catalogue, styles, rendreMelange } = window.__studio
    const res = []
    for (const a of styles.AMBIANCES) {
      const ids = catalogue.INSTRUMENTS.map((i) => catalogue.bouclesDe(i, a.id).map((b) => b.id).reduce((x, y) => (cretes[y] > cretes[x] ? y : x)))
      res.push({ ambiance: a.id, ...(await rendreMelange(ids)) })
    }
    return res
  }, cretes)
  const ecretes = melanges.filter((m) => m.crete >= 1)
  verifier(ecretes.length === 0, `mixage complet sans écrêtage dans chaque style (crête max ${Math.max(...melanges.map((m) => m.crete)).toFixed(2)})${ecretes.length ? ' — ' + ecretes.map((m) => `${m.ambiance} ${m.crete.toFixed(2)}`).join(', ') : ''}`)
  verifier(horsCible.length === 0, `toutes les boucles au même volume perçu (${cible} LUFS ±1 dB, tous instruments et styles)${horsCible.length ? ' — hors cible : ' + horsCible.join(', ') : ''}`)
  const duree = (await page.evaluate(() => window.__studio.rendreBoucle('bat-01'))).secondes
  verifier(Math.abs(duree - 10.1) < 0.05, `durée d'une boucle pop : 4 mesures à 100 BPM = 9,6 s (+0,5 s de queue) → ${duree.toFixed(2)} s`)
  const dureeLofi = (await page.evaluate(() => window.__studio.rendreBoucle('lf-bat-01'))).secondes
  verifier(Math.abs(dureeLofi - (4 * 4 * 60) / 76 - 0.5) < 0.05, `une boucle lo-fi suit son tempo : 4 mesures à 76 BPM (+0,5 s) → ${dureeLofi.toFixed(2)} s`)

  console.log('Styles et harmonie')
  const harmonie = await page.evaluate(() => {
    const { motifs, catalogue } = window.__studio
    const notes = (id) => motifs.evenements(catalogue.boucle(id)).map((e) => e.notes.join('+'))
    return {
      // « R-----..3-----a- » sur Fmaj9 | Em7 | Dm9 | Cmaj9 : fondamentale, tierce, note de passage.
      basseLofi: notes('lf-bas-02'),
      // Accord de 4 notes (neuvième) et fondamentale à la main gauche du piano.
      pianoBoomBap: notes('bb-pia-01')[0],
      sons: [catalogue.boucle('fk-gui-02'), catalogue.boucle('lf-pia-01'), catalogue.boucle('bb-bat-01')].map((b) => motifs.evenements(b)[0].son),
    }
  })
  verifier(harmonie.basseLofi.join(' ') === 'F1 A1 D#1 E1 G1 C#2 D2 F2 B1 C2 E2 E1', `basse : tierces justes et notes de passage vers l'accord suivant (${harmonie.basseLofi.join(' ')})`)
  verifier(harmonie.pianoBoomBap === 'A2+G3+B3+C4+E4', `accords enrichis (Am9 au piano : ${harmonie.pianoBoomBap})`)
  verifier(harmonie.sons.join(' ') === 'muet rhodes poussiere', `sons par défaut de l'ambiance : guitare funk étouffée, Rhodes lo-fi, batterie boom bap (${harmonie.sons.join(' ')})`)

  console.log('Rap : roulements, basse 808, ad-libs')
  const rap = await page.evaluate(() => {
    const { motifs, catalogue } = window.__studio
    const ev = (id) => motifs.evenements(catalogue.boucle(id))
    const charleston = ev('rt-bat-04').filter((e) => e.notes[0] === 'hihat' && e.pas < 16)
    const basse = ev('rt-bas-03').filter((e) => e.pas < 16)
    const chant = ev('rt-cha-01').filter((e) => e.notes[0] === 'adlib')
    return {
      roulements: charleston.filter((e) => e.repete === 3).map((e) => e.pas),
      basse: basse.map((e) => e.notes[0] + (e.glisse ? '~' : '')),
      sons: [...new Set(ev('rt-bas-01').map((e) => e.son)), ...new Set(ev('rt-bat-01').map((e) => e.son))],
      adlibs: chant.map((e) => `${Math.floor(e.pas / 16) + 1}:${e.son}`),
    }
  })
  verifier(rap.roulements.join(',') === '6,7,14,15', `charleston trap : roulements en triolet aux pas ${rap.roulements.join(', ')}`)
  verifier(rap.basse.join(' ') === 'A1 A2~ A1~', `808 : la fondamentale, puis glissé à l'octave et retour (${rap.basse.join(' ')})`)
  verifier(rap.sons.join(' ') === '808 trap', `sons par défaut du rap : basse 808, kit trap (${rap.sons.join(' ')})`)
  verifier(rap.adlibs.join(' ') === '2:ayy 4:yeah', `ad-libs du rappeur entre les phrases (${rap.adlibs.join(', ')})`)

  console.log('Soul : cuivres et orgue')
  const soul = await page.evaluate(() => {
    const { motifs, catalogue } = window.__studio
    const ev = (id) => motifs.evenements(catalogue.boucle(id))
    return {
      basse: ev('so-bas-01').map((e) => e.notes[0]),
      section: ev('so-gui-01')[0].notes.join('+'),
      riff: ev('so-gui-04').slice(0, 4).map((e) => e.notes[0]),
      sons: [ev('so-gui-01')[0].son, ev('so-pia-01')[0].son, ev('so-gui-07')[0].son, ev('so-pia-05')[0].son],
    }
  })
  verifier(soul.basse.join(' ') === 'C2 G2 G#1 A1 E2 C#2 D2 A2 F#1 G1 D2 B1', `basse soul : fondamentale, quinte et note d'approche chromatique (${soul.basse.join(' ')})`)
  verifier(soul.section === 'G3+B3+C4+E4', `section de cuivres : Cmaj7 à quatre voix (${soul.section})`)
  verifier(soul.riff.join(' ') === 'G4 B4 C5 E5', `riff de trompette à l'octave (${soul.riff.join(' ')})`)
  verifier(soul.sons.join(' ') === 'cuivres orgue clair piano', `sons de la soul : trompette et orgue par défaut, guitare et piano sur quelques boucles (${soul.sons.join(' ')})`)

  console.log('House : charleston ouvert, basse et synthé')
  const house = await page.evaluate(() => {
    const { motifs, catalogue } = window.__studio
    const ev = (id) => motifs.evenements(catalogue.boucle(id))
    return {
      ouverts: ev('ho-bat-01').filter((e) => e.ouvert && e.pas < 16).map((e) => e.pas),
      grosseCaisse: ev('ho-bat-01').filter((e) => e.notes[0] === 'kick' && e.pas < 16).map((e) => e.pas),
      basse: ev('ho-bas-01').filter((e) => e.pas < 32).map((e) => `${e.pas}:${e.notes[0]}`),
      filtre: ev('ho-pia-03').map((e) => e.filtre),
      sansBalayage: ev('ho-pia-01').every((e) => e.filtre === undefined),
      sons: [ev('ho-bat-01')[0].son, ev('ho-bas-01')[0].son, ev('ho-gui-01')[0].son, ev('ho-pia-01')[0].son, ev('ho-pia-05')[0].son],
    }
  })
  verifier(house.grosseCaisse.join(',') === '0,4,8,12' && house.ouverts.join(',') === '2,6,10,14', `house : grosse caisse sur les quatre temps (${house.grosseCaisse}), charleston ouvert sur les contretemps (${house.ouverts})`)
  verifier(house.basse.join(' ') === '2:A1 6:A1 10:A1 14:A1 18:D2 22:D2 26:D2 30:D2', `basse synthé en contretemps (${house.basse.join(' ')})`)
  verifier(house.filtre.join(' ') === '0 0.254 0.508 0.762' && house.sansBalayage, `balayage : le filtre du synthé s'ouvre de mesure en mesure (${house.filtre.join(' → ')})`)
  verifier(house.sons.join(' ') === 'house synthe muet synthe piano', `sons de la house : TR-909, basse synthé, guitare étouffée, synthé (et piano house sur quelques boucles) (${house.sons.join(' ')})`)
  // Le balayage s'entend : le son devient plus brillant (plus de passages par zéro) de la première à la dernière mesure.
  const brillance = await page.evaluate(async () => {
    const r = await window.__studio.rendreBoucle('ho-pia-03', true, true)
    const mesure = ((r.secondes - 0.5) / 4) * r.frequence
    const passages = (m) => {
      let n = 0
      for (let i = Math.floor(m * mesure) + 1; i < (m + 1) * mesure; i++) if (r.signal[i - 1] < 0 !== r.signal[i] < 0) n++
      return n
    }
    return [0, 1, 2, 3].map(passages)
  })
  verifier(brillance[3] > brillance[0] * 2 && brillance.every((n, i) => !i || n > brillance[i - 1]), `le synthé s'éclaircit mesure après mesure (${brillance.join(' → ')} passages par zéro)`)

  console.log('Blues : shuffle, boogie, notes tirées, harmonica')
  const blues = await page.evaluate(() => {
    const { motifs, catalogue, styles } = window.__studio
    const ev = (id) => motifs.evenements(catalogue.boucle(id))
    const a = styles.AMBIANCES.find((x) => x.id === 'blues-chicago')
    const bend = ev('bl-gui-02')[0]
    const harmo = ev('bl-cha-03')[0]
    return {
      swing: `${a.swing} ${styles.subdivisionSwing(a)}`,
      boogie: ev('bl-bas-01').filter((e) => e.pas < 16).map((e) => e.notes[0]),
      bend: `${bend.notes[0]} tirée de ${bend.tire}`,
      harmonica: `${harmo.son} ${harmo.notes[0]} tirée de ${harmo.tire}`,
      voix: ev('bl-cha-01')[0].son,
    }
  })
  verifier(blues.swing === '0.5 8n', `blues : shuffle, le swing porte sur les croches (${blues.swing})`)
  verifier(blues.boogie.join(' ') === 'A1 C#2 E2 F#2 G2 F#2 E2 C#2', `basse boogie : fondamentale, tierce, quinte, sixte, septième (${blues.boogie.join(' ')})`)
  verifier(blues.bend === 'C#4 tirée de 1' && blues.harmonica === 'harmonica C5 tirée de 1' && blues.voix === 'ou', `note bleue tirée à la guitare (${blues.bend}), harmonica (${blues.harmonica}), voix chantée sur les autres boucles`)
  console.log('Blues-rock : rythme droit, guitare saturée, accords de puissance')
  const rock = await page.evaluate(async () => {
    const { motifs, catalogue, styles, rendreBoucle } = window.__studio
    const a = styles.ambiance('blues-rock')
    const ev = (id) => motifs.evenements(catalogue.boucle(id))
    // La même boucle jouée en guitare claire, crunch (Chicago) et saturée : la distorsion écrase les crêtes
    // (facteur de crête = crête / moyenne) et ajoute des harmoniques (brillance = énergie des variations rapides).
    const timbre = async (son) => {
      const b = catalogue.boucle('br-gui-03')
      const avant = b.motif.son
      b.motif.son = son
      const r = await rendreBoucle('br-gui-03', true, true)
      b.motif.son = avant
      const s = r.signal
      let e = 0
      let d = 0
      for (let i = 1; i < s.length; i++) {
        e += s[i] * s[i]
        d += (s[i] - s[i - 1]) ** 2
      }
      return { crete: +(r.crete / Math.sqrt(e / s.length)).toFixed(2), brillance: +((d / e) * 1000).toFixed(1) }
    }
    return {
      style: styles.styleDe(a).ambiances.join(' '),
      tempo: `${a.tempo} BPM, swing ${a.swing}`,
      son: ev('br-gui-01')[0].son,
      accord: ev('br-gui-01')[0].notes.join(' '),
      basse: ev('br-bas-02').filter((e) => e.pas < 16).map((e) => e.notes[0]).join(' '),
      sature: await timbre('sature'),
      crunch: await timbre('crunch'),
      clair: await timbre('clair'),
    }
  })
  verifier(rock.style === 'blues-chicago blues-rock blues-roots blues-nu blues-moderne', `le Blues a cinq sous-catégories (${rock.style})`)
  verifier(rock.tempo === '116 BPM, swing 0', `blues-rock : rythme droit, plus rapide (${rock.tempo})`)
  verifier(rock.son === 'sature' && rock.accord === 'A3 E4 A4', `guitare saturée par défaut, accords de puissance sans tierce (${rock.son} : ${rock.accord})`)
  verifier(rock.basse === 'A1 A1 A2 A1 G2 A1 E2 B1', `riff de basse : fondamentale, octave, septième, quinte, approche (${rock.basse})`)
  verifier(rock.sature.crete < rock.clair.crete * 0.6, `la distorsion écrase les crêtes (crête/moyenne ${rock.sature.crete}, guitare claire ${rock.clair.crete})`)
  verifier(rock.sature.brillance > rock.crunch.brillance * 1.5, `plus d'harmoniques que le crunch du Chicago (brillance ${rock.sature.brillance} contre ${rock.crunch.brillance})`)
  console.log('Blues roots : acoustique, bottleneck, contrebasse')
  const roots = await page.evaluate(async () => {
    const { motifs, catalogue, styles, rendreBoucle } = window.__studio
    const a = styles.ambiance('blues-roots')
    const ev = (id) => motifs.evenements(catalogue.boucle(id))
    const slide = ev('ro-gui-04')[0]
    // Hauteur (Hz) d'une fenêtre du signal, par autocorrélation, entre 300 et 520 Hz.
    const hauteur = (s, f, debut) => {
      const n = 2048
      const i0 = Math.round(debut * f)
      let meilleur = 0
      let retard = 0
      for (let l = Math.floor(f / 520); l <= Math.ceil(f / 300); l++) {
        let c = 0
        for (let i = i0; i < i0 + n; i++) c += s[i] * s[i + l]
        if (c > meilleur) [meilleur, retard] = [c, l]
      }
      return Math.round(f / retard)
    }
    const r = await rendreBoucle('ro-gui-04', true, true)
    // Brillance (énergie des variations rapides) de la même boucle en guitare claire et acoustique.
    const brillance = async (son) => {
      const b = catalogue.boucle('ro-gui-03')
      const avant = b.motif.son
      b.motif.son = son
      const x = (await rendreBoucle('ro-gui-03', true, true)).signal
      b.motif.son = avant
      let e = 0
      let d = 0
      for (let i = 1; i < x.length; i++) {
        e += x[i] * x[i]
        d += (x[i] - x[i - 1]) ** 2
      }
      return +((d / e) * 1000).toFixed(1)
    }
    return {
      tempo: `${a.tempo} BPM, swing ${a.swing} ${styles.subdivisionSwing(a)}`,
      sons: `${motifs.sonDe(catalogue.boucle('ro-gui-01'))} ${motifs.sonDe(catalogue.boucle('ro-bas-01'))} ${motifs.sonDe(catalogue.boucle('ro-bat-01'))}`,
      slide: `${slide.notes[0]} depuis ${slide.tire} demi-tons${slide.glissando ? ', glissé' : ''}`,
      debut: hauteur(r.signal, r.frequence, 0.03),
      arrivee: hauteur(r.signal, r.frequence, 0.45),
      acoustique: await brillance('acoustique'),
      clair: await brillance('clair'),
    }
  })
  verifier(roots.tempo === '78 BPM, swing 0.5 8n', `roots : lent, en shuffle (${roots.tempo})`)
  verifier(roots.sons === 'acoustique ronde feutre', `guitare acoustique, contrebasse, batterie feutrée (${roots.sons})`)
  verifier(roots.slide === 'A4 depuis 3 demi-tons, glissé', `bottleneck : la note arrive en glissant (${roots.slide})`)
  verifier(roots.debut < 410 && Math.abs(roots.arrivee - 440) < 12, `le glissé s'entend : ${roots.debut} Hz au départ, ${roots.arrivee} Hz à l'arrivée (la4 = 440 Hz)`)
  verifier(roots.acoustique > roots.clair * 1.2, `cordes métal : plus de mordant que la guitare claire (brillance ${roots.acoustique} contre ${roots.clair})`)
  console.log('Nu-blues : beat hip-hop, 808, guitare en trémolo')
  const nu = await page.evaluate(async () => {
    const { motifs, catalogue, styles, materiel, rendreBoucle } = window.__studio
    const a = styles.ambiance('blues-nu')
    // Ondulation du volume à 5,5 Hz sur un accord tenu : enveloppe par fenêtres de 10 ms, puis sa composante à 5,5 Hz
    // rapportée à son niveau moyen (0 = volume stable).
    const ondulation = async (son) => {
      const b = catalogue.boucle('nb-gui-01')
      const avant = b.motif.son
      b.motif.son = son
      const r = await rendreBoucle('nb-gui-01', true, true)
      b.motif.son = avant
      const f = r.frequence
      const pas = Math.round(f / 100)
      const env = []
      for (let i = Math.round(0.3 * f); i + pas < 1.8 * f; i += pas) {
        let e = 0
        for (let k = i; k < i + pas; k++) e += r.signal[k] ** 2
        env.push(Math.sqrt(e / pas))
      }
      const moyenne = env.reduce((x, y) => x + y, 0) / env.length
      let re = 0
      let im = 0
      env.forEach((v, k) => {
        re += (v - moyenne) * Math.cos((2 * Math.PI * 5.5 * k) / 100)
        im += (v - moyenne) * Math.sin((2 * Math.PI * 5.5 * k) / 100)
      })
      return +((2 * Math.hypot(re, im)) / env.length / moyenne).toFixed(2)
    }
    return {
      tempo: `${a.tempo} BPM, swing ${a.swing} ${styles.subdivisionSwing(a)}`,
      sons: ['nb-gui-02', 'nb-bas-01', 'nb-bat-01', 'nb-pia-01'].map((id) => motifs.sonDe(catalogue.boucle(id))).join(' '),
      materiels: [['batterie', 'nb-bat-01'], ['basse', 'nb-bas-01']].map(([i, b]) => materiel.materielDe(i, b)).join(' '),
      tremolo: await ondulation('tremolo'),
      clair: await ondulation('clair'),
    }
  })
  verifier(nu.tempo === '92 BPM, swing 0.3 16n', `nu-blues : groove hip-hop, swing sur les doubles-croches (${nu.tempo})`)
  verifier(nu.sons === 'tremolo 808 poussiere rhodes', `guitare en trémolo, basse 808, batterie boom bap, piano électrique (${nu.sons})`)
  verifier(nu.materiels === 'pads boite-808', `Tito au pad de samples, Bruno à la boîte à rythmes 808 (${nu.materiels})`)
  verifier(nu.tremolo > 0.25 && nu.tremolo > nu.clair * 3, `le trémolo fait onduler le volume (${nu.tremolo}, guitare claire ${nu.clair})`)
  console.log('Modern blues : guitare claire moderne, grille soul')
  const moderne = await page.evaluate(async () => {
    const { motifs, catalogue, styles, rendreBoucle } = window.__studio
    const a = styles.ambiance('blues-moderne')
    // La même boucle (accords tenus) en guitare claire et en guitare « brillante » : facteur de crête
    // (compression) et brillance (énergie des variations rapides).
    const timbre = async (son) => {
      const b = catalogue.boucle('mb-gui-09')
      const avant = b.motif.son
      b.motif.son = son
      const r = await rendreBoucle('mb-gui-09', true, true)
      b.motif.son = avant
      const x = r.signal
      let e = 0
      let d = 0
      for (let i = 1; i < x.length; i++) {
        e += x[i] * x[i]
        d += (x[i] - x[i - 1]) ** 2
      }
      return { crete: +(r.crete / Math.sqrt(e / x.length)).toFixed(2), brillance: +((d / e) * 1000).toFixed(1) }
    }
    // Note bleue de chaque mesure : tierce majeure tirée d'un demi-ton, sauf sur l'accord mineur (F#m7).
    const bleues = motifs.evenements(catalogue.boucle('mb-gui-08')).filter((e) => e.pas % 16 === 0)
    return {
      tempo: `${a.tempo} BPM, swing ${a.swing} ${styles.subdivisionSwing(a)}`,
      sons: ['mb-gui-01', 'mb-bas-01', 'mb-bat-01', 'mb-pia-01'].map((id) => motifs.sonDe(catalogue.boucle(id))).join(' '),
      bleues: bleues.map((e) => `${e.notes[0]}~${e.tire}`).join(' '),
      brillant: await timbre('brillant'),
      clair: await timbre('clair'),
    }
  })
  verifier(moderne.tempo === '96 BPM, swing 0.15 16n', `modern blues : groove moderne, à peine balancé (${moderne.tempo})`)
  verifier(moderne.sons === 'brillant mediator naturel rhodes', `guitare brillante, basse au médiator, kit acoustique, piano électrique (${moderne.sons})`)
  verifier(moderne.bleues === 'C#4~1 F#4~1 A3~2 G#3~1', `notes bleues : tierce majeure tirée d'un demi-ton, tierce mineure tirée d'un ton sur l'accord mineur (${moderne.bleues})`)
  verifier(moderne.brillant.crete < moderne.clair.crete * 0.85 && moderne.brillant.brillance > moderne.clair.brillance * 1.2,
    `guitare brillante : compressée et plus claire que la guitare claire (crête/moyenne ${moderne.brillant.crete} contre ${moderne.clair.crete}, brillance ${moderne.brillant.brillance} contre ${moderne.clair.brillance})`)
  // Shuffle entendu : le charleston du contretemps tombe aux deux tiers du temps (triolet), pas à la moitié.
  const shuffle = await page.evaluate(async () => {
    const r = await window.__studio.rendreBoucle('bl-bat-09', true, true)
    const temps = (60 / 88) * r.frequence
    // Énergie des aigus (différence d'un échantillon au suivant), lissée, sur le 2e temps (charleston seul).
    let meilleur = 0, position = 0
    for (let i = Math.round(temps * 1.3); i < Math.round(temps * 1.95); i++) {
      let e = 0
      for (let k = 0; k < 64; k++) e += Math.abs(r.signal[i + k + 1] - r.signal[i + k])
      if (e > meilleur) { meilleur = e; position = i }
    }
    return position / temps - 1
  })
  verifier(Math.abs(shuffle - 2 / 3) < 0.04, `shuffle : le contretemps tombe aux 2/3 du temps (${shuffle.toFixed(2)})`)
  // Note tirée entendue : la guitare part sous le do dièse et l'atteint (départ mesuré après l'attaque du médiator, qui brouille la hauteur).
  const tiree = await page.evaluate(async () => {
    const r = await window.__studio.rendreBoucle('bl-gui-02', true, true)
    const hauteur = (t) => {
      const debut = Math.round(t * r.frequence)
      const x = r.signal.slice(debut, debut + Math.round(0.02 * r.frequence))
      let meilleur = 0, retard = 0
      for (let l = Math.round(r.frequence / 400); l <= Math.round(r.frequence / 200); l++) {
        let s = 0
        for (let i = 0; i + l < x.length; i++) s += x[i] * x[i + l]
        s /= x.length - l
        if (s > meilleur) { meilleur = s; retard = l }
      }
      return r.frequence / retard
    }
    return { debut: hauteur(0.03), fin: hauteur(0.3) }
  })
  verifier(tiree.fin > tiree.debut * 1.02 && Math.abs(1200 * Math.log2(tiree.fin / 277.18)) < 60, `bend : la guitare monte de ${tiree.debut.toFixed(0)} à ${tiree.fin.toFixed(0)} Hz (do dièse = 277 Hz)`)

  console.log('Sons enregistrés')
  const banque = await page.evaluate(async () => {
    const b = await window.__studio.echantillons.chargerBanque()
    if (!b) return null
    // Compléments (chargés dans un second temps) : voix « ou », orgue, synthé de la house.
    await window.__studio.echantillons.chargerComplements()
    const notes = (t) => Object.keys(t).length
    const kit = (k) => k.kick.length + k.snare.length + k.hihat.length
    return {
      naturel: kit(b.batterie.naturel), boomBap: kit(b.batterie.poussiere), lofi: kit(b.batterie.feutre), trap: kit(b.batterie.trap), scratch: b.scratch.length,
      basse808: notes(b.basse808), adlibs: notes(b.adlibs), trompette: notes(b.trompette), trompetteTenue: notes(b.trompetteTenue), house: kit(b.batterie.house) + b.batterie.house.ouvert.length, basseSynthe: notes(b.basseSynthe),
      basse: notes(b.basse), contrebasse: notes(b.contrebasse), guitare: notes(b.guitare), guitareFunk: notes(b.guitareFunk), etouffee: notes(b.guitareEtouffee), piano: notes(b.piano),
      chantOu: notes(b.chantOu ?? {}), orgue: notes(b.orgue ?? {}), synthe: notes(b.synthe ?? {}),
    }
  })
  verifier(!!banque && Object.values(banque).every((n) => n > 0), `la banque de sons se charge ${JSON.stringify(banque)}`)
  // Le synthé de secours et les vrais sons doivent sonner au même volume (pas de saut de niveau
  // quand les sons enregistrés prennent le relais).
  const ecarts = []
  for (const id of ['bat-01', 'bas-02', 'gui-01', 'gui-03', 'pia-01', 'pia-03', 'bb-bat-03', 'lf-bat-01', 'bb-bas-02', 'lf-bas-01', 'fk-gui-01', 'fk-gui-04', 'rt-bat-01', 'rt-bat-10', 'rt-bas-01', 'rt-bas-03', 'rt-cha-01', 'so-gui-01', 'so-gui-03', 'so-gui-04', 'so-pia-01', 'ho-bat-01', 'ho-bat-08', 'ho-bas-01', 'ho-bas-04', 'ho-gui-01', 'ho-pia-05', 'bl-bat-01', 'bl-bas-01', 'bl-gui-02', 'bl-gui-03', 'bl-pia-01', 'bl-cha-01', 'mb-cha-01']) {
    const e = await page.evaluate((id) => window.__studio.rendreBoucle(id, true), id)
    const s = await page.evaluate((id) => window.__studio.rendreBoucle(id, false), id)
    const db = 20 * Math.log10(e.rms / s.rms)
    if (Math.abs(db) > 3) ecarts.push(`${id} (${db.toFixed(1)} dB)`)
  }
  verifier(ecarts.length === 0, `vrais sons et synthés de secours au même niveau (±3 dB)${ecarts.length ? ' — ' + ecarts.join(', ') : ''}`)

  // Scratchs des platines : deux par boucle boom bap (mesures 2 et 4), audibles mais sous la batterie.
  const scratch = await page.evaluate(async () => {
    const { motifs, catalogue, rendreBoucle } = window.__studio
    const ev = motifs.evenements(catalogue.boucle('bb-bat-01')).filter((e) => e.notes[0] === 'scratch')
    const avec = await rendreBoucle('bb-bat-01', true)
    const sans = await rendreBoucle('bb-bat-03', true)
    return { mesures: ev.map((e) => Math.floor(e.pas / 16) + 1), avec: avec.rms, sans: sans.rms, crete: avec.crete }
  })
  verifier(scratch.mesures.join(',') === '2,4', `boom bap : un scratch aux mesures ${scratch.mesures.join(' et ')}`)
  verifier(scratch.crete < 1.2, `le scratch ne sature pas (crête ${scratch.crete.toFixed(2)})`)

  // Basse 808 : une seule prise transposée ; le glissé change vraiment la hauteur de la note qui sonne.
  const glisse = await page.evaluate(async () => {
    const r = await window.__studio.rendreBoucle('rt-bas-03', true, true)
    const pas = 60 / 140 / 4
    // Hauteur par autocorrélation sur une fenêtre de 80 ms (fondamentale entre 40 et 160 Hz). Une note à
    // 110 Hz se répète aussi toutes les deux périodes (comme à 55 Hz) : on prend la plus courte période
    // dont la corrélation atteint 90 % du maximum (son sommet), pour ne pas se tromper d'octave.
    const hauteur = (k) => {
      const debut = Math.round((k * pas + 0.02) * r.frequence)
      const n = Math.round(0.08 * r.frequence)
      const x = r.signal.slice(debut, debut + n)
      const retards = [], valeurs = []
      for (let l = Math.round(r.frequence / 160); l <= Math.round(r.frequence / 40); l++) {
        let s = 0
        for (let i = 0; i + l < x.length; i++) s += x[i] * x[i + l]
        retards.push(l)
        valeurs.push(s / (x.length - l))
      }
      const max = Math.max(...valeurs)
      let i = valeurs.findIndex((v) => v >= 0.9 * max)
      while (i + 1 < valeurs.length && valeurs[i + 1] > valeurs[i]) i++
      return r.frequence / retards[i]
    }
    return { la1: hauteur(4), la2: hauteur(10), retour: hauteur(14), crete: r.crete }
  })
  const juste = (f, cible) => Math.abs(1200 * Math.log2(f / cible)) < 60
  verifier(juste(glisse.la1, 55) && juste(glisse.la2, 110) && juste(glisse.retour, 55), `808 : la1 → glissé au la2 → retour (${glisse.la1.toFixed(0)}, ${glisse.la2.toFixed(0)}, ${glisse.retour.toFixed(0)} Hz)`)

  console.log('Humanisation du jeu')
  const humain = await page.evaluate(() => {
    const { humain, catalogue, motifs } = window.__studio
    const stats = (t) => {
      const m = t.reduce((a, b) => a + b, 0) / t.length
      return { moy: m, ecart: Math.sqrt(t.reduce((a, b) => a + (b - m) ** 2, 0) / t.length) }
    }
    // Placement et force d'une voix de batterie sur 60 tours de boucle.
    const voix = (id, nom) => {
      const b = catalogue.boucle(id)
      const evs = motifs.evenements(b)
      const dt = [], v = []
      for (let tour = 0; tour < 60; tour++) {
        evs.forEach((ev, rang) => {
          if (ev.notes[0] !== nom) return
          const h = humain.humaniser(b, ev, rang, tour)
          dt.push(h.decalage * 1000)
          v.push(h.ev.velocite / ev.velocite)
        })
      }
      return { dt: stats(dt), v: stats(v) }
    }
    // Force moyenne du charleston selon sa place dans le temps (sur le temps / entre deux).
    const accents = (id) => {
      const b = catalogue.boucle(id)
      const sur = [], entre = []
      motifs.evenements(b).forEach((ev, rang) => {
        if (ev.notes[0] !== 'hihat' || ev.repete || ev.ouvert) return
        for (let tour = 0; tour < 30; tour++) (ev.pas % 4 === 0 ? sur : entre).push(humain.humaniser(b, ev, rang, tour).ev.velocite / ev.velocite)
      })
      return { sur: stats(sur).moy, entre: stats(entre).moy }
    }
    // Notes fantômes : part des notes possibles qui sonnent, sur 60 tours.
    const fantomes = (id) => {
      const b = catalogue.boucle(id)
      const f = humain.fantomesPossibles(b, motifs.evenements(b))
      let joues = 0
      for (let tour = 0; tour < 60; tour++) f.forEach((ev, k) => { if (humain.humaniser(b, ev, 1000 + k, tour)) joues++ })
      return { possibles: f.length, part: f.length ? joues / (60 * f.length) : 0 }
    }
    // Accord de guitare : vers le bas sur le temps (grave d'abord), vers le haut ailleurs.
    const b = catalogue.boucle('gui-01')
    const accords = motifs.evenements(b).map((ev, rang) => ({ ev, rang })).filter(({ ev }) => ev.notes.length > 1)
    const bas = accords.find(({ ev }) => ev.pas % 4 === 0)
    const haut = accords.find(({ ev }) => ev.pas % 4 !== 0)
    const sens = (x) => { const d = humain.humaniser(b, x.ev, x.rang, 0).ev.decalages; return d[0] < d[d.length - 1] ? 'bas' : 'haut' }
    const memes = JSON.stringify(humain.humaniser(b, bas.ev, bas.rang, 3)) === JSON.stringify(humain.humaniser(b, bas.ev, bas.rang, 3))
    const differents = humain.humaniser(b, bas.ev, bas.rang, 3).ev.velocite !== humain.humaniser(b, bas.ev, bas.rang, 4).ev.velocite
    return {
      caisseBoomBap: voix('bb-bat-01', 'snare'), kickBoomBap: voix('bb-bat-01', 'kick'), caisseHouse: voix('ho-bat-01', 'snare'),
      accents: accents('bat-01'), fantomesFunk: fantomes('fk-bat-02'), fantomesHouse: fantomes('ho-bat-01'),
      sensBas: bas ? sens(bas) : null, sensHaut: haut ? sens(haut) : null, memes, differents, base: humain.DECALAGE_BASE * 1000,
    }
  })
  const h = humain
  verifier(Math.abs(h.caisseBoomBap.dt.moy - h.kickBoomBap.dt.moy - 16) < 2.5, `boom bap : caisse claire jouée derrière le temps (${(h.caisseBoomBap.dt.moy - h.kickBoomBap.dt.moy).toFixed(1)} ms après la grosse caisse)`)
  verifier(h.caisseBoomBap.dt.ecart > 3 && h.caisseHouse.dt.ecart < 2, `placement humain en boom bap (écart ${h.caisseBoomBap.dt.ecart.toFixed(1)} ms), quasi mécanique en house (${h.caisseHouse.dt.ecart.toFixed(1)} ms)`)
  verifier(h.caisseBoomBap.v.ecart > 0.05 && Math.abs(h.caisseBoomBap.v.moy - 1) < 0.05, `les forces varient autour de la partition (écart ${(100 * h.caisseBoomBap.v.ecart).toFixed(0)} %, moyenne ${h.caisseBoomBap.v.moy.toFixed(2)})`)
  verifier(h.accents.sur > h.accents.entre + 0.1, `charleston accentué sur les temps (${h.accents.sur.toFixed(2)} contre ${h.accents.entre.toFixed(2)} entre deux)`)
  verifier(h.fantomesFunk.possibles > 0 && Math.abs(h.fantomesFunk.part - 0.45) < 0.08 && h.fantomesHouse.possibles === 0, `notes fantômes en funk (${Math.round(100 * h.fantomesFunk.part)} % des ${h.fantomesFunk.possibles} possibles à chaque tour), aucune en house`)
  verifier(h.sensBas === 'bas' && h.sensHaut === 'haut', `guitare grattée vers le bas sur les temps, vers le haut entre deux (${h.sensBas}, ${h.sensHaut})`)
  verifier(h.memes && h.differents, 'hasard reproductible : même tour, même jeu ; tour suivant, jeu différent')
  // À l'oreille : deux tours d'une boucle funk ne sont plus identiques, mais gardent le même volume.
  const deuxTours = await page.evaluate(async () => {
    const r = await window.__studio.rendreBoucle('fk-bat-02', true, true, 2)
    const n = Math.round((r.signal.length - 0.5 * r.frequence) / 2)
    const [a, b] = [r.signal.slice(0, n), r.signal.slice(n, 2 * n)]
    let ea = 0, eb = 0, d = 0
    for (let i = 0; i < n; i++) { ea += a[i] ** 2; eb += b[i] ** 2; d += (a[i] - b[i]) ** 2 }
    return { difference: Math.sqrt(d / ea), ecartDb: 10 * Math.log10(eb / ea) }
  })
  verifier(deuxTours.difference > 0.2 && Math.abs(deuxTours.ecartDb) < 1.5, `deux tours de batterie funk diffèrent (écart ${Math.round(100 * deuxTours.difference)} % du signal) au même volume (${deuxTours.ecartDb.toFixed(1)} dB)`)

  console.log('Fluidité')
  const fluide = await page.evaluate(async () => {
    const { catalogue, motifs } = window.__studio
    const ligne = (id) => motifs.evenements(catalogue.boucle(id)).filter((e) => e.notes.length === 1 && e.notes[0] !== 'adlib').sort((a, b) => a.pas - b.pas)
    // Jonctions entre deux notes enchaînées : niveau juste avant la note suivante / niveau au milieu de la note.
    const creux = async (id) => {
      const b = catalogue.boucle(id)
      const pas = 60 / catalogue.ambianceDe(b).tempo / 4
      const evs = ligne(id)
      const r = await window.__studio.rendreBoucle(id, true, true)
      const rms = (t0, t1) => { let s = 0; const i0 = Math.round(t0 * r.frequence), i1 = Math.round(t1 * r.frequence); for (let i = i0; i < i1; i++) s += r.signal[i] ** 2; return Math.sqrt(s / (i1 - i0)) }
      // (la dernière note, liée au début du tour suivant, n'est pas mesurée)
      const ratios = evs.filter((e) => e.lie && evs.some((x) => x.pas === e.pas + e.duree)).map((e) => {
        const n = evs.find((x) => x.pas === e.pas + e.duree)
        const fin = n.pas * pas + 0.016, milieu = (e.pas + e.duree / 2) * pas + 0.016
        return rms(fin - 0.025, fin + 0.005) / rms(milieu - 0.02, milieu + 0.02)
      }).sort((a, b) => a - b)
      return ratios[Math.floor(ratios.length / 2)]
    }
    const toutes = catalogue.BOUCLES
    const evsDe = (instr) => toutes.filter((b) => b.instrument === instr).flatMap((b) => motifs.evenements(b))
    const train = ligne('bl-cha-06')
    return {
      basse: ligne('bas-04').filter((e) => e.lie).length, batterie: evsDe('batterie').filter((e) => e.lie || e.enchaine).length,
      repetees: train.filter((e, i) => e.lie && train[i + 1]?.notes[0] === e.notes[0]).length,
      sonnent: evsDe('piano').filter((e) => e.sonne > e.duree).length,
      etouffees: toutes.filter((b) => b.instrument === 'guitare').flatMap((b) => motifs.evenements(b).filter((e) => e.son === 'muet' && e.sonne)).length,
      creuxBasse: await creux('bas-04'), creuxVoix: await creux('cha-01'), creuxHarmonica: await creux('bl-cha-03'),
    }
  })
  verifier(fluide.basse > 0 && fluide.batterie === 0, `notes liées dans la ligne de basse (${fluide.basse}), jamais dans la batterie`)
  verifier(fluide.repetees === 0, 'une note répétée est rejouée, pas liée (train d\'harmonica)')
  verifier(fluide.sonnent > 0 && fluide.etouffees === 0, `arpèges laissés résonner au piano (${fluide.sonnent} notes), pas sur les sons étouffés`)
  verifier(fluide.creuxBasse > 0.85 && fluide.creuxVoix > 0.85 && fluide.creuxHarmonica > 0.85,
    `notes enchaînées sans trou : basse ${fluide.creuxBasse.toFixed(2)}, voix ${fluide.creuxVoix.toFixed(2)}, harmonica ${fluide.creuxHarmonica.toFixed(2)} (1 = aucun creux)`)

  console.log('Lecture synchronisée')
  // Une boucle par piste, choisie dans l'interface, puis lecture.
  for (const nom of ['Groove du dimanche', 'Fil rouge', 'Lumière d\'été', 'Nappe douce', 'Mélopée']) {
    await page.getByRole('button', { name: new RegExp('^' + nom) }).click()
  }
  await page.getByRole('button', { name: 'Lecture' }).click()
  // Mesuré à partir du démarrage effectif de la lecture (le chargement des sons peut le retarder).
  await page.waitForFunction(() => window.__studio.moteur.position().secondes > 0.2)
  const depart = await page.evaluate(() => window.__studio.moteur.position().secondes)
  const t0 = Date.now()
  await attendre(3000)
  const fin = await page.evaluate(() => window.__studio.moteur.position())
  const pos = { ...fin, secondes: fin.secondes - depart }
  const reel = (Date.now() - t0) / 1000
  verifier(Math.abs(pos.secondes - reel) < 0.25, `l'horloge suit le temps réel (${pos.secondes.toFixed(2)} s pour ${reel.toFixed(2)} s)`)
  verifier(fin.mesure === Math.floor(fin.secondes / 2.4), `position en mesures cohérente avec 100 BPM (mesure ${fin.mesure})`)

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

  console.log('Changement de style')
  const avant = await page.evaluate(() => window.__studio.useAudio.getState().pistes.basse.boucle)
  await page.evaluate(() => window.__studio.useAudio.getState().choisirAmbiance('funk-70'))
  await attendre(1500)
  const style = await page.evaluate(() => {
    const { useAudio, moteur, catalogue } = window.__studio
    const e = useAudio.getState()
    return {
      ambiance: e.ambiance,
      enLecture: e.enLecture,
      tempo: Math.round(moteur.ambiance.tempo),
      pistes: catalogue.INSTRUMENTS.map((i) => e.pistes[i].boucle),
    }
  })
  verifier(style.ambiance === 'funk-70' && style.tempo === 108, `le style funk règle le tempo à 108 BPM (${style.tempo})`)
  verifier(style.pistes.every((id) => id && id.startsWith('fk-')), `chaque musicien reste et prend une boucle funk (${style.pistes.join(', ')})`)
  verifier(style.pistes[1] === avant.replace('bas-', 'fk-bas-'), `la boucle de même rang est reprise (${avant} → ${style.pistes[1]})`)
  verifier(style.enLecture, 'la musique repart au nouveau tempo')
  const n5 = await niveauxMax(2000)
  verifier(Object.values(n5).every((v) => v > 0.02), `les 5 pistes sonnent dans le nouveau style ${JSON.stringify(Object.fromEntries(Object.entries(n5).map(([k, v]) => [k, +v.toFixed(2)])))}`)
  await page.evaluate(() => window.__studio.useAudio.getState().choisirAmbiance('rap-trap'))
  await attendre(1500)
  const rapLecture = await page.evaluate(() => {
    const { useAudio, moteur, catalogue } = window.__studio
    const e = useAudio.getState()
    return { tempo: Math.round(moteur.ambiance.tempo), pistes: catalogue.INSTRUMENTS.map((i) => e.pistes[i].boucle) }
  })
  verifier(rapLecture.tempo === 140 && rapLecture.pistes.every((id) => id && id.startsWith('rt-')), `rap : 140 BPM, chaque musicien prend une boucle trap (${rapLecture.pistes.join(', ')})`)
  const n6 = await niveauxMax(2500)
  verifier(Object.values(n6).every((v) => v > 0.02), `les 5 pistes sonnent en rap ${JSON.stringify(Object.fromEntries(Object.entries(n6).map(([k, v]) => [k, +v.toFixed(2)])))}`)
  await page.evaluate(() => window.__studio.useAudio.getState().choisirAmbiance('soul-60'))
  await attendre(1500)
  const soulLecture = await page.evaluate(() => {
    const { useAudio, moteur, catalogue } = window.__studio
    const e = useAudio.getState()
    return { tempo: Math.round(moteur.ambiance.tempo), pistes: catalogue.INSTRUMENTS.map((i) => e.pistes[i].boucle) }
  })
  verifier(soulLecture.tempo === 92 && soulLecture.pistes.every((id) => id && id.startsWith('so-')), `soul : 92 BPM, chaque musicien prend une boucle soul (${soulLecture.pistes.join(', ')})`)
  const n7 = await niveauxMax(2500)
  verifier(Object.values(n7).every((v) => v > 0.02), `les 5 pistes sonnent en soul ${JSON.stringify(Object.fromEntries(Object.entries(n7).map(([k, v]) => [k, +v.toFixed(2)])))}`)
  await page.evaluate(() => window.__studio.useAudio.getState().choisirAmbiance('house-club'))
  await attendre(1500)
  const houseLecture = await page.evaluate(() => {
    const { useAudio, moteur, catalogue } = window.__studio
    const e = useAudio.getState()
    return { tempo: Math.round(moteur.ambiance.tempo), pistes: catalogue.INSTRUMENTS.map((i) => e.pistes[i].boucle) }
  })
  verifier(houseLecture.tempo === 124 && houseLecture.pistes.every((id) => id && id.startsWith('ho-')), `house : 124 BPM, chaque musicien prend une boucle house (${houseLecture.pistes.join(', ')})`)
  const n8 = await niveauxMax(2500)
  verifier(Object.values(n8).every((v) => v > 0.02), `les 5 pistes sonnent en house ${JSON.stringify(Object.fromEntries(Object.entries(n8).map(([k, v]) => [k, +v.toFixed(2)])))}`)
  await page.evaluate(() => window.__studio.useAudio.getState().choisirAmbiance('blues-chicago'))
  await attendre(1500)
  const bluesLecture = await page.evaluate(() => {
    const { useAudio, moteur, catalogue } = window.__studio
    const e = useAudio.getState()
    return { tempo: Math.round(moteur.ambiance.tempo), pistes: catalogue.INSTRUMENTS.map((i) => e.pistes[i].boucle) }
  })
  verifier(bluesLecture.tempo === 88 && bluesLecture.pistes.every((id) => id && id.startsWith('bl-')), `blues : 88 BPM, chaque musicien prend une boucle blues (${bluesLecture.pistes.join(', ')})`)
  const n9 = await niveauxMax(2500)
  verifier(Object.values(n9).every((v) => v > 0.02), `les 5 pistes sonnent en blues ${JSON.stringify(Object.fromEntries(Object.entries(n9).map(([k, v]) => [k, +v.toFixed(2)])))}`)
  await page.evaluate(() => window.__studio.useAudio.getState().choisirAmbiance('blues-rock'))
  await attendre(1500)
  const rockLecture = await page.evaluate(() => {
    const { useAudio, moteur, catalogue } = window.__studio
    const e = useAudio.getState()
    return { tempo: Math.round(moteur.ambiance.tempo), pistes: catalogue.INSTRUMENTS.map((i) => e.pistes[i].boucle) }
  })
  verifier(rockLecture.tempo === 116 && rockLecture.pistes.every((id) => id && id.startsWith('br-')), `blues-rock : 116 BPM, chaque musicien prend une boucle blues-rock (${rockLecture.pistes.join(', ')})`)
  const n10 = await niveauxMax(2500)
  verifier(Object.values(n10).every((v) => v > 0.02), `les 5 pistes sonnent en blues-rock ${JSON.stringify(Object.fromEntries(Object.entries(n10).map(([k, v]) => [k, +v.toFixed(2)])))}`)
  await page.evaluate(() => window.__studio.useAudio.getState().choisirAmbiance('blues-roots'))
  await attendre(1500)
  const rootsLecture = await page.evaluate(() => {
    const { useAudio, moteur, catalogue } = window.__studio
    const e = useAudio.getState()
    return { tempo: Math.round(moteur.ambiance.tempo), pistes: catalogue.INSTRUMENTS.map((i) => e.pistes[i].boucle) }
  })
  verifier(rootsLecture.tempo === 78 && rootsLecture.pistes.every((id) => id && id.startsWith('ro-')), `roots : 78 BPM, chaque musicien prend une boucle roots (${rootsLecture.pistes.join(', ')})`)
  const n11 = await niveauxMax(2500)
  verifier(Object.values(n11).every((v) => v > 0.02), `les 5 pistes sonnent en roots ${JSON.stringify(Object.fromEntries(Object.entries(n11).map(([k, v]) => [k, +v.toFixed(2)])))}`)
  await page.evaluate(() => window.__studio.useAudio.getState().choisirAmbiance('blues-nu'))
  await attendre(1500)
  const nuLecture = await page.evaluate(() => {
    const { useAudio, moteur, catalogue } = window.__studio
    const e = useAudio.getState()
    return { tempo: Math.round(moteur.ambiance.tempo), pistes: catalogue.INSTRUMENTS.map((i) => e.pistes[i].boucle) }
  })
  verifier(nuLecture.tempo === 92 && nuLecture.pistes.every((id) => id && id.startsWith('nb-')), `nu-blues : 92 BPM, chaque musicien prend une boucle nu-blues (${nuLecture.pistes.join(', ')})`)
  const n12 = await niveauxMax(2500)
  verifier(Object.values(n12).every((v) => v > 0.02), `les 5 pistes sonnent en nu-blues ${JSON.stringify(Object.fromEntries(Object.entries(n12).map(([k, v]) => [k, +v.toFixed(2)])))}`)
  await page.evaluate(() => window.__studio.useAudio.getState().choisirAmbiance('blues-moderne'))
  await attendre(1500)
  const moderneLecture = await page.evaluate(() => {
    const { useAudio, moteur, catalogue } = window.__studio
    const e = useAudio.getState()
    return { tempo: Math.round(moteur.ambiance.tempo), pistes: catalogue.INSTRUMENTS.map((i) => e.pistes[i].boucle) }
  })
  verifier(moderneLecture.tempo === 96 && moderneLecture.pistes.every((id) => id && id.startsWith('mb-')), `modern blues : 96 BPM, chaque musicien prend une boucle modern blues (${moderneLecture.pistes.join(', ')})`)
  const n13 = await niveauxMax(2500)
  verifier(Object.values(n13).every((v) => v > 0.02), `les 5 pistes sonnent en modern blues ${JSON.stringify(Object.fromEntries(Object.entries(n13).map(([k, v]) => [k, +v.toFixed(2)])))}`)
  await page.evaluate(() => window.__studio.useAudio.getState().choisirAmbiance('pop-neon'))

  await page.screenshot({ path: 'scripts/banc-audio.png', fullPage: true })
  verifier(erreurs.length === 0, `aucune erreur dans la page${erreurs.length ? ' : ' + erreurs.join(' | ') : ''}`)
} finally {
  await navigateur.close()
  serveur.kill()
}
console.log(echecs ? `\n${echecs} vérification(s) en échec` : '\nTout est vert.')
process.exit(echecs ? 1 : 0)
