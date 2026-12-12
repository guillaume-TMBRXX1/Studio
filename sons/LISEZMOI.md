# Bibliothèque sonore : sons d'origine

Ce dossier reçoit les sons **tels qu'ils ont été téléchargés** (Freesound, enregistrements…). Ils ne sont pas
envoyés aux visiteurs : ils sont préparés (découpe, volume homogène, recalage du tempo, compression) puis copiés
dans `public/loops/`, le dossier que le site utilise réellement.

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
- **Dépôt sur GitHub** : *Add file → Upload files* dans le bon dossier (25 Mo maximum par fichier).
- Noter chaque son dans `credits.md`.
