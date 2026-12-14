# Audit des niveaux sonores

Volume perçu de chaque boucle (sonie intégrée en LUFS, norme EBU R128 : l'oreille compte moins les
graves extrêmes, et les silences ne comptent pas), rendue avec les vrais sons. Dans chaque case :
la **médiane** des 10 boucles, puis entre parenthèses l'**écart** entre la plus faible et la plus forte (dB).

Fichier produit par `npm run niveaux`, qui écrit aussi les gains dans `src/data/niveaux.json` (et le détail
boucle par boucle dans `sons/niveaux-mesures.json`).
À relancer après chaque ajout de sons ou de boucles.

## Boucles brutes (sans gain)

| Style | Batterie | Basse | Guitare | Claviers | Chant |
|---|---|---|---|---|---|
| pop-neon | -22.4 (6.1) | -12.2 (4.0) | -22.0 (5.5) | -24.1 (3.3) | -15.0 (10.9) |
| boom-bap | -20.1 (5.8) | -12.9 (2.2) | -23.7 (3.7) | -24.3 (4.0) | -15.8 (15.5) |
| funk-70 | -21.8 (3.2) | -13.8 (3.6) | -24.4 (9.1) | -23.8 (3.4) | -15.2 (7.5) |
| lofi-chill | -21.7 (3.3) | -12.5 (4.1) | -24.5 (3.5) | -24.2 (4.5) | -14.8 (15.0) |
| rap-trap | -22.2 (4.3) | -9.8 (4.6) | -24.0 (2.9) | -24.3 (3.0) | -16.4 (5.9) |
| soul-60 | -23.1 (8.1) | -12.5 (3.8) | -18.5 (12.2) | -22.9 (8.4) | -15.5 (9.7) |
| house-club | -22.5 (3.4) | -24.3 (4.6) | -25.4 (5.6) | -23.2 (3.8) | -15.5 (13.1) |
| blues-chicago | -23.2 (4.7) | -14.3 (4.2) | -21.8 (5.0) | -24.3 (4.8) | -12.5 (4.4) |

## Après correction

Cible : **-20 LUFS** pour chaque boucle, quel que soit l'instrument ou le style.

| Style | Batterie | Basse | Guitare | Claviers | Chant |
|---|---|---|---|---|---|
| pop-neon | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) |
| boom-bap | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) |
| funk-70 | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) |
| lofi-chill | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) |
| rap-trap | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) |
| soul-60 | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) |
| house-club | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) |
| blues-chicago | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) |

- Plus grand écart à la cible : 0.00 dB (bl-cha-06, « Train d'harmonica »).
- Gains appliqués : de −11.6 à +9.7 dB.
