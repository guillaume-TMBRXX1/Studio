# Audit des niveaux sonores

Volume perçu de chaque boucle (sonie intégrée en LUFS, norme EBU R128 : l'oreille compte moins les
graves extrêmes, et les silences ne comptent pas), rendue avec les vrais sons. Dans chaque case :
la **médiane** des 10 boucles, puis entre parenthèses l'**écart** entre la plus faible et la plus forte (dB).

Fichier produit par `npm run niveaux`, qui écrit aussi les gains dans `src/data/niveaux.json`.
À relancer après chaque ajout de sons ou de boucles.

## Avant correction (volumes de départ des pistes compris)

| Style | Batterie | Basse | Guitare | Claviers | Chant |
|---|---|---|---|---|---|
| pop-neon | -23.6 (5.8) | -14.2 (3.9) | -23.2 (6.1) | -23.7 (3.7) | -20.9 (11.7) |
| boom-bap | -20.9 (5.4) | -14.6 (2.1) | -24.3 (4.6) | -24.0 (4.7) | -21.5 (14.6) |
| funk-70 | -23.3 (2.9) | -15.6 (3.5) | -25.1 (8.5) | -23.9 (3.9) | -21.2 (7.6) |
| lofi-chill | -22.7 (2.1) | -14.8 (3.9) | -24.8 (2.7) | -24.2 (3.9) | -20.7 (14.4) |
| rap-trap | -23.3 (4.1) | -11.7 (4.6) | -25.2 (3.4) | -24.1 (4.0) | -22.4 (6.4) |
| soul-60 | -24.2 (7.5) | -14.1 (3.8) | -19.8 (10.7) | -21.9 (7.7) | -21.2 (7.6) |
| house-club | -23.4 (3.0) | -26.1 (4.7) | -25.7 (4.7) | -23.2 (3.9) | -21.4 (12.5) |
| blues-chicago | -25.2 (4.9) | -16.3 (4.4) | -22.7 (5.6) | -23.5 (4.6) | -18.9 (4.5) |

## Après correction

Cible : **-20 LUFS** pour chaque boucle, quel que soit l'instrument ou le style.

| Style | Batterie | Basse | Guitare | Claviers | Chant |
|---|---|---|---|---|---|
| pop-neon | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) | -20.0 (1.3) |
| boom-bap | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) | -20.0 (2.0) |
| funk-70 | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.5) |
| lofi-chill | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) | -20.2 (0.9) |
| rap-trap | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.4) |
| soul-60 | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) | -19.9 (0.4) |
| house-club | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) | -19.9 (0.7) |
| blues-chicago | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) | -20.0 (1.0) |

- Plus grand écart à la cible : 1.61 dB (bb-cha-01, « Hook feutré »).
- Gains appliqués : de −11.4 à +9.2 dB.
