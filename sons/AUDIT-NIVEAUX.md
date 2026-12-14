# Audit des niveaux sonores

Volume perçu de chaque boucle (sonie intégrée en LUFS, norme EBU R128 : l'oreille compte moins les
graves extrêmes, et les silences ne comptent pas), rendue avec les vrais sons. Dans chaque case :
la **médiane** des 10 boucles, puis entre parenthèses l'**écart** entre la plus faible et la plus forte (dB).

Fichier produit par `npm run niveaux`, qui écrit aussi les gains dans `src/data/niveaux.json` (et le détail
boucle par boucle dans `sons/niveaux-mesures.json`). Les boucles de chant sont mesurées sur 3 rendus
(la voix a une part de hasard : souffle, vibrato).
À relancer après chaque ajout de sons ou de boucles.

## Boucles brutes (sans gain)

| Style | Batterie | Basse | Guitare | Claviers | Chant |
|---|---|---|---|---|---|
| pop-neon | -22.4 (6.1) | -12.2 (4.0) | -22.0 (5.5) | -24.1 (3.3) | -15.1 (10.9) |
| boom-bap | -20.1 (5.8) | -12.9 (2.2) | -23.7 (3.6) | -24.3 (4.0) | -15.8 (16.1) |
| funk-70 | -21.8 (3.3) | -13.8 (3.6) | -24.4 (9.1) | -23.7 (3.4) | -15.3 (7.5) |
| lofi-chill | -21.7 (3.4) | -12.5 (4.1) | -24.4 (3.6) | -24.2 (4.5) | -14.7 (14.5) |
| rap-trap | -22.2 (4.3) | -9.8 (4.6) | -24.0 (2.9) | -24.3 (3.0) | -16.3 (6.0) |
| soul-60 | -23.0 (8.1) | -12.5 (3.8) | -18.5 (12.2) | -22.9 (8.5) | -15.5 (9.8) |
| house-club | -22.5 (3.4) | -24.3 (4.6) | -25.4 (5.6) | -23.2 (3.8) | -15.6 (13.1) |
| blues-chicago | -23.2 (4.7) | -14.3 (4.1) | -21.8 (5.0) | -24.3 (4.8) | -12.6 (4.2) |

## Après correction

Cible : **-20 LUFS** pour chaque boucle, quel que soit l'instrument ou le style.

| Style | Batterie | Basse | Guitare | Claviers | Chant |
|---|---|---|---|---|---|
| pop-neon | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.6) |
| boom-bap | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.3) |
| funk-70 | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) | -19.9 (0.6) |
| lofi-chill | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.6) |
| rap-trap | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.2) |
| soul-60 | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) | -19.9 (0.7) |
| house-club | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.6) |
| blues-chicago | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.7) |

- Plus grand écart à la cible : 0.60 dB (bl-cha-01, « Woke up this morning »).
- Gains appliqués : de −11.7 à +9.6 dB.
