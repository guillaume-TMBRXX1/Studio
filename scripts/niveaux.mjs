// Mesure des niveaux : rend chaque boucle avec les vrais sons, mesure son volume perçu (LUFS) et
// calcule le gain qui la ramène à la cible (src/data/niveaux.json). Écrit aussi le rapport d'audit
// (sons/AUDIT-NIVEAUX.md). Puis, pour chaque humeur, la correction qui garde chaque boucle à la cible.
// À relancer après chaque ajout de sons ou de boucles :
//   npm run build && npm run niveaux && npm run build
// `npm run niveaux -- --humeurs` ne remesure que les corrections des humeurs (gains d'origine gardés).
import { createRequire } from 'node:module'
import { spawn } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
const { chromium } = createRequire(import.meta.url)('playwright')

const PORT = 4186
const BASE = `http://localhost:${PORT}`
const FICHIER = new URL('../src/data/niveaux.json', import.meta.url)
const RAPPORT = new URL('../sons/AUDIT-NIVEAUX.md', import.meta.url)
const MESURES = new URL('../sons/niveaux-mesures.json', import.meta.url)
const PASSES = 3
/** Pages rendues en parallèle (chacune garde ses rendus en mémoire : pas plus de 2). */
const PAGES = 2
/** Rendus par page avant de la recharger. */
const RECHARGE = 40
const attendre = (ms) => new Promise((r) => setTimeout(r, ms))

const serveur = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'ignore' })
for (let i = 0; i < 50; i++) {
  try {
    await fetch(BASE)
    break
  } catch {
    await attendre(200)
  }
}
const nav = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] })
const pages = []
for (let i = 0; i < PAGES; i++) {
  const page = await nav.newPage()
  await page.goto(BASE + '/#audio')
  await page.waitForFunction(() => window.__studio)
  pages.push(page)
}
const existant = JSON.parse(readFileSync(FICHIER, 'utf8'))
const cible = existant.cible
const SEULEMENT_HUMEURS = process.argv.includes('--humeurs')
const boucles = await pages[0].evaluate(() =>
  window.__studio.catalogue.BOUCLES.map((b) => ({ id: b.id, nom: b.nom, instrument: b.instrument, ambiance: b.ambiance })),
)
const HUMEURS = await pages[0].evaluate(() => window.__studio.styles.HUMEURS.map((h) => h.id))

/**
 * Volume perçu de chaque boucle avec le tableau de gains donné (null = boucles brutes), dans une humeur
 * (null = le style d'origine) avec ses corrections.
 */
async function mesurer(table, titre, humeur = null, corrections = {}) {
  const res = {}
  let fait = 0
  const file = [...boucles]
  await Promise.all(
    pages.map(async (p) => {
      let rendus = RECHARGE
      for (let b = file.shift(); b; b = file.shift()) {
        // Page rechargée régulièrement : la mémoire des rendus hors ligne précédents est libérée.
        if (rendus++ === RECHARGE) {
          await p.reload()
          await p.waitForFunction(() => window.__studio)
          await p.evaluate(([t, h, c]) => {
            window.__studio.niveaux.imposerNiveaux(t, c)
            window.__studio.styles.changerHumeur(h)
          }, [table, humeur, corrections])
          rendus = 1
        }
        res[b.id] = await p.evaluate((id) => window.__studio.rendreBoucle(id, true).then((r) => r.lufs), b.id)
        if (++fait % 100 === 0) console.log(`  ${titre} : ${fait} / ${boucles.length}`)
      }
    }),
  )
  return res
}

// 1re passe : boucles brutes. Puis on corrige l'écart restant (les saturations et compresseurs
// des instruments ne réagissent pas tout à fait proportionnellement au gain).
let brut, mesure, table
if (SEULEMENT_HUMEURS) {
  // Gains d'origine gardés : on reprend les mesures précédentes pour le rapport.
  table = existant.boucles
  const ancien = JSON.parse(readFileSync(MESURES, 'utf8'))
  brut = Object.fromEntries(boucles.map((b) => [b.id, ancien[b.id]?.brut ?? cible]))
  mesure = Object.fromEntries(boucles.map((b) => [b.id, ancien[b.id]?.corrige ?? cible]))
} else {
  brut = await mesurer(null, 'boucles brutes')
  table = Object.fromEntries(boucles.map((b) => [b.id, cible - brut[b.id]]))
  mesure = brut
  for (let p = 1; p < PASSES; p++) {
    mesure = await mesurer(table, `passe ${p + 1}`)
    table = Object.fromEntries(boucles.map((b) => [b.id, table[b.id] + cible - mesure[b.id]]))
  }
  mesure = await mesurer(table, 'contrôle')
}
const arrondi = Object.fromEntries(boucles.map((b) => [b.id, Math.round(table[b.id] * 10) / 10]))

