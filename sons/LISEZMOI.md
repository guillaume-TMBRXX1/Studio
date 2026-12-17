# Bibliothèque sonore : sons d'origine

Ce dossier garde les **sons retenus en qualité d'origine** (FLAC, sans perte), déjà coupés juste avant
l'attaque et mis au même volume. Ils ne sont pas envoyés aux visiteurs : le site utilise leur version
légère (MP3 mono) rangée dans `public/sons/`, et la liste de `src/data/echantillons.json`.

Les packs complets téléchargés restent dans les releases GitHub en brouillon **sons-bruts-1**,
**sons-bruts-2** et **sons-bruts-3** : rien n'est perdu, et la « réserve » de chaque instrument (voir le `LISEZMOI.md` de chaque
dossier) peut servir plus tard.

| Lot | Préparation | Ce qu'il apporte |
|---|---|---|
| sons-bruts-1 | `scripts/preparer-sons.py` | batterie acoustique, basse au médiator, guitare, piano droit |
| sons-bruts-2 | `scripts/preparer-sons-2.py` | kits boom bap, lo-fi et trap, scratchs, contrebasse, guitare funk, basse 808, ad-libs, trompette, kit house (TR-909), basse synthé |
| sons-bruts-3 | `scripts/preparer-sons-3.py` | voix chantée « ou », orgue (Jupiter-4), synthé de la house (JX-3P), notes aiguës de la guitare |

## Comment les sons sont joués

Le site ne lit pas de boucles enregistrées : il rejoue les **partitions** (`src/data/boucles.json`) avec ces
notes isolées. La grille d'accords, le tempo et les gestes des robots restent ainsi parfaitement calés.

- Batterie : deux prises par fût, jouées à tour de rôle (le son ne se répète pas mécaniquement).
- Basse, guitare, piano : une prise toutes les 2 à 4 notes ; les notes intermédiaires sont transposées.
- Au chargement de la page (environ 1,2 Mo), un synthé joue en attendant les vrais sons, au même volume. La voix,
  l'orgue et le synthé (environ 600 ko) arrivent juste après.
- Notes tenues (voix, orgue, synthé) : chaque prise est courte et sa partie tenue boucle sans couture aussi longtemps
  que la note dure (`src/audio/tenues.ts`).
- Chant : vraie voix sur la syllabe « ou » ; « ah », « la » et « da » encore synthétisées ; en rap, de vrais ad-libs.
  Ce qui reste à enregistrer, par priorité : `A-ENREGISTRER.md`.
- Chaque style a ses sons : kit boom bap, kit lo-fi, kit trap, contrebasse, guitare funk, basse 808
  (voir `src/data/styles.json`).
- Chaque boucle a son gain (`src/data/niveaux.json`) : toutes sonnent au même volume perçu (−20 LUFS),
  quel que soit l'instrument ou le style. **Après chaque ajout de sons**, relancer la mesure :
  `npm run build && npm run niveaux && npm run build` (rapport : `AUDIT-NIVEAUX.md`).

| Dossier | Instrument | Robot |
|---|---|---|
| `1-batterie/` | Batterie | Pogo |
| `2-basse/` | Basse | Brutus |
| `3-guitare/` | Guitare | Nébule |
| `4-piano/` | Claviers | Pixel |
| `5-chant/` | Chant | Mellow |

## Ce qu'on cherche en priorité

- **Des notes isolées** (« one shots ») plutôt que des boucles : le moteur les rejoue en suivant les partitions,
  ce qui garde la grille d'accords (la mineur – fa – do – sol), le tempo exact et les gestes des robots calés
  sur les notes. Idéalement, toutes les notes d'un même instrument viennent du même pack.
- Batterie : grosse caisse, caisse claire, charleston fermé et ouvert, cymbale, toms.
- Basse, guitare, piano : plusieurs notes (ou accords pour la guitare) sur toute l'étendue de l'instrument.
- Chant : voyelles tenues (« ah », « ou », « la »…), sur plusieurs hauteurs.
- Des boucles restent possibles (batterie surtout) : 100 BPM (ou entre 90 et 110), la mineur ou do majeur,
  4 mesures exactes.

## Règles

- **Licence** : Creative Commons 0 de préférence ; « Attribution » (CC BY) accepté si le son est noté dans
  `credits.md`. Pas de « Noncommercial » ni de « Sampling+ ». Pas d'Apple Loops brutes (GarageBand).
- **Format** : WAV, 44,1 ou 48 kHz. Les noms de fichiers peuvent rester ceux d'origine : ils seront renommés.
- **Envoi** : packs entiers, dans leur zip d'origine, en pièces jointes d'une release GitHub en brouillon
  (2 Go maximum par fichier). Le tri, la découpe et les crédits sont faits ensuite.
- Chaque son retenu est noté dans `credits.md`.
