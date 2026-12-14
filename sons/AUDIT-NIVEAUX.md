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
| pop-neon | -22.6 (5.8) | -12.2 (3.9) | -22.2 (6.1) | -23.7 (3.7) | -14.8 (10.8) |
| boom-bap | -19.9 (5.4) | -12.6 (2.1) | -23.3 (4.6) | -24.0 (4.7) | -15.5 (15.3) |
| funk-70 | -22.3 (2.9) | -13.6 (3.5) | -24.1 (8.5) | -23.9 (3.9) | -15.2 (7.8) |
| lofi-chill | -21.7 (2.1) | -12.8 (3.9) | -23.8 (2.7) | -24.2 (3.9) | -15.0 (14.5) |
| rap-trap | -22.3 (4.1) | -9.7 (4.6) | -24.2 (3.4) | -24.1 (4.0) | -16.3 (6.2) |
| soul-60 | -23.2 (7.5) | -12.1 (3.8) | -18.8 (10.7) | -21.9 (7.7) | -15.1 (7.9) |
| house-club | -22.4 (3.0) | -24.1 (4.7) | -24.7 (4.7) | -23.2 (3.9) | -15.4 (12.8) |
| blues-chicago | -24.2 (4.9) | -14.3 (4.4) | -21.7 (5.6) | -23.5 (4.6) | -12.9 (4.5) |

## Après correction

Cible : **-20 LUFS** pour chaque boucle, quel que soit l'instrument ou le style.

| Style | Batterie | Basse | Guitare | Claviers | Chant |
|---|---|---|---|---|---|
| pop-neon | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) | -19.9 (0.4) |
| boom-bap | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.5) |
| funk-70 | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.6) |
| lofi-chill | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.5) |
| rap-trap | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.2) |
| soul-60 | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.8) |
| house-club | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.5) |
| blues-chicago | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) | -19.9 (0.8) |

- Plus grand écart à la cible : 0.68 dB (bl-cha-01, « Woke up this morning »).
- Gains appliqués : de −11.5 à +9.2 dB.