// Humeurs : chaque boucle mesurée dans chaque humeur avec son gain d'origine ; la correction ramène
// l'écart à la cible, puis une passe de contrôle l'ajuste.
const corrections = {}
const ecartsHumeurs = {}
for (const h of HUMEURS) {
  let c = Object.fromEntries(boucles.map((b) => [b.id, 0]))
  const m1 = await mesurer(arrondi, `humeur ${h}`, h, { [h]: c })
  c = Object.fromEntries(boucles.map((b) => [b.id, cible - m1[b.id]]))
  const m2 = await mesurer(arrondi, `humeur ${h}, contrôle`, h, { [h]: c })
  c = Object.fromEntries(boucles.map((b) => [b.id, Math.round((c[b.id] + cible - m2[b.id]) * 10) / 10]))
  corrections[h] = c
  ecartsHumeurs[h] = { avant: boucles.map((b) => m1[b.id] - cible), apres: boucles.map((b) => m2[b.id] - cible) }
}
await nav.close()
serveur.kill()

writeFileSync(FICHIER, JSON.stringify({ cible, boucles: arrondi, humeurs: corrections }, null, 1) + '\n')
// Mesures détaillées (LUFS de chaque boucle, brute puis corrigée), gardées hors du site.
const detail = Object.fromEntries(boucles.map((b) => [b.id, { brut: Math.round(brut[b.id] * 100) / 100, corrige: Math.round(mesure[b.id] * 100) / 100 }]))
writeFileSync(MESURES, JSON.stringify(detail, null, 1) + '\n')

// Rapport : médiane et écart (min → max) par style et par instrument, avant et après.
const INSTRUMENTS = ['batterie', 'basse', 'guitare', 'piano', 'chant']
const NOMS = { batterie: 'Batterie', basse: 'Basse', guitare: 'Guitare', piano: 'Claviers', chant: 'Chant' }
const ambiances = [...new Set(boucles.map((b) => b.ambiance))]
const mediane = (t) => [...t].sort((a, b) => a - b)[Math.floor(t.length / 2)]
const f = (v) => (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(1)
function tableau(valeurs, decalage) {
  const lignes = [`| Style | ${INSTRUMENTS.map((i) => NOMS[i]).join(' | ')} |`, `|---|${INSTRUMENTS.map(() => '---').join('|')}|`]
  for (const a of ambiances) {
    const cases = INSTRUMENTS.map((i) => {
      const v = boucles.filter((b) => b.ambiance === a && b.instrument === i).map((b) => valeurs[b.id] + decalage(i))
      return `${mediane(v).toFixed(1)} (${(Math.max(...v) - Math.min(...v)).toFixed(1)})`
    })
    lignes.push(`| ${a} | ${cases.join(' | ')} |`)
  }
  return lignes.join('\n')
}
const ecarts = boucles.map((b) => Math.abs(mesure[b.id] - cible))
const pire = boucles[ecarts.indexOf(Math.max(...ecarts))]
const gains = boucles.map((b) => arrondi[b.id])
writeFileSync(
  RAPPORT,
  `# Audit des niveaux sonores

Volume perçu de chaque boucle (sonie intégrée en LUFS, norme EBU R128 : l'oreille compte moins les
graves extrêmes, et les silences ne comptent pas), rendue avec les vrais sons. Dans chaque case :
la **médiane** des 10 boucles, puis entre parenthèses l'**écart** entre la plus faible et la plus forte (dB).

Fichier produit par \`npm run niveaux\`, qui écrit aussi les gains dans \`src/data/niveaux.json\` (et le détail
boucle par boucle dans \`sons/niveaux-mesures.json\`).
À relancer après chaque ajout de sons ou de boucles.

## Boucles brutes (sans gain)

${tableau(brut, () => 0)}

## Après correction

Cible : **${cible} LUFS** pour chaque boucle, quel que soit l'instrument ou le style.

${tableau(mesure, () => 0)}

- Plus grand écart à la cible : ${Math.max(...ecarts).toFixed(2)} dB (${pire.id}, « ${pire.nom} »).
- Gains appliqués : de ${f(Math.min(...gains))} à ${f(Math.max(...gains))} dB.

## Humeurs

Une humeur change le jeu (batterie en demi-tempo ou en doubles-croches, basse tenue ou en croches, tempo) :
chaque boucle reçoit une correction par humeur. Écart à la cible avant correction, puis après une passe
(plus grand écart, toutes boucles confondues).

| Humeur | Avant correction | Après correction |
|---|---|---|
${HUMEURS.map((h) => {
  const max = (l) => Math.max(...l.map(Math.abs)).toFixed(1)
  return `| ${h} | ${max(ecartsHumeurs[h].avant)} dB | ${max(ecartsHumeurs[h].apres)} dB |`
}).join('\n')}
`,
)
console.log(`Gains écrits dans src/data/niveaux.json ; plus grand écart à la cible : ${Math.max(...ecarts).toFixed(2)} dB (${pire.id}).`)
