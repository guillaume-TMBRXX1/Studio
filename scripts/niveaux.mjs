// Mesure des niveaux : rend chaque boucle avec les vrais sons, mesure son volume perçu (LUFS) et
// calcule le gain qui la ramène à la cible (src/data/niveaux.json). Écrit aussi le rapport d'audit
// (sons/AUDIT-NIVEAUX.md). À relancer après chaque ajout de sons ou de boucles :
//   npm run build && npm run niveaux && npm run build
// Pour ne mesurer que les boucles d'une nouvelle ambiance (les autres gardent leurs gains) :
//   npm run niveaux -- --ambiance=blues-rock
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
const cible = JSON.parse(readFileSync(FICHIER, 'utf8')).cible
const toutes = await pages[0].evaluate(() =>
  window.__studio.catalogue.BOUCLES.map((b) => ({ id: b.id, nom: b.nom, instrument: b.instrument, ambiance: b.ambiance })),
)
/** Ambiances à mesurer (--ambiance=…) ; aucune = toutes. Les autres boucles gardent leurs gains et leurs mesures. */
const seules = process.argv.filter((a) => a.startsWith('--ambiance=')).map((a) => a.slice('--ambiance='.length))
const boucles = seules.length ? toutes.filter((b) => seules.includes(b.ambiance)) : toutes
if (!boucles.length) throw new Error(`Aucune boucle pour ${seules.join(', ')}`)

/** Volume perçu de chaque boucle avec le tableau de gains donné (null = boucles brutes). */
async function mesurer(table, titre) {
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
          await p.evaluate((t) => window.__studio.niveaux.imposerNiveaux(t), table)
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
const brut = await mesurer(null, 'boucles brutes')
let table = Object.fromEntries(boucles.map((b) => [b.id, cible - brut[b.id]]))
let mesure = brut
for (let p = 1; p < PASSES; p++) {
  mesure = await mesurer(table, `passe ${p + 1}`)
  table = Object.fromEntries(boucles.map((b) => [b.id, table[b.id] + cible - mesure[b.id]]))
}
mesure = await mesurer(table, 'contrôle')
await nav.close()
serveur.kill()

const ancien = seules.length ? JSON.parse(readFileSync(FICHIER, 'utf8')).boucles : {}
const ancienDetail = seules.length ? JSON.parse(readFileSync(MESURES, 'utf8')) : {}
const nouveaux = Object.fromEntries(boucles.map((b) => [b.id, Math.round(table[b.id] * 10) / 10]))
// Ordre du catalogue ; une boucle non mesurée cette fois garde son gain.
const arrondi = Object.fromEntries(toutes.map((b) => [b.id, nouveaux[b.id] ?? ancien[b.id]]).filter(([, v]) => v !== undefined))
writeFileSync(FICHIER, JSON.stringify({ cible, boucles: arrondi }, null, 1) + '\n')
// Mesures détaillées (LUFS de chaque boucle, brute puis corrigée), gardées hors du site.
const nouveauDetail = Object.fromEntries(boucles.map((b) => [b.id, { brut: Math.round(brut[b.id] * 100) / 100, corrige: Math.round(mesure[b.id] * 100) / 100 }]))
const detail = Object.fromEntries(toutes.map((b) => [b.id, nouveauDetail[b.id] ?? ancienDetail[b.id]]).filter(([, v]) => v))
writeFileSync(MESURES, JSON.stringify(detail, null, 1) + '\n')
// Le rapport couvre tout le catalogue : mesures de cette fois, et les précédentes pour les autres boucles.
const audit = toutes.filter((b) => detail[b.id])
for (const b of audit) {
  brut[b.id] ??= detail[b.id].brut
  mesure[b.id] ??= detail[b.id].corrige
}

// Rapport : médiane et écart (min → max) par style et par instrument, avant et après.
const INSTRUMENTS = ['batterie', 'basse', 'guitare', 'piano', 'chant']
const NOMS = { batterie: 'Batterie', basse: 'Basse', guitare: 'Guitare', piano: 'Claviers', chant: 'Chant' }
const ambiances = [...new Set(audit.map((b) => b.ambiance))]
const mediane = (t) => [...t].sort((a, b) => a - b)[Math.floor(t.length / 2)]
const f = (v) => (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(1)
function tableau(valeurs, decalage) {
  const lignes = [`| Style | ${INSTRUMENTS.map((i) => NOMS[i]).join(' | ')} |`, `|---|${INSTRUMENTS.map(() => '---').join('|')}|`]
  for (const a of ambiances) {
    const cases = INSTRUMENTS.map((i) => {
      const v = audit.filter((b) => b.ambiance === a && b.instrument === i).map((b) => valeurs[b.id] + decalage(i))
      return `${mediane(v).toFixed(1)} (${(Math.max(...v) - Math.min(...v)).toFixed(1)})`
    })
    lignes.push(`| ${a} | ${cases.join(' | ')} |`)
  }
  return lignes.join('\n')
}
const ecarts = audit.map((b) => Math.abs(mesure[b.id] - cible))
const pire = audit[ecarts.indexOf(Math.max(...ecarts))]
const gains = audit.map((b) => arrondi[b.id])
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
`,
)
console.log(`Gains écrits dans src/data/niveaux.json ; plus grand écart à la cible : ${Math.max(...ecarts).toFixed(2)} dB (${pire.id}).`)
