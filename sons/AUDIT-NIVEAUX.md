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
| pop-neon | -22.4 (6.1) | -12.0 (4.0) | -20.6 (6.9) | -23.3 (4.6) | -15.3 (10.7) |
| boom-bap | -20.1 (5.8) | -12.8 (2.3) | -22.0 (3.6) | -22.6 (4.3) | -15.6 (14.2) |
| funk-70 | -21.8 (3.2) | -13.6 (3.7) | -24.4 (9.1) | -22.7 (3.4) | -15.5 (7.7) |
| lofi-chill | -21.7 (3.3) | -12.5 (4.3) | -23.2 (6.8) | -23.4 (7.5) | -14.8 (14.7) |
| rap-trap | -22.2 (4.3) | -9.8 (4.6) | -20.8 (6.3) | -23.6 (3.9) | -16.4 (5.8) |
| soul-60 | -23.1 (8.1) | -12.4 (4.1) | -18.5 (12.2) | -22.9 (8.4) | -15.3 (10.2) |
| house-club | -22.5 (3.4) | -24.3 (4.6) | -24.4 (7.6) | -23.2 (3.8) | -15.7 (13.3) |
| blues-chicago | -23.2 (4.7) | -14.2 (4.4) | -20.8 (6.1) | -24.3 (4.8) | -12.5 (4.3) |
| blues-rock | -22.1 (6.1) | -13.6 (5.9) | -18.6 (8.0) | -23.3 (7.2) | -13.1 (4.8) |
| blues-roots | -21.6 (6.5) | -14.1 (2.5) | -19.8 (4.4) | -23.5 (4.1) | -14.1 (5.4) |
| blues-nu | -22.7 (2.8) | -9.4 (4.6) | -26.5 (7.8) | -23.3 (4.9) | -15.4 (5.9) |
| blues-moderne | -23.3 (7.2) | -14.7 (4.7) | -17.7 (9.3) | -23.9 (5.1) | -14.0 (6.6) |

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
| blues-rock | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) |
| blues-roots | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) |
| blues-nu | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) |
| blues-moderne | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) |

- Plus grand écart à la cible : 0.00 dB (mb-cha-06, « Harmonica tenu »).
- Gains appliqués : de −12.1 à +9.9 dB.
